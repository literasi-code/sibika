import { beforeEach, describe, expect, it } from "vitest";
import { buildSeed } from "../lib/data/seed";
import { AccessError, Repo, ValidationError } from "../lib/data/repo";
import type { DB, Profile, Role } from "../lib/data/types";
import { can, maskStudent, visibleCases, visibleFollowUps, visibleStudents } from "../lib/auth/permissions";
import { detectSafety } from "../lib/engine/analysis";
import { RPL_LAMPIRAN_LABELS, RPL_SECTION_LABELS } from "../lib/engine/rpl";
import { REPORT_TYPES } from "../lib/engine/report";
import { anonymizeText, scrub } from "../lib/ai/anonymize";

let db: DB;
const byEmail = (e: string) => db.profiles.find((p) => p.email === e)!;
const repoAs = (u: Profile) => {
  const r = new Repo(db, u, { commit: (d) => { db = d; } });
  return r;
};
const commit = <T>(r: Repo, fn: () => T) => { const out = fn(); r.done(); return out; };

beforeEach(() => { db = buildSeed(); });

describe("data fiktif", () => {
  it("memiliki minimal 30 siswa dan 20 kasus", () => {
    expect(db.students.length).toBeGreaterThanOrEqual(30);
    expect(db.cases.length).toBeGreaterThanOrEqual(20);
    expect(db.schools[0]!.nama).toContain("Fiktif");
  });
  it("NISN fiktif berformat 10 digit", () => {
    for (const s of db.students) expect(s.nisn).toMatch(/^\d{10}$/);
  });
});

describe("pencatatan kasus", () => {
  it("mencatat kasus baru dengan nomor, timeline, jurnal otomatis, dan audit", () => {
    const bk = byEmail("guru.bk@sibika.test");
    const r = repoAs(bk);
    const st = db.students[0]!;
    const c = commit(r, () => r.saveCase({ student_id: st.id, tanggal_kejadian: "2026-11-20", bidang: "Belajar", kategori: "Motivasi belajar", deskripsi: "Nilai menurun dua bulan terakhir.", urgensi: "sedang", jadwal_tindak_lanjut: "2026-11-27" }));
    expect(c.nomor_kasus).toMatch(/^KSS-\d{4}-\d{4}$/);
    expect(c.kelas).toBe(st.kelas);
    expect(c.counselor_id).toBe(bk.id);
    expect(db.case_notes.some((n) => n.case_id === c.id)).toBe(true);
    expect(db.daily_journals.some((j) => j.case_id === c.id && j.sumber === "otomatis")).toBe(true);
    expect(db.follow_ups.some((f) => f.case_id === c.id && f.tanggal === "2026-11-27")).toBe(true);
    expect(db.audit_logs.some((a) => a.record_id === c.id && a.aksi === "create")).toBe(true);
  });
  it("menolak kasus tanpa deskripsi", () => {
    const r = repoAs(byEmail("guru.bk@sibika.test"));
    expect(() => r.saveCase({ student_id: db.students[0]!.id, tanggal_kejadian: "2026-11-20", bidang: "Belajar", kategori: "Keterlambatan" })).toThrow(ValidationError);
  });
  it("mencatat perubahan status di timeline", () => {
    const bk = byEmail("guru.bk@sibika.test");
    const r = repoAs(bk);
    const c = visibleCases(bk, db.cases).find((x) => x.status === "Baru")!;
    commit(r, () => r.setCaseStatus(c.id, "Monitoring"));
    expect(db.case_notes.some((n) => n.case_id === c.id && n.status_baru === "Monitoring")).toBe(true);
  });
});

