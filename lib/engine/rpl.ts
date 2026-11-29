import type { Bidang, Case, JenisRPL, Komponen, ProgramItem, RPLDocument, School, ServiceRecommendation, Student } from "../data/types";
import { KB } from "./knowledge";
import { JENIS_RPL } from "../constants";
import { initials, nowIso, uid } from "../utils";

export interface RPLParams {
  jenis: JenisRPL;
  school: School;
  user_id: string;
  kategori?: string;
  bidang?: Bidang;
  komponen?: Komponen;
  topik?: string;
  sasaran?: string;
  case?: Case | null;
  student?: Student | null;
  recommendation?: ServiceRecommendation | null;
  program_id?: string | null;
  program_item?: ProgramItem | null;
}

const ALOKASI: Record<JenisRPL, string> = {
  klasikal: "1 x 45 menit (1 jam pelajaran)",
  kelompok: "2 x 45 menit",
  konseling_individual: "1 x 45–60 menit per sesi",
  konseling_kelompok: "2 x 45 menit",
  konsultasi: "1 x 45 menit",
  lainnya: "Menyesuaikan",
};

function fungsi(komponen: Komponen): string {
  if (komponen === "Layanan Dasar") return "Pemahaman dan pencegahan";
  if (komponen === "Layanan Responsif") return "Pengentasan dan pemeliharaan";
  if (komponen === "Peminatan dan Perencanaan Individual") return "Pemahaman, pengembangan, dan advokasi";
  return "Pemeliharaan dan pengembangan";
}

/** Menebak kategori dari topik bebas agar materi relevan. */
function kategoriDariTopik(topik: string): string | undefined {
  const t = topik.toLowerCase();
  return Object.keys(KB).find((k) => t.includes(k.toLowerCase()) || KB[k]!.topik.some((x) => t.includes(x.toLowerCase()) || x.toLowerCase().includes(t)));
}

