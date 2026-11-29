import Anthropic from "@anthropic-ai/sdk";
import { NextResponse } from "next/server";
import { AI_TASKS, scrub, type AIPayload } from "@/lib/ai/anonymize";
import { currentProfile } from "@/lib/supabase/server";

export const runtime = "nodejs";

const SYSTEM = `Anda adalah asisten administrasi Bimbingan dan Konseling (BK) untuk guru BK di sekolah Indonesia.
Aturan wajib:
- Tulis dalam bahasa Indonesia yang baku, ringkas, dan praktis.
- Hasil Anda hanyalah DRAF pendukung keputusan untuk ditinjau guru BK, bukan diagnosis psikologis dan bukan keputusan terhadap siswa.
- Jangan mengarang hasil wawancara, hasil layanan, diagnosis, skor, atau perkembangan siswa. Gunakan hanya fakta pada konteks; bila data kurang, tulis "(perlu dilengkapi guru BK)".
- Jangan memberi label kepribadian atau menyarankan hukuman.
- Bila konteks mengindikasikan ancaman keselamatan siswa, awali jawaban dengan peringatan agar segera ditinjau guru BK berwenang sesuai prosedur perlindungan anak dan rujukan profesional.
- Data siswa telah dianonimkan ([SISWA], [NOMOR], dll.). Jangan mencoba menebak identitas.`;

/** Status konfigurasi AI (tanpa membuka API key). */
export async function GET() {
  return NextResponse.json({ configured: Boolean(process.env.ANTHROPIC_API_KEY) && aiAllowed(), model: process.env.AI_MODEL || "claude-opus-5-5" });
}

function aiAllowed() {
  // Di mode demo tidak ada sesi server yang terverifikasi, jadi AI eksternal hanya aktif bila diizinkan eksplisit.
  return process.env.NEXT_PUBLIC_DATA_MODE === "supabase" || process.env.AI_ALLOW_DEMO === "true";
}

export async function POST(req: Request) {
  if (!process.env.ANTHROPIC_API_KEY || !aiAllowed()) {
    return NextResponse.json({ configured: false, error: "AI eksternal belum dikonfigurasi; gunakan mode rule-based." }, { status: 503 });
  }
  if (process.env.NEXT_PUBLIC_DATA_MODE === "supabase") {
    const p = await currentProfile();
    if (!p || p.role !== "guru_bk") return NextResponse.json({ error: "Tidak berwenang." }, { status: 403 });
  }
  let body: AIPayload;
  try {
    body = (await req.json()) as AIPayload;
  } catch {
    return NextResponse.json({ error: "Permintaan tidak valid." }, { status: 400 });
  }
  const task = AI_TASKS.find((t) => t.value === body.task);
  if (!task || typeof body.konteks !== "string" || body.konteks.length > 8000) {
    return NextResponse.json({ error: "Tugas atau konteks tidak valid." }, { status: 400 });
  }
  const konteks = scrub(body.konteks); // anonimisasi lapis kedua di server
  const topik = body.topik ? scrub(String(body.topik).slice(0, 200)) : "";

  const client = new Anthropic();
  try {
    const response = await client.beta.messages.create({
      model: process.env.AI_MODEL || "claude-opus-5-5",
      max_tokens: 16000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "medium" },
      system: SYSTEM,
      messages: [{ role: "user", content: `Tugas: ${task.label}.\n${topik ? `Topik: ${topik}\n` : ""}Konteks (teranonim):\n${konteks || "(tidak ada konteks)"}` }],
    });
    if (response.stop_reason === "refusal") return NextResponse.json({ error: "Permintaan tidak dapat diproses oleh layanan AI." }, { status: 422 });
    const text = response.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("\n").trim();
    return NextResponse.json({ text, sumber: "ai", model: response.model });
  } catch (e) {
    if (e instanceof Anthropic.RateLimitError) return NextResponse.json({ error: "Batas penggunaan AI tercapai, coba lagi nanti." }, { status: 429 });
    if (e instanceof Anthropic.AuthenticationError) return NextResponse.json({ error: "API key AI di server tidak valid." }, { status: 500 });
    if (e instanceof Anthropic.APIError) return NextResponse.json({ error: `Layanan AI error (${e.status}).` }, { status: 502 });
    return NextResponse.json({ error: "Gagal menghubungi layanan AI." }, { status: 502 });
  }
}