describe("analisis dan rekomendasi layanan", () => {
  it("mendeteksi indikasi keselamatan dari kata kunci", () => {
    const s = detectSafety({ deskripsi: "Siswa mengatakan ingin mati", hasil_observasi: "", hasil_wawancara: "", faktor_pendukung: "", urgensi: "sedang", indikasi_keselamatan: false });
    expect(s.terindikasi).toBe(true);
    expect(detectSafety({ deskripsi: "Sering terlambat", hasil_observasi: "", hasil_wawancara: "", faktor_pendukung: "", urgensi: "rendah", indikasi_keselamatan: false }).terindikasi).toBe(false);
  });
  it("rekomendasi berupa draf, tidak mengarang wawancara, dan memberi peringatan keselamatan", () => {
    const bk = byEmail("guru.bk@sibika.test");
    const r = repoAs(bk);
    const st = db.students[1]!;
    const c = commit(r, () => r.saveCase({ student_id: st.id, tanggal_kejadian: "2026-11-21", bidang: "Pribadi", kategori: "Manajemen emosi", deskripsi: "Siswa menyampaikan ingin menyakiti diri saat marah.", urgensi: "tinggi" }));
    expect(c.indikasi_keselamatan).toBe(true);
    const rec = commit(r, () => r.analyzeCase(c.id));
    expect(rec.status).toBe("draf");
    expect(rec.peringatan_keselamatan).toBe(true);
    expect(rec.jenis_layanan.length).toBeGreaterThan(0);
    expect(rec.indikator.length).toBeGreaterThan(0);
    // Tidak ada hasil wawancara yang dicatat → engine menulis "(belum dicatat)", bukan karangan
    expect(rec.ringkasan).toContain("(belum dicatat)");
    expect(db.cases.find((x) => x.id === c.id)!.status).toBe("Dalam asesmen");
  });
  it("persetujuan memerlukan jenis layanan; penolakan memerlukan alasan", () => {
    const bk = byEmail("guru.bk@sibika.test");
    const r = repoAs(bk);
    const c = visibleCases(bk, db.cases).find((x) => !x.rahasia && x.counselor_id === bk.id)!;
    const rec = commit(r, () => r.analyzeCase(c.id));
    expect(() => r.reviewRecommendation(rec.id, "disetujui", null, "")).toThrow(ValidationError);
    expect(() => r.reviewRecommendation(rec.id, "ditolak", null, "  ")).toThrow(ValidationError);
    commit(r, () => r.reviewRecommendation(rec.id, "disetujui", rec.jenis_layanan[0]!, "Sesuai"));
    const saved = db.service_recommendations.find((x) => x.id === rec.id)!;
    expect(saved.status).toBe("disetujui");
    expect(saved.reviewed_by).toBe(bk.id);
  });
});

describe("generator RPL", () => {
  it("hanya dari rekomendasi yang disetujui, lengkap 21 bagian + 7 lampiran, tanpa nama lengkap siswa", () => {
    const bk = byEmail("guru.bk@sibika.test");
    const r = repoAs(bk);
    const c = visibleCases(bk, db.cases).find((x) => !x.rahasia && x.counselor_id === bk.id)!;
    const st = db.students.find((s) => s.id === c.student_id)!;
    const rec = commit(r, () => r.analyzeCase(c.id));
    expect(() => r.createRPLFromRecommendation(rec.id)).toThrow(ValidationError);
    commit(r, () => r.reviewRecommendation(rec.id, "disetujui", "Konseling individual", ""));
    const rpl = commit(r, () => r.createRPLFromRecommendation(rec.id));
    expect(rpl.jenis).toBe("konseling_individual");
    expect(RPL_SECTION_LABELS).toHaveLength(21);
    expect(RPL_LAMPIRAN_LABELS).toHaveLength(7);
    for (const { key } of RPL_SECTION_LABELS) expect(rpl.sections[key].trim().length).toBeGreaterThan(0);
    for (const { key } of RPL_LAMPIRAN_LABELS) expect(rpl.lampiran[key].trim().length).toBeGreaterThan(0);
    expect(JSON.stringify(rpl)).not.toContain(st.nama);
  });
});

