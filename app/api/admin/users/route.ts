import { NextResponse } from "next/server";
import { currentProfile, supabaseAdmin } from "@/lib/supabase/server";

/** Membuat akun baru (mode Supabase). Hanya administrator; service-role key hanya dipakai di server. */
export async function POST(req: Request) {
  if (process.env.NEXT_PUBLIC_DATA_MODE !== "supabase") return NextResponse.json({ error: "Hanya tersedia pada mode Supabase." }, { status: 400 });
  const me = await currentProfile();
  if (!me || me.role !== "admin") return NextResponse.json({ error: "Tidak berwenang." }, { status: 403 });
  const b = (await req.json()) as { nama?: string; email?: string; role?: string; nip?: string; kelas_binaan?: string | null };
  const roles = ["admin", "guru_bk", "kepala_sekolah", "wali_kelas"];
  if (!b.nama || !b.email || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(b.email) || !b.role || !roles.includes(b.role)) return NextResponse.json({ error: "Data akun tidak valid." }, { status: 400 });
  if (b.role === "wali_kelas" && !b.kelas_binaan) return NextResponse.json({ error: "Wali kelas wajib memiliki kelas binaan." }, { status: 400 });
  const admin = supabaseAdmin();
  const { data, error } = await admin.auth.admin.inviteUserByEmail(b.email);
  if (error || !data.user) return NextResponse.json({ error: error?.message ?? "Gagal membuat akun." }, { status: 400 });
  const { error: e2 } = await admin.from("profiles").insert({ id: data.user.id, school_id: me.school_id, nama: b.nama, email: b.email, role: b.role, nip: b.nip ?? "", kelas_binaan: b.kelas_binaan ?? null, aktif: true });
  if (e2) return NextResponse.json({ error: e2.message }, { status: 400 });
  return NextResponse.json({ ok: true });
}
