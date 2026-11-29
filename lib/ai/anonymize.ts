/**
 * Anonimisasi sebelum data dikirim ke layanan AI eksternal.
 * - Nama siswa (lengkap dan per kata) diganti token [SISWA]
 * - Angka panjang (NIS/NISN/telepon), email, dan alamat dibuang
 */
export function anonymizeText(text: string, names: string[] = []): string {
  let t = text;
  const parts = new Set<string>();
  for (const n of names) {
    if (!n) continue;
    parts.add(n);
    for (const w of n.split(/\s+/)) if (w.length >= 3) parts.add(w);
  }
  for (const p of [...parts].sort((a, b) => b.length - a.length)) {
    t = t.replace(new RegExp(`\\b${p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "gi"), "[SISWA]");
  }
  return scrub(t);
}

/** Lapisan kedua di server: membersihkan pola identitas umum. */
export function scrub(text: string): string {
  return text
    .replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, "[EMAIL]")
    .replace(/(\+62|0)\d[\d\s-]{7,}\d/g, "[TELEPON]")
    .replace(/\b\d{6,}\b/g, "[NOMOR]")
    .replace(/\b(Jl\.?|Jalan|Gg\.?|Gang|RT|RW)\s*[^\n,.;]{0,60}/gi, "[ALAMAT]");
}

export const AI_TASKS = [
  { value: "ringkas_kasus", label: "Merangkum catatan kasus", butuhKasus: true },
  { value: "identifikasi_kebutuhan", label: "Mengidentifikasi kebutuhan", butuhKasus: true },
  { value: "alternatif_layanan", label: "Memberikan alternatif layanan", butuhKasus: true },
  { value: "alternatif_tindak_lanjut", label: "Memberikan alternatif tindak lanjut", butuhKasus: true },
  { value: "draf_program", label: "Menyusun draf program BK", butuhKasus: false },
  { value: "draf_rpl", label: "Menyusun draf RPL", butuhKasus: false },
  { value: "materi_layanan", label: "Menyusun materi layanan", butuhKasus: false },
  { value: "instrumen_evaluasi", label: "Membuat instrumen evaluasi", butuhKasus: false },
  { value: "draf_laporan", label: "Membuat draf laporan", butuhKasus: false },
] as const;
export type AITask = (typeof AI_TASKS)[number]["value"];

export interface AIPayload {
  task: AITask;
  /** Konteks yang SUDAH dianonimkan di klien. */
  konteks: string;
  topik?: string;
}
