import type {
  ArchiveDocument, AuditLog, CalendarEvent, Case, CaseNote, CounselingService, DailyJournal, DB, Evaluation, FollowUp,
  JenisLayanan, JenisRPL, NeedsAssessment, Profile, Program, ProgramItem, Referral, Report, Row, RPLDocument, School,
  ServiceRecommendation, StatusKasus, Student, TableName,
} from "./types";
import { can, canEditCase, type Permission } from "../auth/permissions";
import { analyzeCase, detectSafety } from "../engine/analysis";
import { generateRPL } from "../engine/rpl";
import { generateProgram, type ProgramParams } from "../engine/program";
import { generateReport, type ReportParams } from "../engine/report";
import { JENIS_PROGRAM, JENIS_RPL } from "../constants";
import { nowIso, todayStr, uid } from "../utils";
import { cariSiswa, normNama, NIS_SEMENTARA, type SiswaRekap } from "../import/rekap-siswa";
import { emailSementara, type GuruRow } from "../import/guru";

/** Penerima perubahan: state React (mode demo) dan/atau basis data jarak jauh (Supabase). */
export interface Sink {
  commit(db: DB): void;
  upsert?(table: TableName, row: Record<string, unknown>): Promise<void>;
  remove?(table: TableName, id: string): Promise<void>;
}

export class AccessError extends Error {}
export class ValidationError extends Error {}

const req = (v: unknown, label: string) => {
  if (v === undefined || v === null || (typeof v === "string" && !v.trim())) throw new ValidationError(`${label} wajib diisi.`);
};

/**
 * Repositori: satu-satunya jalur mutasi data. Setiap operasi memeriksa
 * izin, memvalidasi input, mencatat audit log, dan menjaga keterhubungan
 * antarmodul (kasus → rekomendasi → RPL → layanan → jurnal → evaluasi).
 */
export class Repo {
  constructor(public db: DB, public user: Profile, private sink: Sink) {}

  get school(): School {
    return this.db.schools[0]!;
  }

  // ---------- primitif ----------
  private require(p: Permission) {
    if (!can(this.user, p)) throw new AccessError("Anda tidak memiliki kewenangan untuk tindakan ini.");
  }

  private set<T extends TableName>(table: T, rows: DB[T]) {
    this.db = { ...this.db, [table]: rows };
  }

  private put<T extends TableName>(table: T, row: Row<T>) {
    const rows = this.db[table] as Row<T>[];
    const i = rows.findIndex((r) => (r as { id: string }).id === (row as { id: string }).id);
    const next = i >= 0 ? rows.map((r, j) => (j === i ? row : r)) : [row, ...rows];
    this.set(table, next as DB[T]);
    void this.sink.upsert?.(table, row as unknown as Record<string, unknown>);
  }

  private del(table: TableName, id: string) {
    this.set(table, (this.db[table] as { id: string }[]).filter((r) => r.id !== id) as DB[typeof table]);
    void this.sink.remove?.(table, id);
  }

  private get<T extends TableName>(table: T, id: string): Row<T> {
    const r = (this.db[table] as Row<T>[]).find((x) => (x as { id: string }).id === id);
    if (!r) throw new ValidationError("Data tidak ditemukan.");
    return r;
  }

  audit(aksi: string, tabel: string, record_id: string | null, ringkasan: string) {
    const log: AuditLog = { id: uid(), user_id: this.user.id, user_nama: this.user.nama, role: this.user.role, aksi, tabel, record_id, ringkasan, created_at: nowIso() };
    this.put("audit_logs", log);
  }

  done() {
    this.sink.commit(this.db);
  }

  private note(case_id: string, jenis: CaseNote["jenis"], isi: string, status_baru: StatusKasus | null = null) {
    this.put("case_notes", { id: uid(), case_id, tanggal: todayStr(), jenis, isi, status_baru, created_by: this.user.id, created_at: nowIso() });
  }

  private editableCase(id: string): Case {
    const c = this.get("cases", id);
    if (!canEditCase(this.user, c)) throw new AccessError("Kasus ini bersifat rahasia dan hanya dapat diubah konselor penanggung jawab.");
    return c;
  }

  // ---------- siswa ----------
  saveStudent(s: Partial<Student> & { id?: string }): Student {
    this.require("students.manage");
    // Pengguna tanpa akses data sensitif (mis. admin) hanya melihat nilai tersamar;
    // kolom tersebut tidak boleh ikut tertimpa saat menyimpan.
    if (!can(this.user, "students.view_sensitive")) {
      const { catatan_pendukung: _c, tanggal_lahir: _t, ...rest } = s;
      s = rest;
      if (s.nisn?.startsWith("•")) delete s.nisn;
    }
    req(s.nis, "NIS"); req(s.nama, "Nama siswa"); req(s.kelas, "Kelas");
    if (s.nisn && !/^\d{10}$/.test(s.nisn)) throw new ValidationError("NISN harus 10 digit angka.");
    if (this.db.students.some((x) => x.nis === s.nis && x.id !== s.id)) throw new ValidationError(`NIS ${s.nis} sudah terdaftar.`);
    const prev = s.id ? this.get("students", s.id) : undefined;
    const row: Student = {
      id: s.id ?? uid(), school_id: this.school.id, nis: "", nisn: "", nama: "", kelas: "", jenis_kelamin: "L",
      tahun_ajaran: this.school.tahun_ajaran_aktif, wali_kelas: "", tanggal_lahir: "", cita_cita: "", minat: "",
      catatan_pendukung: "", aktif: true, created_at: nowIso(), ...prev, ...s,
    } as Student;
    this.put("students", row);
    this.audit(prev ? "update" : "create", "students", row.id, `${prev ? "Mengubah" : "Menambah"} data siswa NIS ${row.nis}`);
    return row;
  }