describe("layanan, jurnal, dan program", () => {
  it("hanya layanan terlaksana yang masuk jurnal harian", () => {
    const r = repoAs(byEmail("guru.bk@sibika.test"));
    const plan = commit(r, () => r.saveService({ tanggal: "2026-12-01", jenis_layanan: "Bimbingan klasikal", topik: "Manajemen waktu", sasaran: "Kelas X-1", status: "direncanakan" }));
    expect(db.daily_journals.some((j) => j.service_id === plan.id)).toBe(false);
    expect(() => r.saveService({ ...plan, status: "terlaksana" })).toThrow(ValidationError);
    commit(r, () => r.saveService({ ...plan, status: "terlaksana", ringkasan: "Berjalan", hasil: "Siswa menyusun jadwal belajar" }));
    expect(db.daily_journals.some((j) => j.service_id === plan.id)).toBe(true);
  });
  it("program perlu diajukan sebelum disahkan kepala sekolah; guru BK tidak dapat mengesahkan", () => {
    const bk = byEmail("guru.bk@sibika.test");
    const ks = byEmail("kepsek@sibika.test");
    const r = repoAs(bk);
    const p = commit(r, () => r.generateProgram({ jenis: "semester", tahun_ajaran: db.schools[0]!.tahun_ajaran_aktif, semester: "Genap" }));
    expect(p.status).toBe("draf");
    expect(p.items.length).toBeGreaterThan(0);
    expect(() => r.approveProgram(p)).toThrow(AccessError);
    const k = repoAs(ks);
    expect(() => k.approveProgram(p)).toThrow(ValidationError);
    commit(r, () => r.submitProgram(p));
    const submitted = db.semester_programs.find((x) => x.id === p.id)!;
    expect(submitted.status).toBe("diajukan");
    const k2 = repoAs(ks);
    commit(k2, () => k2.approveProgram(submitted));
    expect(db.semester_programs.find((x) => x.id === p.id)!.status).toBe("disahkan");
  });
});

describe("laporan", () => {
  it("menyediakan 13 jenis laporan", () => expect(REPORT_TYPES).toHaveLength(13));
  it("laporan agregat tidak memuat nama siswa maupun isi konseling", () => {
    const r = repoAs(byEmail("guru.bk@sibika.test"));
    const rep = commit(r, () => r.generateReport({ jenis: "semester", mulai: "2026-07-01", selesai: "2026-12-31", agregat: true }));
    const text = JSON.stringify(rep);
    for (const s of db.students) expect(text).not.toContain(s.nama);
    for (const c of db.cases) if (c.deskripsi.length > 20) expect(text).not.toContain(c.deskripsi);
  });
  it("laporan individual tidak dapat dibuat sebagai agregat", () => {
    const r = repoAs(byEmail("guru.bk@sibika.test"));
    expect(() => r.generateReport({ jenis: "kasus_individual", mulai: "2026-07-01", selesai: "2026-12-31", agregat: true })).toThrow();
  });
  it("kepala sekolah tidak dapat membuat laporan", () => {
    const r = repoAs(byEmail("kepsek@sibika.test"));
    expect(() => r.generateReport({ jenis: "semester", mulai: "2026-07-01", selesai: "2026-12-31", agregat: true })).toThrow(AccessError);
  });
});

