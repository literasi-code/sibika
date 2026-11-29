import type { DB, JenisAgenda, Profile } from "./data/types";
import { can, visibleFollowUps } from "./auth/permissions";

export interface AgendaItem {
  id: string;
  tanggal: string;
  waktu: string;
  judul: string;
  jenis: JenisAgenda;
  sumber: "agenda" | "layanan" | "tindak_lanjut";
  href: string;
  status?: string;
  editable: boolean;
}

/** Menggabungkan agenda manual, layanan terjadwal/terlaksana, dan tindak lanjut kasus menjadi satu kalender. */
export function buildAgenda(db: DB, user: Profile): AgendaItem[] {
  const out: AgendaItem[] = [];
  const detail = can(user, "cases.view");
  for (const e of db.calendar_events) {
    out.push({ id: `e-${e.id}`, tanggal: e.tanggal, waktu: e.waktu_mulai, judul: !detail && e.ref_type === "case" ? "Kegiatan BK (rahasia)" : e.judul, jenis: e.jenis, sumber: "agenda", href: "/kalender", editable: can(user, "calendar.manage") });
  }
  for (const s of db.counseling_services.filter((s) => s.status !== "batal")) {
    if (s.id && db.calendar_events.some((e) => e.ref_type === "service" && e.ref_id === s.id)) continue;
    const konseling = s.jenis_layanan.startsWith("Konseling") || !!s.case_id;
    const jenis: JenisAgenda = s.jenis_layanan === "Bimbingan klasikal" ? "klasikal" : s.jenis_layanan === "Bimbingan kelompok" ? "kelompok" : "konseling";
    out.push({ id: `s-${s.id}`, tanggal: s.tanggal, waktu: s.waktu, judul: konseling && !detail ? `${s.jenis_layanan} (rahasia)` : `${s.jenis_layanan}: ${s.topik}`, jenis, sumber: "layanan", href: can(user, "services.manage") ? "/layanan" : "/kalender", status: s.status, editable: false });
  }
  for (const f of visibleFollowUps(user, db)) {
    out.push({ id: `f-${f.id}`, tanggal: f.tanggal, waktu: f.waktu, judul: `Tindak lanjut: ${f.jenis}`, jenis: "tindak_lanjut", sumber: "tindak_lanjut", href: f.case_id && detail ? `/kasus/${f.case_id}` : "/kalender", status: f.status, editable: false });
  }
  return out.sort((a, b) => (a.tanggal + a.waktu).localeCompare(b.tanggal + b.waktu));
}

export const AGENDA_COLOR: Record<JenisAgenda, string> = {
  konseling: "bg-[var(--c1)]",
  klasikal: "bg-[var(--c3)]",
  kelompok: "bg-[var(--c2)]",
  tindak_lanjut: "bg-[var(--c4)]",
  program: "bg-[var(--c-single)]",
  lainnya: "bg-slate-400",
};
export const AGENDA_LABEL: Record<JenisAgenda, string> = {
  konseling: "Konseling", klasikal: "Bimbingan klasikal", kelompok: "Bimbingan kelompok", tindak_lanjut: "Tindak lanjut", program: "Kegiatan program BK", lainnya: "Lainnya",
};