  importStudents(rows: Partial<Student>[]): { ok: number; errors: string[] } {
    this.require("students.manage");
    const errors: string[] = [];
    let ok = 0;
    rows.forEach((r, i) => {
      try {
        const existing = this.db.students.find((x) => x.nis === String(r.nis));
        this.saveStudent({ ...r, nis: String(r.nis ?? ""), id: existing?.id });
        ok++;
      } catch (e) {
        errors.push(`Baris ${i + 2}: ${(e as Error).message}`);
      }
    });
    this.audit("import", "students", null, `Impor ${ok} data siswa dari Excel`);
    return { ok, errors };
  }

  /**
   * Impor daftar siswa (nama, L/P, kelas) dari berkas rekap sekolah. Berkas
   * rekap tidak memuat NIS, jadi siswa baru diberi NIS sementara (awalan TMP-)
   * yang perlu dilengkapi. Siswa dengan nama + kelas yang sama dilewati,
   * sehingga berkas yang sama aman diimpor ulang.
   */
  importRekapSiswa(files: { berkas: string; kelas: string; siswa: SiswaRekap[] }[]): { baru: number; sudahAda: number; errors: string[] } {
    this.require("students.manage");
    const res = { baru: 0, sudahAda: 0, errors: [] as string[] };
    const logs = this.db.audit_logs;
    for (const f of files) {
      const kelas = f.kelas.trim();
      if (!kelas) { res.errors.push(`${f.berkas}: kelas wajib diisi.`); continue; }
      for (const r of f.siswa) {
        try {
          const nama = r.nama.replace(/\s+/g, " ").trim();
          if (cariSiswa(this.db.students, nama, kelas)) { res.sudahAda++; continue; }
          this.saveStudent({ nis: this.nextTempNis(kelas), nama, kelas, jenis_kelamin: r.jk ?? "L", tahun_ajaran: this.school.tahun_ajaran_aktif });
          res.baru++;
        } catch (e) {
          res.errors.push(`${f.berkas} baris ${r.baris} (${r.nama}): ${(e as Error).message}`);
        }
      }
    }
    // satu entri audit ringkas, bukan satu per siswa
    this.set("audit_logs", logs);
    this.audit("import", "students", null, `Impor ${res.baru} siswa dari ${files.length} berkas rekap kelas`);
    return res;
  }

  private nextTempNis(kelas: string): string {
    const k = kelas.replace(/[^0-9A-Za-z]/g, "").slice(0, 6);
    const used = new Set(this.db.students.map((x) => x.nis));
    for (let i = 1; ; i++) {
      const nis = `${NIS_SEMENTARA}${k}-${String(i).padStart(3, "0")}`;
      if (!used.has(nis)) return nis;
    }
  }

  deleteStudent(id: string) {
    this.require("students.manage");
    const s = this.get("students", id);
    // Penghapusan berantai: data anak tidak boleh tertinggal tanpa induk
    for (const c of this.db.cases.filter((c) => c.student_id === id)) this.deleteCaseInternal(c.id);
    for (const e of this.db.evaluations.filter((e) => e.student_id === id)) this.del("evaluations", e.id);
    for (const f of this.db.follow_ups.filter((f) => f.student_id === id)) this.del("follow_ups", f.id);
    for (const r of this.db.referrals.filter((r) => r.student_id === id)) this.del("referrals", r.id);
    for (const sv of this.db.counseling_services.filter((x) => x.student_ids.includes(id))) {
      this.put("counseling_services", { ...sv, student_ids: sv.student_ids.filter((x) => x !== id) });
    }
    this.del("students", id);
    this.audit("delete", "students", id, `Menghapus siswa NIS ${s.nis} beserta data terkait`);
  }

  // ---------- kasus ----------
  nextCaseNumber(): string {
    const y = new Date().getFullYear();
    const prefix = `${this.school.pengaturan.nomor_kasus_prefix}-${y}-`;
    const max = this.db.cases.filter((c) => c.nomor_kasus.startsWith(prefix)).map((c) => Number(c.nomor_kasus.slice(prefix.length)) || 0).reduce((a, b) => Math.max(a, b), 0);
    return prefix + String(max + 1).padStart(4, "0");
  }