describe("hak akses (RBAC)", () => {
  const roles: Role[] = ["admin", "guru_bk", "kepala_sekolah", "wali_kelas"];
  it("hanya guru BK yang dapat membuka kasus", () => {
    for (const role of roles) {
      const u = db.profiles.find((p) => p.role === role)!;
      expect(visibleCases(u, db.cases).length > 0).toBe(role === "guru_bk");
    }
  });
  it("kasus rahasia hanya terlihat oleh konselor penanggung jawab", () => {
    const secret = db.cases.find((c) => c.rahasia)!;
    const other = db.profiles.find((p) => p.role === "guru_bk" && p.id !== secret.counselor_id)!;
    const owner = db.profiles.find((p) => p.id === secret.counselor_id)!;
    expect(visibleCases(other, db.cases).some((c) => c.id === secret.id)).toBe(false);
    expect(visibleCases(owner, db.cases).some((c) => c.id === secret.id)).toBe(true);
    const r = repoAs(other);
    expect(() => r.setCaseStatus(secret.id, "Selesai")).toThrow(AccessError);
  });
  it("wali kelas hanya melihat siswa kelas binaan, data tersamar, dan tindak lanjut yang dibagikan", () => {
    const w = byEmail("walikelas.x1@sibika.test");
    const vs = visibleStudents(w, db.students);
    expect(vs.length).toBeGreaterThan(0);
    expect(vs.every((s) => s.kelas === w.kelas_binaan)).toBe(true);
    const m = maskStudent(w, vs[0]!);
    expect(m.catatan_pendukung).toBe("");
    expect(m.nisn.startsWith("•")).toBe(true);
    expect(visibleFollowUps(w, db).every((f) => f.terlihat_wali_kelas)).toBe(true);
    const r = repoAs(w);
    expect(() => r.saveCase({ student_id: vs[0]!.id, tanggal_kejadian: "2026-11-20", bidang: "Belajar", kategori: "Keterlambatan", deskripsi: "x" })).toThrow(AccessError);
  });
  it("wali kelas dapat merujuk siswa; guru BK menerima rujukan menjadi kasus", () => {
    const w = byEmail("walikelas.x1@sibika.test");
    const st = visibleStudents(w, db.students)[0]!;
    const rw = repoAs(w);
    const ref = commit(rw, () => rw.createReferral({ student_id: st.id, alasan: "Sering melamun di kelas", bidang: "Belajar" }));
    const rb = repoAs(byEmail("guru.bk@sibika.test"));
    commit(rb, () => rb.respondReferral(ref!.id, true, "Diterima untuk asesmen"));
    const after = db.referrals.find((x) => x.id === ref!.id)!;
    expect(after.status).toBe("diterima");
    expect(db.cases.some((c) => c.id === after.case_id)).toBe(true);
  });
  it("admin mengelola akun tetapi tidak dapat mengakses kasus atau AI", () => {
    const a = byEmail("admin@sibika.test");
    expect(can(a, "users.manage")).toBe(true);
    expect(can(a, "cases.view")).toBe(false);
    expect(can(a, "ai.use")).toBe(false);
  });
  it("admin menyimpan data siswa tanpa menimpa data sensitif", () => {
    const a = byEmail("admin@sibika.test");
    const st = db.students.find((s) => s.catatan_pendukung) ?? db.students[0]!;
    const masked = maskStudent(a, st);
    const r = repoAs(a);
    commit(r, () => r.saveStudent({ ...masked, minat: "Musik" }));
    const after = db.students.find((s) => s.id === st.id)!;
    expect(after.minat).toBe("Musik");
    expect(after.nisn).toBe(st.nisn);
    expect(after.catatan_pendukung).toBe(st.catatan_pendukung);
    expect(after.tanggal_lahir).toBe(st.tanggal_lahir);
  });
  it("kepala sekolah dapat mengesahkan program tetapi tidak mengelola kasus", () => {
    const k = byEmail("kepsek@sibika.test");
    expect(can(k, "programs.approve")).toBe(true);
    expect(can(k, "cases.manage")).toBe(false);
    expect(can(k, "reports.view_individual")).toBe(false);
  });
});

describe("anonimisasi untuk AI", () => {
  it("menghapus nama, email, dan nomor telepon", () => {
    const t = scrub(anonymizeText("Rina Ayu bertemu Budi. Email rina@contoh.id, HP 081234567890", ["Rina Ayu"]));
    expect(t).not.toContain("Rina");
    expect(t).not.toContain("rina@contoh.id");
    expect(t).not.toContain("081234567890");
  });
});
