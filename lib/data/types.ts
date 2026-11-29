// Model domain SIBIKA. Nama kolom sengaja memakai snake_case agar identik
// dengan kolom PostgreSQL (supabase/migrations/001_schema.sql), sehingga
// adapter Supabase tidak perlu pemetaan kolom.

export type Role = "admin" | "guru_bk" | "kepala_sekolah" | "wali_kelas";
export type Bidang = "Pribadi" | "Sosial" | "Belajar" | "Karier";
export type Komponen =
  | "Layanan Dasar"
  | "Layanan Responsif"
  | "Peminatan dan Perencanaan Individual"
  | "Dukungan Sistem";
export type Urgensi = "rendah" | "sedang" | "tinggi" | "darurat";
export type StatusKasus = "Baru" | "Dalam asesmen" | "Dalam penanganan" | "Monitoring" | "Selesai" | "Dirujuk";
export type JenisLayanan =
  | "Bimbingan klasikal"
  | "Bimbingan kelompok"
  | "Konseling individual"
  | "Konseling kelompok"
  | "Konsultasi"
  | "Kolaborasi"
  | "Konferensi kasus"
  | "Kunjungan rumah"
  | "Alih tangan kasus"
  | "Layanan melalui media";

export interface Lampiran {
  id: string;
  nama: string;
  tipe: string;
  ukuran: number;
  path: string; // demo: kunci IndexedDB; supabase: path di bucket privat
}

export interface SchoolSettings {
  session_timeout_menit: number;
  retensi_tahun: number;
  ai_aktif: boolean;
  nomor_kasus_prefix: string;
}

export interface School {
  id: string;
  nama: string;
  npsn: string;
  jenjang: string;
  alamat: string;
  kota: string;
  provinsi: string;
  kepala_sekolah: string;
  nip_kepala: string;
  tahun_ajaran_aktif: string;
  semester_aktif: "Ganjil" | "Genap";
  visi: string;
  misi: string;
  dasar_hukum: string[];
  pengaturan: SchoolSettings;
  created_at: string;
}

export interface Profile {
  id: string;
  school_id: string;
  nama: string;
  email: string;
  role: Role;
  nip: string;
  kelas_binaan: string | null; // untuk wali kelas
  aktif: boolean;
  created_at: string;
}

export interface Student {
  id: string;
  school_id: string;
  nis: string;
  nisn: string;
  nama: string;
  kelas: string;
  jenis_kelamin: "L" | "P";
  tahun_ajaran: string;
  wali_kelas: string;
  tanggal_lahir: string;
  cita_cita: string;
  minat: string;
  catatan_pendukung: string; // rahasia: hanya guru BK
  aktif: boolean;
  created_at: string;
}

export interface Case {
  id: string;
  school_id: string;
  nomor_kasus: string;
  student_id: string;
  kelas: string;
  tanggal_kejadian: string;
  sumber_informasi: string;
  lokasi: string;
  bidang: Bidang;
  kategori: string;
  deskripsi: string;
  hasil_observasi: string;
  hasil_wawancara: string;
  faktor_pendukung: string;
  urgensi: Urgensi;
  tindakan_awal: string;
  rencana_tindak_lanjut: string;
  jadwal_tindak_lanjut: string | null;
  status: StatusKasus;
  rahasia: boolean;
  indikasi_keselamatan: boolean;
  lampiran: Lampiran[];
  referral_id: string | null;
  counselor_id: string;
  created_by: string;
  created_at: string;
  updated_at: string;
}

export type JenisCatatan = "catatan" | "status" | "analisis" | "rekomendasi" | "layanan" | "evaluasi" | "tindak_lanjut" | "rujukan";

export interface CaseNote {
  id: string;
  case_id: string;
  tanggal: string;
  jenis: JenisCatatan;
  isi: string;
  status_baru: StatusKasus | null;
  created_by: string;
  created_at: string;
}

export interface NeedsAssessmentItem {
  bidang: Bidang;
  kebutuhan: string;
  persentase: number; // % siswa yang memilih butir kebutuhan
}

export interface NeedsAssessment {
  id: string;
  school_id: string;
  judul: string;
  instrumen: string;
  kelas: string;
  tanggal: string;
  tahun_ajaran: string;
  semester: "Ganjil" | "Genap";
  jumlah_responden: number;
  hasil: NeedsAssessmentItem[];
  catatan: string;
  created_by: string;
  created_at: string;
}