  saveCase(data: Partial<Case> & { id?: string }): Case {
    this.require("cases.manage");
    req(data.student_id, "Nama siswa"); req(data.tanggal_kejadian, "Tanggal kejadian"); req(data.bidang, "Bidang permasalahan");
    req(data.kategori, "Kategori permasalahan"); req(data.deskripsi, "Deskripsi kasus");
    const prev = data.id ? this.editableCase(data.id) : undefined;
    const st = this.get("students", data.student_id!);
    const row: Case = {
      id: data.id ?? uid(), school_id: this.school.id, nomor_kasus: prev?.nomor_kasus ?? this.nextCaseNumber(), student_id: st.id,
      tanggal_kejadian: todayStr(), sumber_informasi: "", lokasi: "", bidang: "Pribadi", kategori: "", deskripsi: "", hasil_observasi: "",
      hasil_wawancara: "", faktor_pendukung: "", urgensi: "sedang", tindakan_awal: "", rencana_tindak_lanjut: "", jadwal_tindak_lanjut: null,
      status: "Baru", rahasia: false, indikasi_keselamatan: false, lampiran: [], referral_id: null, counselor_id: this.user.id, created_by: this.user.id,
      created_at: nowIso(), ...prev, ...data, kelas: data.kelas || st.kelas, updated_at: nowIso(),
    } as Case;
    const safety = detectSafety(row);
    row.indikasi_keselamatan = row.indikasi_keselamatan || safety.terindikasi;
    this.put("cases", row);
    if (!prev) {
      this.note(row.id, "catatan", `Kasus ${row.nomor_kasus} dicatat. Tindakan awal: ${row.tindakan_awal || "-"}`, row.status);
      this.put("daily_journals", {
        id: uid(), school_id: this.school.id, tanggal: todayStr(), jenis_kegiatan: "Pencatatan kasus", sasaran: `Konseli kelas ${row.kelas}`,
        topik: `${row.bidang} — ${row.kategori}`, hasil: "Kasus tercatat dan masuk tahap asesmen", tindak_lanjut: row.rencana_tindak_lanjut,
        keterangan: row.nomor_kasus, service_id: null, case_id: row.id, sumber: "otomatis", counselor_id: this.user.id, created_at: nowIso(),
      } satisfies DailyJournal);
    } else if (prev.status !== row.status) {
      this.note(row.id, "status", `Status diubah dari ${prev.status} menjadi ${row.status}.`, row.status);
    }
    if (row.jadwal_tindak_lanjut && row.jadwal_tindak_lanjut !== prev?.jadwal_tindak_lanjut) {
      this.scheduleFollowUp({ case_id: row.id, student_id: row.student_id, tanggal: row.jadwal_tindak_lanjut, jenis: "Sesi lanjutan", deskripsi: row.rencana_tindak_lanjut || "Tindak lanjut kasus" }, false);
    }
    this.audit(prev ? "update" : "create", "cases", row.id, `${prev ? "Mengubah" : "Mencatat"} kasus ${row.nomor_kasus}`);
    return row;
  }

  setCaseStatus(id: string, status: StatusKasus, keterangan = "") {
    const c = this.editableCase(id);
    if (c.status === status) return;
    this.put("cases", { ...c, status, updated_at: nowIso() });
    this.note(id, "status", `Status diubah dari ${c.status} menjadi ${status}.${keterangan ? " " + keterangan : ""}`, status);
    this.audit("update", "cases", id, `Status kasus ${c.nomor_kasus} → ${status}`);
  }

  addCaseNote(case_id: string, isi: string, jenis: CaseNote["jenis"] = "catatan") {
    this.editableCase(case_id);
    req(isi, "Isi catatan");
    this.note(case_id, jenis, isi);
    this.audit("create", "case_notes", case_id, "Menambah catatan perkembangan kasus");
  }

  private deleteCaseInternal(id: string) {
    for (const n of this.db.case_notes.filter((n) => n.case_id === id)) this.del("case_notes", n.id);
    for (const r of this.db.service_recommendations.filter((r) => r.case_id === id)) this.del("service_recommendations", r.id);
    for (const f of this.db.follow_ups.filter((f) => f.case_id === id)) this.del("follow_ups", f.id);
    for (const e of this.db.evaluations.filter((e) => e.case_id === id)) this.del("evaluations", e.id);
    for (const j of this.db.daily_journals.filter((j) => j.case_id === id && !j.service_id)) this.del("daily_journals", j.id);
    for (const s of this.db.counseling_services.filter((s) => s.case_id === id)) this.put("counseling_services", { ...s, case_id: null });
    for (const r of this.db.rpl_documents.filter((r) => r.case_id === id)) this.put("rpl_documents", { ...r, case_id: null });
    this.del("cases", id);
  }

  deleteCase(id: string) {
    const c = this.editableCase(id);
    this.deleteCaseInternal(id);
    this.audit("delete", "cases", id, `Menghapus kasus ${c.nomor_kasus}`);
  }

  logView(case_id: string) {
    const c = this.db.cases.find((x) => x.id === case_id);
    if (c) this.audit("view", "cases", case_id, `Membuka kasus ${c.nomor_kasus}`);
  }

  // ---------- analisis & rekomendasi ----------
  analyzeCase(case_id: string, override?: Partial<ServiceRecommendation>): ServiceRecommendation {
    this.require("recommendations.manage");
    const c = this.editableCase(case_id);
    const st = this.db.students.find((s) => s.id === c.student_id);
    const draft = analyzeCase(c, st, this.db.cases);
    const rec: ServiceRecommendation = {
      ...draft, ...override, id: uid(), status: "draf", jenis_terpilih: null, catatan_guru: "", reviewed_by: null, reviewed_at: null,
      created_by: this.user.id, created_at: nowIso(),
    };
    this.put("service_recommendations", rec);
    this.note(case_id, "analisis", `Draf analisis kebutuhan dan rekomendasi layanan dibuat (${rec.sumber}).${rec.peringatan_keselamatan ? " PERINGATAN: terdapat indikasi ancaman keselamatan." : ""}`);
    if (c.status === "Baru") this.setCaseStatus(case_id, "Dalam asesmen");
    this.audit("create", "service_recommendations", rec.id, `Membuat draf rekomendasi untuk kasus ${c.nomor_kasus}`);
    return rec;
  }

