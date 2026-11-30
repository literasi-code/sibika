import type { Role, School } from "../data/types";

/**
 * Impor data guru (akun) dan profil sekolah dari Excel.
 *
 * Lembar "Guru":    Nama | Peran | NIP | Kelas Binaan | Email
 * Lembar "Sekolah": dua kolom (Kolom | Isi), mis. "Nama Sekolah | SMP ..."
 *
 * Peran dikenali dari teks bebas: "Kepala Sekolah", "Guru BK", "Wali Kelas",
 * "Admin". Baris dengan peran lain (mis. guru mapel) dilewati karena SIBIKA
 * tidak memiliki peran guru mapel.
 */

export type Cell = string | number | boolean | Date | null | undefined;

export interface GuruRow { baris: number; nama: string; role: Role | null; peran: string; nip: string; kelas_binaan: string; email: string }

const txt = (v: Cell) => (v === null || v === undefined ? "" : String(v)).replace(/\s+/g, " ").trim();

export function roleDari(s: string): Role | null {
  const t = s.toLowerCase();
  if (/kepala\s*sekolah|kepsek/.test(t)) return "kepala_sekolah";
  if (/\bbk\b|bimbingan|konselor/.test(t)) return "guru_bk";
  if (/wali\s*kelas|walas/.test(t)) return "wali_kelas";
  if (/admin|operator|tata usaha/.test(t)) return "admin";
  return null;
}

const ROMAWI: Record<string, string> = { I: "1", II: "2", III: "3", IV: "4", V: "5", VI: "6", VII: "7", VIII: "8", IX: "9", X: "10", XI: "11", XII: "12" };

/** "VII.1" / "VII-1" / "7 1" → "7.1" agar cocok dengan kelas pada data siswa. Selain itu dibiarkan. */
export function normalKelas(s: string): string {
  const t = s.trim().toUpperCase();
  const m = t.match(/^(XII|XI|IX|X|VIII|VII|VI|V|IV|III|II|I|\d{1,2})\s*[.\-\s]\s*(\d{1,2})$/);
  if (!m) return s.trim();
  return `${ROMAWI[m[1]!] ?? m[1]}.${m[2]}`;
}

export function parseGuru(rows: Cell[][]): GuruRow[] {
  const hdr = rows.findIndex((r) => (r ?? []).some((c) => /^nama/i.test(txt(c))));
  if (hdr < 0) throw new Error("Kolom \"Nama\" tidak ditemukan pada lembar Guru.");
  const head = (rows[hdr] ?? []).map((c) => txt(c).toLowerCase());
  const col = (re: RegExp) => head.findIndex((h) => re.test(h));
  const cNama = col(/^nama/), cPeran = col(/peran|jabatan|tugas/), cNip = col(/nip/), cKelas = col(/kelas/), cEmail = col(/e-?mail/);
  if (cPeran < 0) throw new Error("Kolom \"Peran\" tidak ditemukan pada lembar Guru.");
  const out: GuruRow[] = [];
  for (let i = hdr + 1; i < rows.length; i++) {
    const r = rows[i] ?? [];
    const nama = txt(r[cNama]);
    if (!nama) continue;
    const peran = txt(r[cPeran]);
    out.push({
      baris: i + 1, nama, peran, role: roleDari(peran),
      nip: cNip >= 0 ? txt(r[cNip]).replace(/^NIP\.?\s*/i, "").replace(/\s/g, "") : "",
      kelas_binaan: cKelas >= 0 ? normalKelas(txt(r[cKelas])) : "",
      email: cEmail >= 0 ? txt(r[cEmail]).toLowerCase() : "",
    });
  }
  return out;
}

const SEKOLAH_KEYS: [RegExp, keyof School][] = [
  [/^nama\s*sekolah/, "nama"], [/^npsn/, "npsn"], [/^jenjang/, "jenjang"], [/^alamat/, "alamat"],
  [/^(kota|kabupaten)/, "kota"], [/^provinsi/, "provinsi"], [/^kepala\s*sekolah/, "kepala_sekolah"],
  [/^nip\s*kepala/, "nip_kepala"], [/^tahun\s*(ajaran|pelajaran)/, "tahun_ajaran_aktif"], [/^semester/, "semester_aktif"],
];

export function parseSekolah(rows: Cell[][]): Partial<School> {
  const out: Partial<School> = {};
  for (const r of rows) {
    const k = txt(r?.[0]).toLowerCase(), v = txt(r?.[1]);
    if (!k || !v) continue;
    const hit = SEKOLAH_KEYS.find(([re]) => re.test(k));
    if (!hit) continue;
    if (hit[1] === "semester_aktif") { if (/ganjil|genap/i.test(v)) out.semester_aktif = /ganjil/i.test(v) ? "Ganjil" : "Genap"; continue; }
    if (hit[1] === "tahun_ajaran_aktif") { const m = v.match(/(\d{4})\s*\/\s*(\d{4})/); if (m) out.tahun_ajaran_aktif = `${m[1]}/${m[2]}`; continue; }
    if (hit[1] === "nip_kepala") { out.nip_kepala = v.replace(/^NIP\.?\s*/i, "").replace(/\s/g, ""); continue; }
    (out as Record<string, string>)[hit[1]] = v;
  }
  return out;
}

/** Email sementara untuk mode demo bila kolom email kosong: nama-depan.nama-belakang@<domain>. */
export function emailSementara(nama: string, used: Set<string>, domain = "sekolah.test"): string {
  const base = nama.split(",")[0]!.toLowerCase().normalize("NFKD").replace(/[^a-z\s]/g, "").trim().split(/\s+/).slice(0, 2).join(".") || "guru";
  let e = `${base}@${domain}`;
  for (let i = 2; used.has(e); i++) e = `${base}${i}@${domain}`;
  used.add(e);
  return e;
}
