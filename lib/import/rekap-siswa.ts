import type { Student } from "../data/types";

/**
 * Membaca DAFTAR SISWA (nama, jenis kelamin, kelas) dari berkas rekap
 * sekolah, misalnya "Rekap Nilai Rapor" dengan tata letak:
 *
 *   ...judul... / "KELAS : 7.2"
 *   NO | NAMA SISWA | JK (L/P) | ...kolom lain...
 *
 * Hanya nama, L/P, dan kelas yang diambil; kolom lain (termasuk nilai)
 * sengaja diabaikan. Fungsi murni agar dapat diuji tanpa peramban.
 */

export type Cell = string | number | boolean | Date | null | undefined;

export interface SiswaRekap { baris: number; nama: string; jk: "L" | "P" | null }
export interface RekapSiswa { sekolah: string; kelas: string; siswa: SiswaRekap[]; peringatan: string[] }

const txt = (v: Cell) => (v === null || v === undefined ? "" : String(v)).replace(/\s+/g, " ").trim();
const isNo = (v: Cell) => typeof v === "number" || /^\d+\.?$/.test(txt(v));

/** true bila lembar tampak seperti rekap sekolah (ada kolom NAMA SISWA tetapi bukan template impor SIBIKA). */
export function isRekapSekolah(rows: Cell[][]): boolean {
  return headerRow(rows) >= 0 && !rows[0]?.some((c) => txt(c).toUpperCase() === "NIS");
}

function headerRow(rows: Cell[][]) {
  return rows.slice(0, 30).findIndex((r) => (r ?? []).some((c) => /^nama(\s+(siswa|peserta didik|murid))?$/i.test(txt(c))));
}

export function kelasDariNamaBerkas(nama: string): string {
  const m = nama.match(/k(?:e)?l(?:a)?s\.?[\s_]*([0-9]{1,2}(?:[.\-][0-9A-Z]+)?|[XVI]{1,4}(?:[.\-][0-9A-Z]+)?)/i);
  return m ? m[1]!.replace(/\.$/, "") : "";
}

export function parseRekapSiswa(rows: Cell[][], namaBerkas = ""): RekapSiswa {
  const peringatan: string[] = [];
  const hdr = headerRow(rows);
  if (hdr < 0) throw new Error("Kolom \"NAMA SISWA\" tidak ditemukan.");
  let kelas = "", sekolah = "";
  for (const r of rows.slice(0, hdr)) for (const c of r ?? []) {
    const t = txt(c);
    const m = t.match(/kelas\s*:\s*(.+)$/i);
    if (m && !kelas) kelas = m[1]!.trim().replace(/\.$/, "");
    if (!sekolah && /^(SD|SMP|SMA|SMK|MI|MTs|MA|SLB)\b/i.test(t)) sekolah = t;
  }
  kelas ||= kelasDariNamaBerkas(namaBerkas);
  if (!kelas) peringatan.push("Kelas tidak terbaca; isi kelas secara manual.");

  const head = rows[hdr] ?? [];
  const sub = rows[hdr + 1] ?? [];
  const label = (i: number) => [head[i], sub[i]].map(txt).filter(Boolean).join(" ").toLowerCase();
  const width = Math.max(head.length, sub.length);
  const find = (re: RegExp) => { for (let i = 0; i < width; i++) if (re.test(label(i))) return i; return -1; };
  const cNama = find(/^nama/);
  const cNo = find(/^no\.?$/);
  const cJk = find(/(^jk\b|l\s*\/\s*p|jenis kelamin)/);

  const siswa: SiswaRekap[] = [];
  for (let i = hdr + 1; i < rows.length; i++) {
    const r = rows[i] ?? [];
    const nama = txt(r[cNama]);
    const adaNo = cNo >= 0 && isNo(r[cNo]);
    if (!nama) { if (siswa.length && !adaNo) break; continue; } // akhir tabel (tanda tangan, dll.)
    if (cNo >= 0 && !adaNo) { if (siswa.length) break; continue; } // sub-judul kolom
    const jk = txt(r[cJk]).toUpperCase();
    siswa.push({ baris: i + 1, nama, jk: jk.startsWith("L") ? "L" : jk.startsWith("P") ? "P" : null });
  }
  if (!siswa.length) peringatan.push("Tidak ada baris siswa yang terbaca.");
  const tanpaJk = siswa.filter((s) => !s.jk).length;
  if (tanpaJk) peringatan.push(`${tanpaJk} siswa tanpa keterangan L/P (diisi L, periksa kembali).`);
  return { sekolah, kelas, siswa, peringatan };
}

export const normNama = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
export const NIS_SEMENTARA = "TMP-";
export const nisSementara = (s: Pick<Student, "nis">) => s.nis.startsWith(NIS_SEMENTARA);

/** Siswa yang sudah ada dengan nama + kelas yang sama (agar impor ulang tidak menggandakan). */
export function cariSiswa(students: Student[], nama: string, kelas: string): Student | null {
  const n = normNama(nama), k = kelas.trim().toLowerCase();
  const hit = students.filter((s) => normNama(s.nama) === n && s.kelas.trim().toLowerCase() === k);
  return hit.length === 1 ? hit[0]! : null;
}

/** Jenjang dari nama sekolah, mis. "SMP Negeri 3 ..." → "SMP". */
export const jenjangDari = (sekolah: string) => sekolah.match(/^(SD|SMP|SMA|SMK|MI|MTs|MA|SLB)\b/i)?.[1]?.toUpperCase().replace("MTS", "MTs") ?? "";

/** "SMP NEGERI 3 SANGA DESA" → "SMP Negeri 3 Sanga Desa" (singkatan jenjang tetap kapital). */
export function rapikanNamaSekolah(s: string): string {
  if (s !== s.toUpperCase()) return s.trim();
  return s.trim().toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase())
    .replace(/^(Sd|Smp|Sma|Smk|Mi|Mts|Ma|Slb)\b/, (m) => (m === "Mts" ? "MTs" : m.toUpperCase()));
}