  saveRecommendation(rec: ServiceRecommendation) {
    this.require("recommendations.manage");
    this.editableCase(rec.case_id);
    this.put("service_recommendations", rec);
    this.audit("update", "service_recommendations", rec.id, "Mengedit rekomendasi layanan");
  }

  reviewRecommendation(id: string, keputusan: "disetujui" | "ditolak", jenis_terpilih: JenisLayanan | null, catatan: string) {
    this.require("recommendations.manage");
    const r = this.get("service_recommendations", id);
    const c = this.editableCase(r.case_id);
    if (keputusan === "disetujui" && !jenis_terpilih) throw new ValidationError("Pilih jenis layanan yang disetujui.");
    if (keputusan === "ditolak" && !catatan.trim()) throw new ValidationError("Tuliskan alasan penolakan.");
    this.put("service_recommendations", { ...r, status: keputusan, jenis_terpilih, catatan_guru: catatan, reviewed_by: this.user.id, reviewed_at: nowIso() });
    this.note(c.id, "rekomendasi", keputusan === "disetujui" ? `Rekomendasi disetujui guru BK: ${jenis_terpilih}. ${catatan}` : `Rekomendasi ditolak guru BK. Alasan: ${catatan}`);
    if (keputusan === "disetujui" && ["Baru", "Dalam asesmen"].includes(c.status)) this.setCaseStatus(c.id, "Dalam penanganan");
    this.audit("approve", "service_recommendations", id, `Rekomendasi ${keputusan}`);
  }

  deleteRecommendation(id: string) {
    this.require("recommendations.manage");
    const r = this.get("service_recommendations", id);
    this.editableCase(r.case_id);
    this.del("service_recommendations", id);
    this.audit("delete", "service_recommendations", id, "Menghapus rekomendasi");
  }

  // ---------- RPL ----------
  createRPL(params: Omit<Parameters<typeof generateRPL>[0], "school" | "user_id">): RPLDocument {
    this.require("rpl.manage");
    const doc = generateRPL({ ...params, school: this.school, user_id: this.user.id });
    this.put("rpl_documents", doc);
    if (doc.case_id) this.note(doc.case_id, "layanan", `RPL dibuat: ${doc.judul}`);
    this.audit("create", "rpl_documents", doc.id, `Membuat ${doc.judul}`);
    return doc;
  }

  createRPLFromRecommendation(rec_id: string, jenis?: JenisRPL): RPLDocument {
    const r = this.get("service_recommendations", rec_id);
    if (r.status !== "disetujui") throw new ValidationError("RPL hanya dapat dibuat dari rekomendasi yang telah disetujui guru BK.");
    const c = this.editableCase(r.case_id);
    const st = this.db.students.find((s) => s.id === c.student_id) ?? null;
    const j = jenis ?? JENIS_RPL.find((x) => x.layanan === r.jenis_terpilih)?.value ?? "konseling_individual";
    return this.createRPL({ jenis: j, case: c, student: st, recommendation: r, kategori: c.kategori, bidang: c.bidang, komponen: r.komponen });
  }

  saveRPL(doc: RPLDocument) {
    this.require("rpl.manage");
    this.put("rpl_documents", { ...doc, updated_at: nowIso() });
    this.audit("update", "rpl_documents", doc.id, `Menyimpan ${doc.judul}`);
  }

  deleteRPL(id: string) {
    this.require("rpl.manage");
    const d = this.get("rpl_documents", id);
    for (const s of this.db.counseling_services.filter((s) => s.rpl_id === id)) this.put("counseling_services", { ...s, rpl_id: null });
    this.del("rpl_documents", id);
    this.audit("delete", "rpl_documents", id, `Menghapus ${d.judul}`);
  }

  // ---------- program ----------
  private programTable(p: Pick<Program, "jenis">) {
    return JENIS_PROGRAM.find((j) => j.value === p.jenis)!.tabel;
  }

  generateProgram(params: Omit<ProgramParams, "user_id">): Program {
    this.require("programs.manage");
    const p = generateProgram(this.db, this.school, { ...params, user_id: this.user.id });
    if (this.programTable(p) === "semester_programs") {
      const annual = this.db.annual_programs.find((a) => a.jenis === "tahunan" && a.tahun_ajaran === p.tahun_ajaran);
      p.annual_program_id = annual?.id ?? null;
    }
    this.put(this.programTable(p), p);
    this.audit("create", this.programTable(p), p.id, `Membuat draf ${p.judul}`);
    return p;
  }

  saveProgram(p: Program) {
    this.require("programs.manage");
    const prev = this.get(this.programTable(p), p.id);
    const changedAfterApproval = prev.status === "disahkan";
    this.put(this.programTable(p), { ...p, status: changedAfterApproval ? "draf" : p.status, disahkan_at: changedAfterApproval ? null : p.disahkan_at, disahkan_oleh: changedAfterApproval ? null : p.disahkan_oleh, updated_at: nowIso() });
    this.audit("update", this.programTable(p), p.id, `Mengedit ${p.judul}${changedAfterApproval ? " (perlu pengesahan ulang)" : ""}`);
  }