export function generateRPL(p: RPLParams): RPLDocument {
  const kategori = p.kategori ?? p.case?.kategori ?? (p.topik ? kategoriDariTopik(p.topik) : undefined) ?? "Permasalahan lainnya";
  const kb = KB[kategori] ?? KB["Permasalahan lainnya"]!;
  const bidang = p.bidang ?? p.case?.bidang ?? p.program_item?.bidang ?? "Pribadi";
  const komponen = p.komponen ?? p.recommendation?.komponen ?? p.program_item?.komponen ?? (p.jenis === "klasikal" ? "Layanan Dasar" : "Layanan Responsif");
  const topik = p.topik ?? p.program_item?.topik ?? (p.case ? `Penanganan ${kategori.toLowerCase()}` : kb.topik[0]!);
  const individual = p.jenis === "konseling_individual" || p.jenis === "konsultasi";
  const kelompok = p.jenis === "kelompok" || p.jenis === "konseling_kelompok";
  // Sasaran memakai inisial, bukan nama lengkap, untuk meminimalkan data pribadi pada dokumen
  const sasaran =
    p.sasaran ??
    (p.student ? `Konseli berinisial ${initials(p.student.nama)}, kelas ${p.student.kelas}` : p.program_item?.sasaran ?? (kelompok ? "8–10 siswa" : "Siswa kelas ..."));
  const tujuanUmum = p.recommendation?.tujuan ?? p.program_item?.tujuan ?? kb.tujuan;
  const tujuanKhusus = (p.recommendation?.indikator ?? kb.indikator).map((x, i) => `${i + 1}. ${x.replace(/^Siswa /, "Siswa dapat ")}`).join("\n");
  const materiList = kb.materi.map((m, i) => `${i + 1}. ${m}`).join("\n");

  let pembukaan: string, inti: string, penutup: string;
  if (individual) {
    pembukaan = [
      "1. Membangun hubungan (rapport): menyambut konseli dengan hangat dan menciptakan suasana aman.",
      "2. Menjelaskan asas kerahasiaan, kesukarelaan, dan batas kerahasiaan (keselamatan konseli).",
      "3. Menyepakati tujuan dan durasi sesi (structuring).",
    ].join("\n");
    inti = [
      "1. Eksplorasi masalah: konseli menceritakan situasi yang dialami; guru BK menerapkan mendengar aktif, parafrase, dan refleksi perasaan.",
      "2. Identifikasi kebutuhan dan kekuatan konseli.",
      `3. Penerapan teknik: ${kb.strategi[0]}.`,
      "4. Merumuskan alternatif pemecahan masalah bersama konseli.",
      "5. Menyusun rencana tindakan yang dipilih konseli sendiri.",
    ].join("\n");
    penutup = [
      "1. Merangkum hasil sesi bersama konseli.",
      "2. Mengecek komitmen dan perasaan konseli setelah sesi.",
      "3. Menyepakati jadwal sesi berikutnya/tindak lanjut.",
    ].join("\n");
  } else {
    pembukaan = [
      "1. Salam, doa, dan presensi.",
      "2. Membangun suasana (ice breaking) yang relevan dengan topik.",
      "3. Menyampaikan tujuan layanan dan kontrak waktu.",
      `4. Apersepsi: menanyakan pengalaman siswa terkait "${topik}".`,
    ].join("\n");
    inti = [
      `1. Guru BK menyampaikan materi pokok: ${kb.materi.slice(0, 2).join(" dan ").toLowerCase()}.`,
      `2. Siswa ${kelompok ? "dalam dinamika kelompok" : "berdiskusi dalam kelompok kecil"} membahas studi kasus/pengalaman (metode: ${kb.teknik.toLowerCase()}).`,
      "3. Siswa mengerjakan Lembar Kerja Peserta Didik (LKPD).",
      "4. Presentasi/berbagi hasil dan penguatan dari guru BK.",
    ].join("\n");
    penutup = [
      "1. Siswa menyimpulkan poin penting yang diperoleh.",
      "2. Refleksi: siswa mengisi lembar refleksi.",
      "3. Evaluasi singkat dan penyampaian rencana tindak lanjut.",
      "4. Doa dan salam penutup.",
    ].join("\n");
  }

  const label = JENIS_RPL.find((j) => j.value === p.jenis)?.label ?? "RPL";
  const s = p.school;
  return {
    id: uid(),
    school_id: s.id,
    jenis: p.jenis,
    judul: `${label}: ${topik}`,
    case_id: p.case?.id ?? null,
    recommendation_id: p.recommendation?.id ?? null,
    program_id: p.program_id ?? null,
    program_item_id: p.program_item?.id ?? null,
    status: "draf",
    sections: {
      identitas_sekolah: `${s.nama} (NPSN ${s.npsn}), ${s.alamat}, ${s.kota}`,
      tahun_ajaran: s.tahun_ajaran_aktif,
      semester: s.semester_aktif,
      komponen,
      bidang,
      topik,
      fungsi: fungsi(komponen),
      tujuan_umum: tujuanUmum,
      tujuan_khusus: tujuanKhusus,
      sasaran,
      materi: materiList,
      metode: individual ? `Konseling individual; teknik: ${kb.strategi[0]}` : kb.teknik,
      media: individual ? "Ruang konseling yang menjamin privasi, lembar kerja, alat tulis" : "LCD proyektor, slide/video, LKPD, alat tulis",
      alokasi_waktu: ALOKASI[p.jenis],
      sumber: "Panduan Operasional Penyelenggaraan BK (POP BK); buku referensi BK yang relevan; sumber pendukung terpercaya yang dipilih guru BK.",
      pembukaan,
      inti,
      penutup,
      evaluasi_proses: "Mengamati keterlibatan, antusiasme, keterbukaan, dan kerja sama siswa selama layanan menggunakan lembar observasi (terlampir).",
      evaluasi_hasil: "Mengukur pemahaman baru, perasaan positif, dan rencana tindakan (Understanding, Comfort, Action) melalui instrumen evaluasi hasil (terlampir).",
      tindak_lanjut: individual ? "Sesi lanjutan sesuai kesepakatan, monitoring perkembangan, dan konsultasi dengan pihak terkait bila diperlukan." : "Siswa yang membutuhkan bantuan lebih lanjut ditindaklanjuti melalui konseling individual atau bimbingan kelompok.",
    },
    lampiran: {
      materi: `MATERI LAYANAN: ${topik.toUpperCase()}\n\n${kb.materi.map((m, i) => `${i + 1}. ${m}\n   Uraian: (guru BK melengkapi uraian materi sesuai sumber yang digunakan)`).join("\n\n")}`,
      lkpd: `LEMBAR KERJA PESERTA DIDIK\nTopik: ${topik}\nNama/Kelas: ........................\n\n1. Apa yang kamu pahami tentang ${topik.toLowerCase()}?\n2. Ceritakan satu pengalamanmu yang berkaitan dengan topik ini.\n3. Apa hambatan yang biasanya kamu alami?\n4. Tuliskan dua langkah konkret yang akan kamu lakukan mulai minggu ini.\n5. Siapa yang dapat mendukungmu?`,
      instrumen_proses: `INSTRUMEN EVALUASI PROSES (diisi guru BK)\nSkala: 1 = kurang, 2 = cukup, 3 = baik, 4 = sangat baik\n\n| No | Aspek yang diamati | 1 | 2 | 3 | 4 |\n| 1 | Antusiasme mengikuti layanan |  |  |  |  |\n| 2 | Keaktifan bertanya/berpendapat |  |  |  |  |\n| 3 | Kerja sama/keterbukaan |  |  |  |  |\n| 4 | Ketepatan waktu dan kesungguhan mengerjakan tugas |  |  |  |  |`,
      instrumen_hasil: `INSTRUMEN EVALUASI HASIL (diisi siswa)\nBeri tanda centang pada kolom yang sesuai.\n\n| No | Pernyataan | Ya | Ragu | Tidak |\n| 1 | Saya memahami materi "${topik}" |  |  |  |\n| 2 | Saya merasa layanan ini bermanfaat |  |  |  |\n| 3 | Saya tahu langkah yang akan saya lakukan |  |  |  |\n| 4 | Saya siap menerapkan rencana tindakan saya |  |  |  |`,
      refleksi: `LEMBAR REFLEKSI SISWA\n1. Hal baru yang saya pelajari hari ini: ..........\n2. Perasaan saya setelah mengikuti layanan: ..........\n3. Yang akan saya lakukan setelah ini: ..........\n4. Saran untuk layanan berikutnya: ..........`,
      observasi: `LEMBAR OBSERVASI\nTanggal: ..........  Kelas/Konseli: ..........\nCatatan perilaku yang muncul selama layanan (tuliskan fakta yang diamati, bukan penilaian/label):\n..................................................\nCatatan khusus untuk tindak lanjut:\n..................................................`,
      formulir_tindak_lanjut: `FORMULIR TINDAK LANJUT\nTopik/Kasus: ${topik}\n\n| No | Tindak lanjut | Sasaran | Waktu | Penanggung jawab | Status |\n| 1 |  |  |  |  |  |\n| 2 |  |  |  |  |  |`,
    },
    created_by: p.user_id,
    created_at: nowIso(),
    updated_at: nowIso(),
  };
}

