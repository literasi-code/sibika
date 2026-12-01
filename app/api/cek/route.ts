import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/** Jenis kunci tanpa membocorkan isinya. */
function jenisKunci(k: string): string {
  if (!k) return "KOSONG";
  if (k.startsWith("sb_publishable_")) return "publishable key (sb_publishable_…)";
  if (k.startsWith("sb_secret_")) return "secret key (sb_secret_…)";
  if (k.startsWith("eyJ")) {
    try {
      const role = JSON.parse(Buffer.from(k.split(".")[1] ?? "", "base64url").toString()).role as string;
      return `kunci JWT lama, peran "${role}"`;
    } catch { return "kunci JWT (tidak terbaca)"; }
  }
  return `format tidak dikenal (${k.length} karakter, diawali "${k.slice(0, 3)}…")`;
}

/**
 * Halaman cek koneksi untuk admin/pengelola: menampilkan apakah variabel lingkungan
 * terisi dan apakah Supabase menjawab. Tidak menampilkan isi kunci.
 */
export async function GET() {
  const mode = process.env.NEXT_PUBLIC_DATA_MODE ?? "";
  const urlRaw = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  const url = urlRaw.trim().replace(/\/$/, "");
  const anon = (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "").trim();
  const service = (process.env.SUPABASE_SERVICE_ROLE_KEY ?? "").trim();
  const baris: string[] = ["CEK KONEKSI SIBIKA", ""];
  const ok = (b: boolean) => (b ? "OK   " : "MASALAH");

  baris.push(`${ok(mode === "supabase")} NEXT_PUBLIC_DATA_MODE = "${mode}" (harus: supabase)`);
  const urlValid = /^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(url);
  baris.push(`${ok(urlValid)} NEXT_PUBLIC_SUPABASE_URL = "${urlRaw}"${urlRaw !== url ? " (ada spasi atau garis miring di ujung)" : ""}`);
  const anonJenis = jenisKunci(anon);
  const anonOk = anon.startsWith("sb_publishable_") || anonJenis.includes('"anon"');
  baris.push(`${ok(anonOk)} NEXT_PUBLIC_SUPABASE_ANON_KEY: ${anonJenis} (harus: anon public atau publishable)`);
  const svcJenis = jenisKunci(service);
  const svcOk = service.startsWith("sb_secret_") || svcJenis.includes('"service_role"');
  baris.push(`${ok(svcOk)} SUPABASE_SERVICE_ROLE_KEY: ${svcJenis} (harus: service_role atau secret)`);
  baris.push("");

  if (urlValid && anon) {
    const cek = async (judul: string, path: string, key: string, harap: (s: number) => boolean) => {
      const t0 = Date.now();
      try {
        const r = await fetch(url + path, { headers: { apikey: key, ...(key.startsWith("eyJ") ? { Authorization: `Bearer ${key}` } : {}) }, cache: "no-store", signal: AbortSignal.timeout(15_000) });
        const isi = r.ok ? "" : ` ${(await r.text()).slice(0, 200)}`;
        baris.push(`${ok(harap(r.status))} ${judul}: HTTP ${r.status} dalam ${Date.now() - t0} ms${isi}`);
      } catch (e) {
        baris.push(`MASALAH ${judul}: tidak menjawab (${(e as Error).message})`);
      }
    };
    await cek("Layanan login Supabase", "/auth/v1/health", anon, (s) => s === 200);
    await cek("Tabel sekolah (dengan anon key)", "/rest/v1/schools?select=id&limit=1", anon, (s) => s === 200);
    if (service) await cek("Tabel sekolah (dengan service key)", "/rest/v1/schools?select=nama&limit=1", service, (s) => s === 200);
  }
  baris.push("", "Kunci tidak ditampilkan. Setelah mengubah variabel di Vercel, lakukan Redeploy.");
  return new NextResponse(baris.join("\n"), { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });
}