  submitProgram(p: Program) {
    this.require("programs.manage");
    this.put(this.programTable(p), { ...p, status: "diajukan", updated_at: nowIso() });
    this.audit("update", this.programTable(p), p.id, `Mengajukan pengesahan ${p.judul}`);
  }

  approveProgram(p: Program) {
    this.require("programs.approve");
    if (p.status !== "diajukan") throw new ValidationError("Program harus diajukan oleh guru BK sebelum disahkan.");
    this.put(this.programTable(p), { ...p, status: "disahkan", disahkan_oleh: this.user.id, disahkan_at: nowIso() });
    this.audit("approve", this.programTable(p), p.id, `Mengesahkan ${p.judul}`);
  }

  returnProgram(p: Program) {
    this.require("programs.approve");
    this.put(this.programTable(p), { ...p, status: "draf" });
    this.audit("update", this.programTable(p), p.id, `Mengembalikan ${p.judul} untuk revisi`);
  }

  deleteProgram(p: Program) {
    this.require("programs.manage");
    this.del(this.programTable(p), p.id);
    this.audit("delete", this.programTable(p), p.id, `Menghapus ${p.judul}`);
  }

  addRecommendationToProgram(rec_id: string, program: Program, waktu: string) {
    this.require("programs.manage");
    const r = this.get("service_recommendations", rec_id);
    const c = this.get("cases", r.case_id);
    const it: ProgramItem = {
      id: uid(), bidang: r.bidang, komponen: r.komponen, kebutuhan: r.kebutuhan.join("; "), tujuan: r.tujuan,
      topik: `Penanganan ${c.kategori.toLowerCase()}`, strategi: (r.jenis_terpilih ?? r.jenis_layanan[0]) as string,
      sasaran: `Siswa kelas ${c.kelas} yang teridentifikasi`, waktu, indikator: r.indikator.join("; "), evaluasi: r.rencana_evaluasi,
    };
    this.saveProgram({ ...program, items: [...program.items, it] });
    this.note(c.id, "rekomendasi", `Rekomendasi ditambahkan ke ${program.judul}.`);
    return it;
  }

  // ---------- pelaksanaan layanan ----------
  saveService(s: Partial<CounselingService> & { id?: string }): CounselingService {
    this.require("services.manage");
    req(s.tanggal, "Tanggal pelaksanaan"); req(s.jenis_layanan, "Jenis layanan"); req(s.topik, "Topik"); req(s.sasaran, "Sasaran");
    if (s.status === "terlaksana") { req(s.ringkasan, "Ringkasan pelaksanaan"); req(s.hasil, "Hasil layanan"); }
    const prev = s.id ? this.get("counseling_services", s.id) : undefined;
    const row: CounselingService = {
      id: s.id ?? uid(), school_id: this.school.id, case_id: null, recommendation_id: null, rpl_id: null, program_id: null, program_item_id: null,
      student_ids: [], tanggal: todayStr(), waktu: "", jenis_layanan: "Konseling individual", sasaran: "", kelas: "", topik: "", tujuan: "",
      ringkasan: "", hasil: "", evaluasi_proses: "", evaluasi_hasil: "", kendala: "", tindak_lanjut: "", status: "direncanakan", dokumentasi: [],
      counselor_id: this.user.id, created_at: nowIso(), ...prev, ...s, updated_at: nowIso(),
    } as CounselingService;
    this.put("counseling_services", row);
    // Sinkron jurnal harian: hanya kegiatan yang BENAR-BENAR terlaksana masuk jurnal
    const j = this.db.daily_journals.find((x) => x.service_id === row.id);
    if (row.status === "terlaksana") {
      const konseling = row.jenis_layanan.startsWith("Konseling");
      this.put("daily_journals", {
        id: j?.id ?? uid(), school_id: this.school.id, tanggal: row.tanggal, jenis_kegiatan: row.jenis_layanan,
        sasaran: konseling ? `Konseli kelas ${row.kelas}` : row.sasaran, topik: row.topik, hasil: row.hasil, tindak_lanjut: row.tindak_lanjut,
        keterangan: "Terlaksana", service_id: row.id, case_id: row.case_id, sumber: "otomatis", counselor_id: row.counselor_id, created_at: j?.created_at ?? nowIso(),
      });
      if (row.case_id && prev?.status !== "terlaksana") {
        this.note(row.case_id, "layanan", `${row.jenis_layanan} dilaksanakan pada ${row.tanggal}. Hasil: ${row.hasil}`);
        const c = this.db.cases.find((x) => x.id === row.case_id);
        if (c && ["Baru", "Dalam asesmen"].includes(c.status) && canEditCase(this.user, c)) this.setCaseStatus(c.id, "Dalam penanganan");
      }
    } else if (j) {
      this.del("daily_journals", j.id);
    }
    if (!prev && row.case_id && row.status === "direncanakan") this.note(row.case_id, "layanan", `${row.jenis_layanan} dijadwalkan pada ${row.tanggal}.`);
    this.audit(prev ? "update" : "create", "counseling_services", row.id, `${prev ? "Mengubah" : "Mencatat"} layanan ${row.jenis_layanan} (${row.status})`);
    return row;
  }

  deleteService(id: string) {
    this.require("services.manage");
    for (const j of this.db.daily_journals.filter((j) => j.service_id === id)) this.del("daily_journals", j.id);
    this.del("counseling_services", id);
    this.audit("delete", "counseling_services", id, "Menghapus catatan layanan");
  }

