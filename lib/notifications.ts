import type { DB, Profile } from "./data/types";
import { can, visibleCases, visibleFollowUps } from "./auth/permissions";
import { addDays, fmtTanggal, todayStr } from "./utils";

export interface Notif { id: string; level: "danger" | "warning" | "info"; title: string; body: string; href: string }

/** Notifikasi aktivitas yang diturunkan langsung dari data (bukan data tiruan). */
export function buildNotifications(db: DB, user: Profile): Notif[] {
  const out: Notif[] = [];
  const today = todayStr();
  const soon = addDays(today, 3);
  const cases = visibleCases(user, db.cases);
  for (const c of cases.filter((c) => c.indikasi_keselamatan && !["Selesai"].includes(c.status))) {
    out.push({ id: `safety-${c.id}`, level: "danger", title: `Indikasi keselamatan: ${c.nomor_kasus}`, body: "Segera tinjau sesuai prosedur perlindungan anak.", href: `/kasus/${c.id}` });
  }
  for (const f of visibleFollowUps(user, db).filter((f) => f.status === "terjadwal" && f.tanggal <= soon)) {
    out.push({ id: `fu-${f.id}-${f.tanggal}`, level: f.tanggal < today ? "warning" : "info", title: f.tanggal < today ? "Tindak lanjut terlewat" : "Tindak lanjut terdekat", body: `${f.jenis} — ${fmtTanggal(f.tanggal)}`, href: f.case_id && can(user, "cases.view") ? `/kasus/${f.case_id}` : "/kalender" });
  }
  if (can(user, "recommendations.manage")) {
    const ids = new Set(cases.map((c) => c.id));
    const n = db.service_recommendations.filter((r) => r.status === "draf" && ids.has(r.case_id)).length;
    if (n) out.push({ id: `rec-draf-${n}`, level: "info", title: `${n} rekomendasi menunggu tinjauan`, body: "Tinjau, ubah, setujui, atau tolak draf rekomendasi.", href: "/rekomendasi" });
  }
  if (can(user, "referrals.manage")) {
    for (const r of db.referrals.filter((r) => r.status === "menunggu")) out.push({ id: `ref-${r.id}`, level: "warning", title: "Rujukan baru dari wali kelas", body: fmtTanggal(r.tanggal), href: "/rujukan" });
  }
  if (can(user, "programs.approve")) {
    for (const p of [...db.annual_programs, ...db.semester_programs].filter((p) => p.status === "diajukan")) out.push({ id: `prog-${p.id}`, level: "info", title: "Program menunggu pengesahan", body: p.judul, href: p.semester ? "/program-semester" : "/program-tahunan" });
  }
  if (can(user, "services.manage")) {
    for (const s of db.counseling_services.filter((s) => s.status === "direncanakan" && s.tanggal >= today && s.tanggal <= soon)) out.push({ id: `svc-${s.id}`, level: "info", title: `Layanan terjadwal: ${s.jenis_layanan}`, body: `${fmtTanggal(s.tanggal)} — ${s.topik}`, href: "/layanan" });
  }
  return out;
}
