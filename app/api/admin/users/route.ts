import { NextResponse } from "next/server";
import { randomInt } from "node:crypto";
import { currentProfile, supabaseAdmin } from "@/lib/supabase/server";

/**
 * Kata sandi sementara yang mudah dibacakan: tanpa huruf/angka yang mirip
 * (0/O, 1/l/I). Contoh: "Bk7-mt4r-9qwe".
 */
function sandiSementara(): string {
  const huruf = "abcdefghjkmnpqrstuvwxyz", angka = "23456789", semua = huruf + angka;
  const pick = (s: string) => s[randomInt(s.length)]!;
  const blok = () => Array.from({ length: 4 }, () => pick(semua)).join("");
  return `${pick(huruf).toUpperCase()}${pick(huruf)}${pick(angka)}-${blok()}-${blok()}`;
}

async function adminOnly() {
  if (process.env.NEXT_PUBLIC_DATA_MODE !== "supabase") return { err: NextResponse.json({ error: "Hanya tersedia pada mode Supabase." }, { status: 400 }) };
  const me = await currentProfile();
  if (!me || me.role !== "admin" || !me.aktif) return { err: NextResponse.json({ error: "Tidak berwenang." }, { status: 403 }) };
  return { me };
}

/**
 * Membuat akun baru (mode Supabase). Hanya administrator; service-role key hanya dipakai di server.
 * Akun langsung aktif dengan kata sandi sementara yang dikembalikan ke administrator untuk
 * diserahkan kepada pengguna. Tidak ada email yang dikirim, sehingga alamat email boleh
 * berupa nama pengguna sekolah (misalnya nama.guru@smpn3.sch.id) walaupun kotak suratnya tidak ada.
 */
export async function POST(req: Request) {
  const { me, err } = await adminOnly();
  if (err) return err;
  const b = (await req.json()) as { nama?: string; email?: string; role?: string; nip?: string; kelas_binaan?: string | null };
  const roles = ["admin", "guru_bk", "kepala_sekolah", "wali_kelas"];
  const email = b.email?.trim().toLowerCase();
  if (!b.nama || !email || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || !b.role || !roles.includes(b.role)) return NextResponse.json({ error: "Data akun tidak valid." }, { status: 400 });
  if (b.role === "wali_kelas" && !b.kelas_binaan) return NextResponse.json({ error: "Wali kelas wajib memiliki kelas binaan." }, { status: 400 });
  const admin = supabaseAdmin();
  const password = sandiSementara();
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { nama: b.nama } });
  if (error || !data.user) {
    const msg = /already|registered|exists/i.test(error?.message ?? "") ? "Email ini sudah dipakai akun lain." : (error?.message ?? "Gagal membuat akun.");
    return NextResponse.json({ error: msg }, { status: 400 });
  }
  const { error: e2 } = await admin.from("profiles").insert({ id: data.user.id, school_id: me!.school_id, nama: b.nama, email, role: b.role, nip: b.nip ?? "", kelas_binaan: b.role === "wali_kelas" ? b.kelas_binaan : null, aktif: true });
  if (e2) {
    await admin.auth.admin.deleteUser(data.user.id);
    return NextResponse.json({ error: e2.message }, { status: 400 });
  }
  return NextResponse.json({ ok: true, id: data.user.id, email, password });
}

/** Mengatur ulang kata sandi pengguna di sekolah yang sama menjadi kata sandi sementara baru. */
export async function PATCH(req: Request) {
  const { me, err } = await adminOnly();
  if (err) return err;
  const b = (await req.json()) as { id?: string };
  if (!b.id) return NextResponse.json({ error: "Akun tidak ditemukan." }, { status: 400 });
  const admin = supabaseAdmin();
  const { data: p } = await admin.from("profiles").select("id, school_id, email").eq("id", b.id).single();
  if (!p || p.school_id !== me!.school_id) return NextResponse.json({ error: "Akun tidak ditemukan." }, { status: 404 });
  const password = sandiSementara();
  const { error } = await admin.auth.admin.updateUserById(b.id, { password });
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ ok: true, email: p.email, password });
}