  // ---------- jurnal ----------
  saveJournal(j: Partial<DailyJournal> & { id?: string }) {
    this.require("journal.view");
    req(j.tanggal, "Tanggal"); req(j.jenis_kegiatan, "Jenis kegiatan");
    const prev = j.id ? this.get("daily_journals", j.id) : undefined;
    if (prev?.sumber === "otomatis") throw new ValidationError("Entri otomatis diubah melalui modul Pelaksanaan Layanan.");
    const row = { id: uid(), school_id: this.school.id, sasaran: "", topik: "", hasil: "", tindak_lanjut: "", keterangan: "", service_id: null, case_id: null, sumber: "manual", counselor_id: this.user.id, created_at: nowIso(), ...prev, ...j } as DailyJournal;
    this.put("daily_journals", row);
    this.audit(prev ? "update" : "create", "daily_journals", row.id, "Menyimpan jurnal harian manual");
  }

  deleteJournal(id: string) {
    this.require("journal.view");
    const j = this.get("daily_journals", id);
    if (j.sumber === "otomatis") throw new ValidationError("Entri otomatis dihapus melalui modul Pelaksanaan Layanan.");
    this.del("daily_journals", id);
    this.audit("delete", "daily_journals", id, "Menghapus jurnal manual");
  }

  // ---------- monitoring & evaluasi ----------
  saveEvaluation(e: Partial<Evaluation> & { id?: string }) {
    this.require("monev.manage");
    req(e.student_id, "Siswa"); req(e.tanggal, "Tanggal"); req(e.catatan_perkembangan, "Catatan perkembangan");
    for (const i of e.indikator ?? []) if (i.nilai < 1 || i.nilai > 5) throw new ValidationError("Nilai indikator harus 1–5.");
    const prev = e.id ? this.get("evaluations", e.id) : undefined;
    const row = { id: uid(), case_id: null, service_id: null, hasil_evaluasi: "", ketercapaian: "belum", umpan_balik_siswa: "", indikator: [], created_by: this.user.id, created_at: nowIso(), ...prev, ...e } as Evaluation;
    this.put("evaluations", row);
    if (row.case_id && !prev) this.note(row.case_id, "evaluasi", `Evaluasi: ketercapaian ${row.ketercapaian}. ${row.catatan_perkembangan}`);
    this.audit(prev ? "update" : "create", "evaluations", row.id, "Menyimpan evaluasi perkembangan");
  }

  deleteEvaluation(id: string) {
    this.require("monev.manage");
    this.del("evaluations", id);
    this.audit("delete", "evaluations", id, "Menghapus evaluasi");
  }

  scheduleFollowUp(f: Partial<FollowUp>, audit = true): FollowUp {
    this.require("cases.manage");
    req(f.tanggal, "Tanggal tindak lanjut"); req(f.jenis, "Jenis tindak lanjut");
    const prev = f.id ? this.get("follow_ups", f.id) : undefined;
    const row = { id: uid(), case_id: null, student_id: null, service_id: null, waktu: "", deskripsi: "", status: "terjadwal", penanggung_jawab: this.user.nama, hasil: "", terlihat_wali_kelas: false, created_by: this.user.id, created_at: nowIso(), ...prev, ...f } as FollowUp;
    this.put("follow_ups", row);
    if (row.case_id && !prev) this.note(row.case_id, "tindak_lanjut", `Tindak lanjut dijadwalkan ${row.tanggal}: ${row.jenis}.`);
    if (audit) this.audit(prev ? "update" : "create", "follow_ups", row.id, `Tindak lanjut ${row.jenis} (${row.status})`);
    return row;
  }

  deleteFollowUp(id: string) {
    this.require("cases.manage");
    this.del("follow_ups", id);
    this.audit("delete", "follow_ups", id, "Menghapus tindak lanjut");
  }

  // ---------- laporan ----------
  generateReport(params: Omit<ReportParams, "user_id">): Report {
    this.require("reports.manage");
    const r = generateReport(this.db, this.school, { ...params, user_id: this.user.id });
    this.put("reports", r);
    this.audit("create", "reports", r.id, `Membuat ${r.judul}`);
    return r;
  }

  saveReport(r: Report) {
    this.require("reports.manage");
    this.put("reports", { ...r, updated_at: nowIso() });
    this.audit("update", "reports", r.id, `Menyimpan ${r.judul}`);
  }

  deleteReport(id: string) {
    this.require("reports.manage");
    this.del("reports", id);
    this.audit("delete", "reports", id, "Menghapus laporan");
  }

  // ---------- kalender ----------
  saveEvent(e: Partial<CalendarEvent>) {
    this.require("calendar.manage");
    req(e.judul, "Judul kegiatan"); req(e.tanggal, "Tanggal");
    const prev = e.id ? this.get("calendar_events", e.id) : undefined;
    const row = { id: uid(), school_id: this.school.id, jenis: "lainnya", waktu_mulai: "", waktu_selesai: "", lokasi: "", deskripsi: "", ref_type: null, ref_id: null, pengingat_menit: 60, created_by: this.user.id, created_at: nowIso(), ...prev, ...e } as CalendarEvent;
    this.put("calendar_events", row);
    this.audit(prev ? "update" : "create", "calendar_events", row.id, `Agenda ${row.judul}`);
    return row;
  }

