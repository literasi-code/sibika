import type { Case, DB, Student } from "../data/types";
import type { AITask } from "./anonymize";
import { analyzeCase, rekapKebutuhan } from "../engine/analysis";
import { KB } from "../engine/knowledge";
import { generateRPL } from "../engine/rpl";
import { kumpulkanKebutuhan } from "../engine/program";
import { fmtTanggal } from "../utils";

/** Alternatif rule-based bila API AI belum dikonfigurasi. Hanya memakai data tercatat. */
export function ruleBased(task: AITask, db: DB, c: Case | null, st: Student | null, topik: string): string {
  const school = db.schools[0]!;
  if (c) {
    const a = analyzeCase(c, st ?? undefined, db.cases);
    const warn = a.peringatan_keselamatan ? "⚠ PERINGATAN: terdapat indikasi ancaman keselamatan. Segera tinjau oleh guru BK berwenang sesuai prosedur perlindungan anak dan rujukan profesional.\n\n" : "";
    if (task === "ringkas_kasus") {
      const notes = db.case_notes.filter((n) => n.case_id === c.id).sort((x, y) => x.created_at.localeCompare(y.created_at));
      return `${warn}RINGKASAN KASUS ${c.nomor_kasus}\n${a.ringkasan}\n\nPerkembangan tercatat:\n${notes.map((n) => `• ${fmtTanggal(n.tanggal)} — ${n.isi}`).join("\n") || "(belum ada)"}\n\nStatus saat ini: ${c.status}.`;
    }
    if (task === "identifikasi_kebutuhan") return `${warn}Identifikasi kebutuhan (draf):\n${a.kebutuhan.map((k, i) => `${i + 1}. ${k}`).join("\n")}\n\nBidang: ${a.bidang} · Komponen: ${a.komponen}`;
    if (task === "alternatif_layanan") return `${warn}Alternatif jenis layanan:\n${a.jenis_layanan.map((k) => `• ${k}`).join("\n")}\n\nAlternatif strategi:\n${a.strategi.map((k) => `• ${k}`).join("\n")}\n\nUsulan durasi: ${a.durasi}\nPihak yang dapat dilibatkan: ${a.pihak_terlibat.join(", ")}`;
    if (task === "alternatif_tindak_lanjut") return `${warn}Alternatif tindak lanjut:\n• ${a.tindak_lanjut}\n• Monitoring berdasarkan indikator: ${a.indikator.join("; ")}\n• ${a.rencana_evaluasi}`;
  }
  const kat = Object.keys(KB).find((k) => topik.toLowerCase().includes(k.toLowerCase())) ?? rekapKebutuhan(db.cases)[0]?.kategori ?? "Motivasi belajar";
  const kb = KB[kat]!;
  if (task === "draf_program") {
    const needs = kumpulkanKebutuhan(db, { tahun_ajaran: school.tahun_ajaran_aktif });
    return `Kebutuhan prioritas berdasarkan data:\n${needs.slice(0, 6).map((n, i) => `${i + 1}. ${n.kategori} (${n.bidang}) — ${n.sumber}`).join("\n")}\n\nGunakan menu Program Tahunan/Semester → "Buat dengan generator" untuk menyusun tabel program lengkap dari data ini.`;
  }
  if (task === "draf_rpl" || task === "materi_layanan" || task === "instrumen_evaluasi") {
    const r = generateRPL({ jenis: "klasikal", school, user_id: "", kategori: kat, topik: topik || undefined });
    if (task === "materi_layanan") return r.lampiran.materi;
    if (task === "instrumen_evaluasi") return `${r.lampiran.instrumen_proses}\n\n${r.lampiran.instrumen_hasil}`;
    return `Topik: ${r.sections.topik}\nTujuan umum: ${r.sections.tujuan_umum}\nTujuan khusus:\n${r.sections.tujuan_khusus}\n\nMateri:\n${r.sections.materi}\n\nTahap pembukaan:\n${r.sections.pembukaan}\n\nTahap inti:\n${r.sections.inti}\n\nTahap penutup:\n${r.sections.penutup}\n\nGunakan menu Generator RPL untuk dokumen lengkap beserta lampiran.`;
  }
  if (task === "draf_laporan") {
    const rk = rekapKebutuhan(db.cases);
    const done = db.counseling_services.filter((s) => s.status === "terlaksana").length;
    return `Draf ringkasan laporan:\nTercatat ${db.cases.length} kasus dan ${done} layanan terlaksana. Permasalahan terbanyak: ${rk.slice(0, 3).map((r) => `${r.kategori} (${r.jumlah})`).join(", ")}.\nRekomendasi: perkuat layanan dasar bertema "${kb.topik[0]}".\n\nGunakan menu Laporan BK untuk laporan lengkap dengan tabel dan pengesahan.`;
  }
  return "Pilih kasus terlebih dahulu untuk tugas ini.";
}
