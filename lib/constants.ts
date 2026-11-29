import type { Bidang, Komponen, JenisLayanan, StatusKasus, Urgensi, JenisRPL, JenisProgram, Role } from "./data/types";

export const APP_NAME = "SIBIKA";
export const APP_FULL = "Sistem Informasi Bimbingan dan Konseling Adaptif";
export const TAGLINE = "Catat, Analisis, Rencanakan, Layani, dan Evaluasi.";

export const BIDANG: Bidang[] = ["Pribadi", "Sosial", "Belajar", "Karier"];
export const KOMPONEN: Komponen[] = [
  "Layanan Dasar",
  "Layanan Responsif",
  "Peminatan dan Perencanaan Individual",
  "Dukungan Sistem",
];
export const JENIS_LAYANAN: JenisLayanan[] = [
  "Bimbingan klasikal",
  "Bimbingan kelompok",
  "Konseling individual",
  "Konseling kelompok",
  "Konsultasi",
  "Kolaborasi",
  "Konferensi kasus",
  "Kunjungan rumah",
  "Alih tangan kasus",
  "Layanan melalui media",
];
export const STATUS_KASUS: StatusKasus[] = ["Baru", "Dalam asesmen", "Dalam penanganan", "Monitoring", "Selesai", "Dirujuk"];
export const URGENSI: { value: Urgensi; label: string }[] = [
  { value: "rendah", label: "Rendah" },
  { value: "sedang", label: "Sedang" },
  { value: "tinggi", label: "Tinggi" },
  { value: "darurat", label: "Darurat" },
];

/** Kategori permasalahan beserta bidang BK bawaan (dapat diubah guru saat mencatat). */
export const KATEGORI: { nama: string; bidang: Bidang }[] = [
  { nama: "Kedisiplinan", bidang: "Pribadi" },
  { nama: "Keterlambatan", bidang: "Belajar" },
  { nama: "Ketidakhadiran", bidang: "Belajar" },
  { nama: "Motivasi belajar", bidang: "Belajar" },
  { nama: "Kesulitan belajar", bidang: "Belajar" },
  { nama: "Konflik teman sebaya", bidang: "Sosial" },
  { nama: "Perundungan", bidang: "Sosial" },
  { nama: "Penyesuaian diri", bidang: "Sosial" },
  { nama: "Manajemen emosi", bidang: "Pribadi" },
  { nama: "Kepercayaan diri", bidang: "Pribadi" },
  { nama: "Penggunaan gawai", bidang: "Pribadi" },
  { nama: "Perencanaan karier", bidang: "Karier" },
  { nama: "Permasalahan keluarga", bidang: "Pribadi" },
  { nama: "Permasalahan lainnya", bidang: "Pribadi" },
];

export const SUMBER_INFORMASI = [
  "Siswa datang sendiri",
  "Wali kelas",
  "Guru mata pelajaran",
  "Orang tua/wali",
  "Teman sebaya",
  "Observasi guru BK",
  "Tata tertib/kesiswaan",
  "Hasil asesmen",
];

export const JENIS_RPL: { value: JenisRPL; label: string; layanan: JenisLayanan }[] = [
  { value: "klasikal", label: "RPL Bimbingan Klasikal", layanan: "Bimbingan klasikal" },
  { value: "kelompok", label: "RPL Bimbingan Kelompok", layanan: "Bimbingan kelompok" },
  { value: "konseling_individual", label: "RPL Konseling Individual", layanan: "Konseling individual" },
  { value: "konseling_kelompok", label: "RPL Konseling Kelompok", layanan: "Konseling kelompok" },
  { value: "konsultasi", label: "RPL Konsultasi", layanan: "Konsultasi" },
  { value: "lainnya", label: "RPL Layanan Lainnya", layanan: "Layanan melalui media" },
];

export const JENIS_PROGRAM: { value: JenisProgram; label: string; tabel: "annual_programs" | "semester_programs" }[] = [
  { value: "tahunan", label: "Program Tahunan", tabel: "annual_programs" },
  { value: "kelas", label: "Program Layanan Berdasarkan Kebutuhan Kelas", tabel: "annual_programs" },
  { value: "pencegahan", label: "Program Pencegahan", tabel: "annual_programs" },
  { value: "pengembangan", label: "Program Pengembangan Siswa", tabel: "annual_programs" },
  { value: "semester", label: "Program Semester", tabel: "semester_programs" },
  { value: "bulanan", label: "Program Bulanan", tabel: "semester_programs" },
  { value: "mingguan", label: "Program Mingguan", tabel: "semester_programs" },
];

export const ROLE_LABEL: Record<Role, string> = {
  admin: "Administrator",
  guru_bk: "Guru BK",
  kepala_sekolah: "Kepala Sekolah",
  wali_kelas: "Wali Kelas",
};

export const BIDANG_COLOR: Record<Bidang, string> = {
  Pribadi: "var(--c1)",
  Sosial: "var(--c2)",
  Belajar: "var(--c3)",
  Karier: "var(--c4)",
};

export const STATUS_COLOR: Record<StatusKasus, string> = {
  Baru: "bg-sky-100 text-sky-800 dark:bg-sky-900/40 dark:text-sky-200",
  "Dalam asesmen": "bg-indigo-100 text-indigo-800 dark:bg-indigo-900/40 dark:text-indigo-200",
  "Dalam penanganan": "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200",
  Monitoring: "bg-violet-100 text-violet-800 dark:bg-violet-900/40 dark:text-violet-200",
  Selesai: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200",
  Dirujuk: "bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-200",
};

export const URGENSI_COLOR: Record<Urgensi, string> = {
  rendah: "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200",
  sedang: "bg-sky-100 text-sky-800 dark:bg-sky-900/40 dark:text-sky-200",
  tinggi: "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200",
  darurat: "bg-rose-600 text-white",
};

export const BULAN = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
export const HARI = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];

export const DISCLAIMER_REKOMENDASI =
  "Draf ini merupakan alat bantu pendukung keputusan guru BK, bukan diagnosis psikologis dan bukan keputusan otomatis terhadap siswa. Guru BK wajib meninjau, mengubah, menyetujui, atau menolaknya.";