  deleteEvent(id: string) {
    this.require("calendar.manage");
    this.del("calendar_events", id);
    this.audit("delete", "calendar_events", id, "Menghapus agenda");
  }

  scheduleProgramItem(p: Program, it: ProgramItem, tanggal: string) {
    return this.saveEvent({
      judul: `${it.strategi}: ${it.topik}`, jenis: it.strategi.toLowerCase().includes("klasikal") ? "klasikal" : it.strategi.toLowerCase().includes("kelompok") ? "kelompok" : "program",
      tanggal, lokasi: it.sasaran, deskripsi: `Kegiatan ${p.judul}`, ref_type: "program", ref_id: p.id,
    });
  }

  // ---------- asesmen kebutuhan ----------
  saveNeedsAssessment(n: Partial<NeedsAssessment>) {
    this.require("cases.manage");
    req(n.judul, "Judul"); req(n.kelas, "Kelas"); req(n.tanggal, "Tanggal");
    const prev = n.id ? this.get("needs_assessments", n.id) : undefined;
    const row = { id: uid(), school_id: this.school.id, instrumen: "AKPD", tahun_ajaran: this.school.tahun_ajaran_aktif, semester: this.school.semester_aktif, jumlah_responden: 0, hasil: [], catatan: "", created_by: this.user.id, created_at: nowIso(), ...prev, ...n } as NeedsAssessment;
    this.put("needs_assessments", row);
    this.audit(prev ? "update" : "create", "needs_assessments", row.id, `Asesmen kebutuhan ${row.judul}`);
  }

  deleteNeedsAssessment(id: string) {
    this.require("cases.manage");
    this.del("needs_assessments", id);
    this.audit("delete", "needs_assessments", id, "Menghapus asesmen kebutuhan");
  }

  // ---------- rujukan wali kelas ----------
  createReferral(r: Pick<Referral, "student_id" | "alasan" | "bidang">) {
    this.require("referrals.create");
    req(r.student_id, "Siswa"); req(r.alasan, "Alasan rujukan");
    const st = this.get("students", r.student_id);
    if (this.user.role === "wali_kelas" && st.kelas !== this.user.kelas_binaan) throw new AccessError("Wali kelas hanya dapat merujuk siswa di kelas binaannya.");
    const row: Referral = { id: uid(), ...r, dari_user_id: this.user.id, tanggal: todayStr(), status: "menunggu", case_id: null, tanggapan: "", created_at: nowIso() };
    this.put("referrals", row);
    this.audit("create", "referrals", row.id, `Rujukan siswa kelas ${st.kelas} ke guru BK`);
    return row;
  }

  respondReferral(id: string, terima: boolean, tanggapan: string) {
    this.require("referrals.manage");
    const r = this.get("referrals", id);
    let case_id: string | null = null;
    if (terima) {
      const dari = this.db.profiles.find((p) => p.id === r.dari_user_id);
      const c = this.saveCase({ student_id: r.student_id, tanggal_kejadian: r.tanggal, sumber_informasi: "Wali kelas", bidang: r.bidang, kategori: "Permasalahan lainnya", deskripsi: `Rujukan dari ${dari?.nama ?? "wali kelas"}: ${r.alasan}`, urgensi: "sedang", referral_id: r.id });
      case_id = c.id;
    }
    this.put("referrals", { ...r, status: terima ? "diterima" : "ditolak", tanggapan, case_id });
    this.audit("update", "referrals", id, `Rujukan ${terima ? "diterima" : "ditolak"}`);
    return case_id;
  }

  // ---------- arsip ----------
  addDocument(d: Omit<ArchiveDocument, "id" | "school_id" | "created_by" | "created_at">) {
    if (!can(this.user, "cases.manage") && !can(this.user, "reports.manage")) throw new AccessError("Tidak berwenang mengunggah dokumen.");
    const row: ArchiveDocument = { ...d, id: uid(), school_id: this.school.id, created_by: this.user.id, created_at: nowIso() };
    this.put("documents", row);
    this.audit("create", "documents", row.id, `Mengunggah dokumen ${row.nama}`);
    return row;
  }

  deleteDocument(id: string) {
    this.require("archive.view_confidential");
    const d = this.get("documents", id);
    this.del("documents", id);
    if (d.ref_type === "case" && d.ref_id) {
      const c = this.db.cases.find((x) => x.id === d.ref_id);
      if (c) this.put("cases", { ...c, lampiran: c.lampiran.filter((l) => l.path !== d.storage_path) });
    }
    this.audit("delete", "documents", id, `Menghapus dokumen ${d.nama}`);
  }

  // ---------- pengaturan & akun ----------
  saveSchool(s: School) {
    this.require("settings.school");
    if (s.pengaturan.session_timeout_menit < 5 || s.pengaturan.session_timeout_menit > 240) throw new ValidationError("Session timeout harus 5–240 menit.");
    this.put("schools", s);
    this.audit("update", "schools", s.id, "Mengubah pengaturan sekolah");
  }