export const RPL_SECTION_LABELS: { key: keyof RPLDocument["sections"]; label: string; multiline?: boolean }[] = [
  { key: "identitas_sekolah", label: "1. Identitas sekolah" },
  { key: "tahun_ajaran", label: "2. Tahun ajaran" },
  { key: "semester", label: "3. Semester" },
  { key: "komponen", label: "4. Komponen layanan" },
  { key: "bidang", label: "5. Bidang layanan" },
  { key: "topik", label: "6. Topik layanan" },
  { key: "fungsi", label: "7. Fungsi layanan" },
  { key: "tujuan_umum", label: "8. Tujuan umum", multiline: true },
  { key: "tujuan_khusus", label: "9. Tujuan khusus", multiline: true },
  { key: "sasaran", label: "10. Sasaran layanan" },
  { key: "materi", label: "11. Materi layanan", multiline: true },
  { key: "metode", label: "12. Metode dan teknik" },
  { key: "media", label: "13. Media dan alat" },
  { key: "alokasi_waktu", label: "14. Alokasi waktu" },
  { key: "sumber", label: "15. Sumber materi", multiline: true },
  { key: "pembukaan", label: "16. Tahap pembukaan", multiline: true },
  { key: "inti", label: "17. Tahap inti", multiline: true },
  { key: "penutup", label: "18. Tahap penutup", multiline: true },
  { key: "evaluasi_proses", label: "19. Evaluasi proses", multiline: true },
  { key: "evaluasi_hasil", label: "20. Evaluasi hasil", multiline: true },
  { key: "tindak_lanjut", label: "21. Rencana tindak lanjut", multiline: true },
];

export const RPL_LAMPIRAN_LABELS: { key: keyof RPLDocument["lampiran"]; label: string }[] = [
  { key: "materi", label: "Lampiran 1. Materi layanan" },
  { key: "lkpd", label: "Lampiran 2. Lembar Kerja Peserta Didik" },
  { key: "instrumen_proses", label: "Lampiran 3. Instrumen evaluasi proses" },
  { key: "instrumen_hasil", label: "Lampiran 4. Instrumen evaluasi hasil" },
  { key: "refleksi", label: "Lampiran 5. Lembar refleksi siswa" },
  { key: "observasi", label: "Lampiran 6. Lembar observasi" },
  { key: "formulir_tindak_lanjut", label: "Lampiran 7. Formulir tindak lanjut" },
];
