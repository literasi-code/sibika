import type { Case, JenisLayanan, ServiceRecommendation, Student, Urgensi } from "../data/types";
import { KB, KOMPONEN_BIDANG_DEFAULT, SAFETY_KEYWORDS } from "./knowledge";
import { fmtTanggal } from "../utils";

export interface SafetyCheck {
  terindikasi: boolean;
  alasan: string[];
}

/** Deteksi indikasi ancaman keselamatan berbasis kata kunci dan urgensi. Hanya peringatan. */
export function detectSafety(c: Pick<Case, "deskripsi" | "hasil_observasi" | "hasil_wawancara" | "faktor_pendukung" | "urgensi" | "indikasi_keselamatan">): SafetyCheck {
  const text = [c.deskripsi, c.hasil_observasi, c.hasil_wawancara, c.faktor_pendukung].join(" ").toLowerCase();
  const alasan: string[] = [];
  for (const k of SAFETY_KEYWORDS) if (text.includes(k)) alasan.push(`Terdapat kata kunci "${k}" pada catatan`);
  if (c.urgensi === "darurat") alasan.push("Tingkat urgensi ditandai darurat");
  if (c.indikasi_keselamatan) alasan.push("Guru menandai adanya indikasi ancaman keselamatan");
  return { terindikasi: alasan.length > 0, alasan };
}

const DURASI: Record<Urgensi, string> = {
  rendah: "2 sesi dalam 2 minggu, dilanjutkan monitoring 1 bulan",
  sedang: "3–4 sesi dalam 1 bulan, monitoring 2 minggu sekali",
  tinggi: "4–6 sesi dalam 4–6 minggu dengan monitoring mingguan",
  darurat: "Tinjau segera (hari ini) sesuai prosedur perlindungan anak; sesi lanjutan mengikuti hasil rujukan",
};

const or = (s: string) => (s && s.trim() ? s.trim() : "(belum dicatat)");

export type AnalysisDraft = Omit<ServiceRecommendation, "id" | "created_at" | "created_by" | "reviewed_by" | "reviewed_at" | "status" | "catatan_guru" | "jenis_terpilih">;

/**
 * Menyusun draf analisis kebutuhan dan rekomendasi layanan HANYA dari data
 * yang telah dicatat guru. Tidak mengarang hasil wawancara, diagnosis,
 * maupun perkembangan siswa.
 */
export function analyzeCase(c: Case, student: Student | undefined, riwayat: Case[] = []): AnalysisDraft {
  const kb = KB[c.kategori] ?? KB["Permasalahan lainnya"]!;
  const safety = detectSafety(c);
  const sebelumnya = riwayat.filter((r) => r.id !== c.id && r.student_id === c.student_id);

  const ringkasanParts = [
    `Siswa ${student ? `kelas ${c.kelas}` : ""} tercatat pada ${fmtTanggal(c.tanggal_kejadian)} dengan permasalahan bidang ${c.bidang}, kategori ${c.kategori.toLowerCase()} (urgensi ${c.urgensi}).`,
    `Sumber informasi: ${or(c.sumber_informasi)}. Lokasi: ${or(c.lokasi)}.`,
    `Deskripsi menurut catatan guru: ${or(c.deskripsi)}`,
    `Hasil observasi: ${or(c.hasil_observasi)}`,
    `Hasil wawancara: ${or(c.hasil_wawancara)}`,
    `Faktor yang teridentifikasi: ${or(c.faktor_pendukung)}`,
  ];
  if (sebelumnya.length) {
    ringkasanParts.push(
      `Riwayat: siswa memiliki ${sebelumnya.length} catatan kasus sebelumnya (${[...new Set(sebelumnya.map((r) => r.kategori))].join(", ")}).`,
    );
  }

  const layanan = new Set<JenisLayanan>(kb.layanan);
  const pihak = new Set<string>(kb.pihak);
  const strategi = [...kb.strategi];
  if (sebelumnya.length >= 2) {
    layanan.add("Konferensi kasus");
    strategi.push("Konferensi kasus karena permasalahan berulang");
  }
  if (safety.terindikasi) {
    layanan.add("Konferensi kasus");
    layanan.add("Alih tangan kasus");
    pihak.add("Kepala sekolah / TPPK sesuai prosedur");
    pihak.add("Tenaga profesional (psikolog/puskesmas/UPTD PPA)");
    strategi.unshift("Prioritaskan keselamatan siswa: tinjau segera oleh guru BK berwenang dan ikuti prosedur perlindungan anak serta rujukan profesional sekolah");
  }

  const komponen = kb.komponen ?? KOMPONEN_BIDANG_DEFAULT[c.bidang];

  return {
    case_id: c.id,
    student_id: c.student_id,
    sumber: "rule-based",
    ringkasan: ringkasanParts.join("\n"),
    kebutuhan: kb.kebutuhan,
    bidang: c.bidang,
    komponen,
    jenis_layanan: [...layanan],
    tujuan: kb.tujuan,
    strategi,
    durasi: DURASI[c.urgensi],
    pihak_terlibat: [...pihak],
    indikator: kb.indikator,
    rencana_evaluasi:
      "Evaluasi proses dilakukan setiap sesi (keterlibatan, keterbukaan, pemahaman siswa). Evaluasi hasil dilakukan pada akhir rangkaian layanan berdasarkan indikator keberhasilan yang ditetapkan guru, dilengkapi umpan balik siswa dan informasi dari pihak terkait.",
    tindak_lanjut: safety.terindikasi
      ? "Segera lakukan peninjauan oleh guru BK berwenang, koordinasi dengan kepala sekolah/TPPK, dan pertimbangkan alih tangan kasus kepada tenaga profesional. Jadwalkan monitoring intensif."
      : `Jadwalkan sesi ${[...layanan][0]?.toLowerCase()} pertama, lalu monitoring sesuai durasi. Tinjau kembali rencana bila indikator belum tercapai.`,
    peringatan_keselamatan: safety.terindikasi,
  };
}

/** Rekap kebutuhan dari kumpulan kasus untuk analisis kebutuhan agregat. */
export function rekapKebutuhan(cases: Case[]) {
  const map = new Map<string, { kategori: string; bidang: string; jumlah: number; kelas: Set<string> }>();
  for (const c of cases) {
    const k = map.get(c.kategori) ?? { kategori: c.kategori, bidang: c.bidang, jumlah: 0, kelas: new Set<string>() };
    k.jumlah++;
    k.kelas.add(c.kelas);
    map.set(c.kategori, k);
  }
  return [...map.values()]
    .sort((a, b) => b.jumlah - a.jumlah)
    .map((k) => ({ ...k, kelas: [...k.kelas].sort(), kebutuhan: KB[k.kategori]?.kebutuhan ?? [] }));
}