  saveProfile(p: Partial<Profile>) {
    this.require("users.manage");
    req(p.nama, "Nama"); req(p.email, "Email"); req(p.role, "Peran");
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(p.email!)) throw new ValidationError("Format email tidak valid.");
    if (p.role === "wali_kelas" && !p.kelas_binaan) throw new ValidationError("Wali kelas wajib memiliki kelas binaan.");
    const prev = p.id ? this.get("profiles", p.id) : undefined;
    if (this.db.profiles.some((x) => x.email === p.email && x.id !== p.id)) throw new ValidationError("Email sudah digunakan.");
    if (prev?.id === this.user.id && p.role !== "admin") throw new ValidationError("Anda tidak dapat menurunkan peran akun sendiri.");
    const row = { id: uid(), school_id: this.school.id, nip: "", kelas_binaan: null, aktif: true, created_at: nowIso(), ...prev, ...p } as Profile;
    this.put("profiles", row);
    this.audit(prev ? "update" : "create", "profiles", row.id, `${prev ? "Mengubah" : "Membuat"} akun ${row.email} (${row.role})`);
    return row;
  }

  /**
   * Impor akun guru (kepala sekolah, guru BK, wali kelas, admin) dan profil
   * sekolah. Akun dicocokkan lewat email atau nama + peran; yang cocok
   * diperbarui. `buatBaru=false` dipakai mode Supabase, di mana akun baru
   * dibuat lewat undangan email di server (lihat app/api/admin/users).
   */
  importGuru(rows: GuruRow[], sekolah: Partial<School>, opts: { buatBaru: boolean; domainEmail?: string }) {
    const res = { dibuat: [] as Profile[], diperbarui: 0, dilewati: [] as string[], perluDibuat: [] as GuruRow[], errors: [] as string[], sekolah: false };
    const logs = this.db.audit_logs;
    if (rows.length) this.require("users.manage");
    const used = new Set(this.db.profiles.map((p) => p.email.toLowerCase()));
    for (const r of rows) {
      try {
        if (!r.role) { res.dilewati.push(`${r.nama} (${r.peran || "tanpa peran"})`); continue; }
        if (r.role === "wali_kelas" && !r.kelas_binaan) throw new ValidationError("wali kelas wajib memiliki kelas binaan.");
        const prev = (r.email && this.db.profiles.find((p) => p.email.toLowerCase() === r.email))
          || this.db.profiles.find((p) => p.role === r.role && normNama(p.nama) === normNama(r.nama));
        const data = { nama: r.nama, role: r.role, nip: r.nip, kelas_binaan: r.role === "wali_kelas" ? r.kelas_binaan : null };
        if (prev) {
          this.saveProfile({ ...prev, ...data, aktif: true });
          res.diperbarui++;
        } else if (!opts.buatBaru) {
          const email = r.email || (opts.domainEmail ? emailSementara(r.nama, used, opts.domainEmail) : "");
          if (!email) throw new ValidationError("email wajib diisi untuk membuat akun baru.");
          used.add(email);
          res.perluDibuat.push({ ...r, email });
        } else {
          const email = r.email || emailSementara(r.nama, used, opts.domainEmail);
          res.dibuat.push(this.saveProfile({ ...data, email }));
        }
        if (r.role === "kepala_sekolah") sekolah = { kepala_sekolah: r.nama, ...(r.nip ? { nip_kepala: r.nip } : {}), ...sekolah };
        if (r.role === "wali_kelas") {
          for (const st of this.db.students.filter((x) => x.kelas === r.kelas_binaan && x.wali_kelas !== r.nama)) this.put("students", { ...st, wali_kelas: r.nama });
        }
      } catch (e) {
        res.errors.push(`Baris ${r.baris} (${r.nama}): ${(e as Error).message}`);
      }
    }
    this.set("audit_logs", logs);
    const ubah = Object.fromEntries(Object.entries(sekolah).filter(([, v]) => v !== undefined && v !== ""));
    if (Object.keys(ubah).length) {
      this.saveSchool({ ...this.school, ...ubah });
      res.sekolah = true;
    }
    this.audit("import", "profiles", null, `Impor data guru: ${res.dibuat.length} akun baru, ${res.diperbarui} diperbarui${res.sekolah ? ", profil sekolah diperbarui" : ""}`);
    return res;
  }

  deleteProfile(id: string) {
    this.require("users.manage");
    if (id === this.user.id) throw new ValidationError("Tidak dapat menghapus akun sendiri.");
    const p = this.get("profiles", id);
    this.put("profiles", { ...p, aktif: false });
    this.audit("update", "profiles", id, `Menonaktifkan akun ${p.email}`);
  }

  /** Menghapus kasus selesai/dirujuk yang melewati masa retensi. Mengembalikan jumlah kasus yang dihapus. */
  purgeRetention(): number {
    this.require("backup.manage");
    const tahun = this.school.pengaturan.retensi_tahun;
    const batas = new Date();
    batas.setFullYear(batas.getFullYear() - tahun);
    const b = batas.toISOString().slice(0, 10);
    const target = this.db.cases.filter((c) => ["Selesai", "Dirujuk"].includes(c.status) && c.updated_at.slice(0, 10) < b);
    for (const c of target) this.deleteCaseInternal(c.id);
    this.audit("delete", "cases", null, `Penghapusan retensi: ${target.length} kasus lebih lama dari ${tahun} tahun`);
    return target.length;
  }

  restore(data: DB) {
    this.require("backup.manage");
    for (const t of Object.keys(this.db) as TableName[]) if (!Array.isArray((data as unknown as Record<string, unknown>)[t])) throw new ValidationError(`Berkas cadangan tidak valid: tabel ${t} tidak ditemukan.`);
    this.db = data;
    this.audit("restore", "-", null, "Memulihkan data dari berkas cadangan");
  }
}