export type StatusRekomendasi = "draf" | "disetujui" | "ditolak";

export interface ServiceRecommendation {
  id: string;
  case_id: string;
  student_id: string;
  status: StatusRekomendasi;
  sumber: "rule-based" | "ai";
  ringkasan: string;
  kebutuhan: string[];
  bidang: Bidang;
  komponen: Komponen;
  jenis_layanan: JenisLayanan[];
  jenis_terpilih: JenisLayanan | null;
  tujuan: string;
  strategi: string[];
  durasi: string;
  pihak_terlibat: string[];
  indikator: string[];
  rencana_evaluasi: string;
  tindak_lanjut: string;
  peringatan_keselamatan: boolean;
  catatan_guru: string;
  reviewed_by: string | null;
  reviewed_at: string | null;
  created_by: string;
  created_at: string;
}

export type StatusLayanan = "direncanakan" | "terlaksana" | "batal";

export interface CounselingService {
  id: string;
  school_id: string;
  case_id: string | null;
  recommendation_id: string | null;
  rpl_id: string | null;
  program_id: string | null;
  program_item_id: string | null;
  student_ids: string[];
  tanggal: string;
  waktu: string;
  jenis_layanan: JenisLayanan;
  sasaran: string;
  kelas: string;
  topik: string;
  tujuan: string;
  ringkasan: string;
  hasil: string;
  evaluasi_proses: string;
  evaluasi_hasil: string;
  kendala: string;
  tindak_lanjut: string;
  status: StatusLayanan;
  dokumentasi: Lampiran[];
  counselor_id: string;
  created_at: string;
  updated_at: string;
}

export interface ProgramItem {
  id: string;
  bidang: Bidang;
  komponen: Komponen;
  kebutuhan: string;
  tujuan: string;
  topik: string;
  strategi: string;
  sasaran: string;
  waktu: string;
  indikator: string;
  evaluasi: string;
}

export interface ProgramBagian {
  rasional: string;
  dasar_hukum: string[];
  visi: string;
  misi: string;
  deskripsi_kebutuhan: string;
  tujuan: string;
  komponen: string;
  bidang: string;
  rencana_operasional: string;
  pengembangan_tema: string;
  jadwal: string;
  sarana: string;
  evaluasi: string;
  anggaran: string;
}

export type JenisProgram = "tahunan" | "semester" | "bulanan" | "mingguan" | "kelas" | "pencegahan" | "pengembangan";
export type StatusDokumen = "draf" | "diajukan" | "disahkan";

export interface Program {
  id: string;
  school_id: string;
  annual_program_id?: string | null;
  jenis: JenisProgram;
  judul: string;
  tahun_ajaran: string;
  semester: "Ganjil" | "Genap" | null;
  periode: string;
  sasaran_kelas: string;
  status: StatusDokumen;
  bagian: ProgramBagian;
  items: ProgramItem[];
  disahkan_oleh: string | null;
  disahkan_at: string | null;
  created_by: string;
  created_at: string;
  updated_at: string;
}

export type JenisRPL = "klasikal" | "kelompok" | "konseling_individual" | "konseling_kelompok" | "konsultasi" | "lainnya";

export interface RPLSections {
  identitas_sekolah: string;
  tahun_ajaran: string;
  semester: string;
  komponen: string;
  bidang: string;
  topik: string;
  fungsi: string;
  tujuan_umum: string;
  tujuan_khusus: string;
  sasaran: string;
  materi: string;
  metode: string;
  media: string;
  alokasi_waktu: string;
  sumber: string;
  pembukaan: string;
  inti: string;
  penutup: string;
  evaluasi_proses: string;
  evaluasi_hasil: string;
  tindak_lanjut: string;
}

export interface RPLLampiran {
  materi: string;
  lkpd: string;
  instrumen_proses: string;
  instrumen_hasil: string;
  refleksi: string;
  observasi: string;
  formulir_tindak_lanjut: string;
}

export interface RPLDocument {
  id: string;
  school_id: string;
  jenis: JenisRPL;
  judul: string;
  case_id: string | null;
  recommendation_id: string | null;
  program_id: string | null;
  program_item_id: string | null;
  sections: RPLSections;
  lampiran: RPLLampiran;
  status: "draf" | "final";
  created_by: string;
  created_at: string;
  updated_at: string;
}

