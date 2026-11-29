import type { Case, DB, FollowUp, Profile, Role, Student } from "../data/types";

/**
 * Kontrol akses berbasis peran (RBAC). Aturan yang sama ditegakkan di
 * basis data melalui Row Level Security (lihat supabase/migrations).
 * Di sisi aplikasi aturan ini dipakai untuk menyembunyikan menu, memfilter
 * baris, dan menolak mutasi.
 */
export type Permission =
  | "dashboard.view"
  | "dashboard.detail" // melihat daftar kasus terbaru dsb. (bukan hanya agregat)
  | "students.view"
  | "students.view_sensitive"
  | "students.manage"
  | "cases.view"
  | "cases.manage"
  | "recommendations.manage"
  | "services.manage"
  | "programs.view"
  | "programs.manage"
  | "programs.approve"
  | "rpl.view"
  | "rpl.manage"
  | "journal.view"
  | "monev.manage"
  | "reports.view_aggregate"
  | "reports.view_individual"
  | "reports.manage"
  | "calendar.view"
  | "calendar.manage"
  | "archive.view"
  | "archive.view_confidential"
  | "referrals.create"
  | "referrals.manage"
  | "followups.view_limited"
  | "settings.school"
  | "users.manage"
  | "audit.view"
  | "backup.manage"
  | "ai.use";

const MATRIX: Record<Role, Permission[]> = {
  admin: [
    "dashboard.view", "students.view", "students.manage", "programs.view", "rpl.view",
    "reports.view_aggregate", "calendar.view", "archive.view", "settings.school",
    "users.manage", "audit.view", "backup.manage",
  ],
  guru_bk: [
    "dashboard.view", "dashboard.detail", "students.view", "students.view_sensitive", "students.manage",
    "cases.view", "cases.manage", "recommendations.manage", "services.manage",
    "programs.view", "programs.manage", "rpl.view", "rpl.manage", "journal.view", "monev.manage",
    "reports.view_aggregate", "reports.view_individual", "reports.manage",
    "calendar.view", "calendar.manage", "archive.view", "archive.view_confidential",
    "referrals.manage", "settings.school", "ai.use",
  ],
  kepala_sekolah: [
    "dashboard.view", "programs.view", "programs.approve", "rpl.view", "reports.view_aggregate",
    "calendar.view", "archive.view",
  ],
  wali_kelas: ["students.view", "referrals.create", "followups.view_limited", "calendar.view"],
};

export function can(user: Pick<Profile, "role"> | null | undefined, p: Permission): boolean {
  if (!user) return false;
  return MATRIX[user.role].includes(p);
}

export function permissionsOf(role: Role): Permission[] {
  return MATRIX[role];
}

/** Siswa yang boleh dilihat pengguna. Wali kelas hanya kelas binaannya. */
export function visibleStudents(user: Profile, students: Student[]): Student[] {
  if (!can(user, "students.view")) return [];
  if (user.role === "wali_kelas") return students.filter((s) => s.kelas === user.kelas_binaan);
  return students;
}

/** Data siswa tanpa kolom sensitif untuk peran yang tidak berwenang. */
export function maskStudent(user: Profile, s: Student): Student {
  if (can(user, "students.view_sensitive")) return s;
  return { ...s, catatan_pendukung: "", tanggal_lahir: "", nisn: s.nisn ? "••••••" + s.nisn.slice(-2) : "" };
}

/** Kasus yang boleh dibuka: hanya guru BK; kasus rahasia hanya konselor penanggung jawab. */
export function visibleCases(user: Profile, cases: Case[]): Case[] {
  if (!can(user, "cases.view")) return [];
  return cases.filter((c) => !c.rahasia || c.counselor_id === user.id);
}

export function canEditCase(user: Profile, c: Case): boolean {
  return can(user, "cases.manage") && (!c.rahasia || c.counselor_id === user.id);
}

/** Tindak lanjut yang boleh dilihat wali kelas: hanya yang ditandai untuk dibagikan dan siswa kelas binaannya. */
export function visibleFollowUps(user: Profile, db: Pick<DB, "follow_ups" | "students" | "cases">): FollowUp[] {
  if (can(user, "cases.view")) {
    const allowed = new Set(visibleCases(user, db.cases).map((c) => c.id));
    return db.follow_ups.filter((f) => !f.case_id || allowed.has(f.case_id));
  }
  if (can(user, "followups.view_limited")) {
    const ids = new Set(visibleStudents(user, db.students).map((s) => s.id));
    return db.follow_ups.filter((f) => f.terlihat_wali_kelas && f.student_id && ids.has(f.student_id));
  }
  return [];
}

export type NavKey =
  | "dashboard" | "siswa" | "kasus" | "analisis" | "rekomendasi" | "layanan" | "program-tahunan"
  | "program-semester" | "rpl" | "jurnal" | "monev" | "laporan" | "kalender" | "arsip" | "rujukan" | "pengaturan";

export const NAV_PERMISSION: Record<NavKey, Permission> = {
  dashboard: "dashboard.view",
  siswa: "students.view",
  kasus: "cases.view",
  analisis: "cases.view",
  rekomendasi: "recommendations.manage",
  layanan: "services.manage",
  "program-tahunan": "programs.view",
  "program-semester": "programs.view",
  rpl: "rpl.view",
  jurnal: "journal.view",
  monev: "monev.manage",
  laporan: "reports.view_aggregate",
  kalender: "calendar.view",
  arsip: "archive.view",
  rujukan: "referrals.create",
  pengaturan: "settings.school",
};

export function canNav(user: Profile | null, key: NavKey): boolean {
  if (!user) return false;
  if (key === "rujukan") return can(user, "referrals.create") || can(user, "referrals.manage");
  if (key === "pengaturan") return can(user, "settings.school") || can(user, "users.manage");
  return can(user, NAV_PERMISSION[key]);
}