export interface DailyJournal {
  id: string;
  school_id: string;
  tanggal: string;
  jenis_kegiatan: string;
  sasaran: string;
  topik: string;
  hasil: string;
  tindak_lanjut: string;
  keterangan: string;
  service_id: string | null;
  case_id: string | null;
  sumber: "otomatis" | "manual";
  counselor_id: string;
  created_at: string;
}

export interface IndikatorNilai {
  nama: string;
  nilai: number; // skala 1-5 yang ditetapkan guru, bukan label kepribadian
}

export interface Evaluation {
  id: string;
  case_id: string | null;
  student_id: string;
  service_id: string | null;
  tanggal: string;
  catatan_perkembangan: string;
  hasil_evaluasi: string;
  ketercapaian: "belum" | "sebagian" | "tercapai";
  umpan_balik_siswa: string;
  indikator: IndikatorNilai[];
  created_by: string;
  created_at: string;
}

export interface FollowUp {
  id: string;
  case_id: string | null;
  student_id: string | null;
  service_id: string | null;
  tanggal: string;
  waktu: string;
  jenis: string;
  deskripsi: string;
  status: "terjadwal" | "selesai" | "batal";
  penanggung_jawab: string;
  hasil: string;
  terlihat_wali_kelas: boolean;
  created_by: string;
  created_at: string;
}

export interface ReportSection {
  judul: string;
  isi: string;
  tabel?: { kepala: string[]; baris: (string | number)[][] };
}

export interface Report {
  id: string;
  school_id: string;
  jenis: string;
  judul: string;
  periode_mulai: string;
  periode_selesai: string;
  filter: Record<string, string>;
  agregat: boolean;
  bagian: ReportSection[];
  status: StatusDokumen;
  created_by: string;
  created_at: string;
  updated_at: string;
}

export type JenisAgenda = "konseling" | "klasikal" | "kelompok" | "tindak_lanjut" | "program" | "lainnya";

export interface CalendarEvent {
  id: string;
  school_id: string;
  judul: string;
  jenis: JenisAgenda;
  tanggal: string;
  waktu_mulai: string;
  waktu_selesai: string;
  lokasi: string;
  deskripsi: string;
  ref_type: "program" | "case" | "service" | "follow_up" | null;
  ref_id: string | null;
  pengingat_menit: number;
  created_by: string;
  created_at: string;
}

export interface ArchiveDocument {
  id: string;
  school_id: string;
  nama: string;
  kategori: string;
  ref_type: string | null;
  ref_id: string | null;
  rahasia: boolean;
  tipe: string;
  ukuran: number;
  storage_path: string;
  created_by: string;
  created_at: string;
}

export interface Referral {
  id: string;
  student_id: string;
  dari_user_id: string;
  tanggal: string;
  alasan: string;
  bidang: Bidang;
  status: "menunggu" | "diterima" | "ditolak";
  case_id: string | null;
  tanggapan: string;
  created_at: string;
}

export interface AuditLog {
  id: string;
  user_id: string;
  user_nama: string;
  role: Role;
  aksi: string;
  tabel: string;
  record_id: string | null;
  ringkasan: string;
  created_at: string;
}

export interface DB {
  schools: School[];
  profiles: Profile[];
  students: Student[];
  cases: Case[];
  case_notes: CaseNote[];
  needs_assessments: NeedsAssessment[];
  service_recommendations: ServiceRecommendation[];
  counseling_services: CounselingService[];
  annual_programs: Program[];
  semester_programs: Program[];
  rpl_documents: RPLDocument[];
  daily_journals: DailyJournal[];
  evaluations: Evaluation[];
  follow_ups: FollowUp[];
  reports: Report[];
  calendar_events: CalendarEvent[];
  documents: ArchiveDocument[];
  referrals: Referral[];
  audit_logs: AuditLog[];
}

export type TableName = keyof DB;
export type Row<T extends TableName> = DB[T][number];

export const TABLES: TableName[] = [
  "schools", "profiles", "students", "cases", "case_notes", "needs_assessments",
  "service_recommendations", "counseling_services", "annual_programs", "semester_programs",
  "rpl_documents", "daily_journals", "evaluations", "follow_ups", "reports",
  "calendar_events", "documents", "referrals", "audit_logs",
];
