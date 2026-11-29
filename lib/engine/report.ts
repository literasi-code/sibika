import type { DB, JenisLayanan, Program, Report, ReportSection, RPLDocument, School } from "../data/types";
import { countBy, fmtTanggal, inRange, nowIso, uid } from "../utils";
import { rekapKebutuhan } from "./analysis";
import { KB } from "./knowledge";
import type { Doc, DocBlock } from "../export/doc";
import { RPL_LAMPIRAN_LABELS, RPL_SECTION_LABELS } from "./rpl";
import { JENIS_PROGRAM, JENIS_RPL } from "../constants";

export interface ReportType {
  value: string;
  label: string;
  layanan?: JenisLayanan[];
  individual?: boolean; // memuat data individual siswa → tidak tersedia untuk laporan agregat
}

export const REPORT_TYPES: ReportType[] = [
  { value: "kasus_individual", label: "Laporan kasus individual", individual: true },
  { value: "konseling_individual", label: "Laporan pelaksanaan konseling individual", layanan: ["Konseling individual"], individual: true },
  { value: "konseling_kelompok", label: "Laporan konseling kelompok", layanan: ["Konseling kelompok"], individual: true },
  { value: "bimbingan_klasikal", label: "Laporan bimbingan klasikal", layanan: ["Bimbingan klasikal"] },
  { value: "bimbingan_kelompok", label: "Laporan bimbingan kelompok", layanan: ["Bimbingan kelompok"] },
  { value: "harian", label: "Laporan harian BK" },
  { value: "bulanan", label: "Laporan bulanan BK" },
  { value: "semester", label: "Laporan semester BK" },
  { value: "tahunan", label: "Laporan tahunan BK" },
  { value: "evaluasi_program", label: "Laporan evaluasi program" },
  { value: "tindak_lanjut", label: "Laporan tindak lanjut" },
  { value: "rekap_masalah", label: "Rekapitulasi permasalahan siswa" },
  { value: "rekap_kelas", label: "Rekapitulasi layanan berdasarkan kelas" },
];

export interface ReportParams {
  jenis: string;
  mulai: string;
  selesai: string;
  kelas?: string;
  student_id?: string;
  agregat: boolean;
  user_id: string;
}

const pct = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)}%` : "0%");

export function generateReport(db: DB, school: School, p: ReportParams): Report {
  const type = REPORT_TYPES.find((t) => t.value === p.jenis) ?? REPORT_TYPES[7]!;
  const agregat = p.agregat || false;
  if (agregat && type.individual) throw new Error("Jenis laporan ini memuat data individual dan tidak dapat dibuat sebagai laporan agregat.");
  const nama = (id: string) => db.students.find((s) => s.id === id)?.nama ?? "-";

  let cases = db.cases.filter((c) => inRange(c.tanggal_kejadian, p.mulai, p.selesai));
  let services = db.counseling_services.filter((s) => inRange(s.tanggal, p.mulai, p.selesai));
  let follow = db.follow_ups.filter((f) => inRange(f.tanggal, p.mulai, p.selesai));
  let evals = db.evaluations.filter((e) => inRange(e.tanggal, p.mulai, p.selesai));
  if (p.kelas) {
    cases = cases.filter((c) => c.kelas === p.kelas);
    services = services.filter((s) => s.kelas === p.kelas);
    const ids = new Set(db.students.filter((s) => s.kelas === p.kelas).map((s) => s.id));
    follow = follow.filter((f) => !f.student_id || ids.has(f.student_id));
    evals = evals.filter((e) => ids.has(e.student_id));
  }
  if (p.student_id) {
    cases = cases.filter((c) => c.student_id === p.student_id);
    services = services.filter((s) => s.student_ids.includes(p.student_id!));
    follow = follow.filter((f) => f.student_id === p.student_id);
    evals = evals.filter((e) => e.student_id === p.student_id);
  }
  if (type.layanan) services = services.filter((s) => type.layanan!.includes(s.jenis_layanan));
  const done = services.filter((s) => s.status === "terlaksana");
  const planned = services.filter((s) => s.status === "direncanakan");

  const sections: ReportSection[] = [];
  const periode = p.mulai === p.selesai ? fmtTanggal(p.mulai) : `${fmtTanggal(p.mulai)} s.d. ${fmtTanggal(p.selesai)}`;
  sections.push({ judul: "Identitas Sekolah", isi: `${school.nama}\nNPSN: ${school.npsn}\nAlamat: ${school.alamat}, ${school.kota}, ${school.provinsi}\nKepala Sekolah: ${school.kepala_sekolah}` });
  sections.push({ judul: "Periode Laporan", isi: `${periode}${p.kelas ? `\nKelas: ${p.kelas}` : ""}${p.student_id && !agregat ? `\nSiswa: ${nama(p.student_id)}` : ""}\nTahun ajaran ${school.tahun_ajaran_aktif}, semester ${school.semester_aktif}.` });
  sections.push({
    judul: "Pendahuluan",
    isi: `Laporan ini disusun secara otomatis oleh SIBIKA berdasarkan data yang tercatat pada periode ${periode} sebagai draf yang wajib ditinjau, dilengkapi, dan disahkan oleh guru BK sebelum digunakan. ${agregat ? "Laporan ini merupakan laporan agregat: tidak memuat identitas siswa maupun isi catatan konseling pribadi." : "Laporan ini memuat informasi konseling yang bersifat rahasia dan hanya untuk pihak yang berwenang."}`,
  });
  sections.push({ judul: "Tujuan", isi: "Memberikan gambaran pelaksanaan layanan bimbingan dan konseling, kebutuhan peserta didik, hasil layanan, serta rekomendasi tindak lanjut sebagai dasar pengambilan keputusan dan penyusunan program berikutnya." });

  const byJenis = countBy(services, (s) => s.jenis_layanan);
  sections.push({
    judul: "Rekapitulasi Kegiatan",
    isi: `Pada periode ini tercatat ${services.length} kegiatan layanan (${done.length} terlaksana, ${planned.length} direncanakan, ${services.length - done.length - planned.length} batal) dan ${cases.length} kasus baru.`,
    tabel: {
      kepala: ["No", "Jenis layanan", "Terlaksana", "Direncanakan", "Jumlah"],
      baris: Object.keys(byJenis).sort().map((j, i) => [i + 1, j, done.filter((s) => s.jenis_layanan === j).length, planned.filter((s) => s.jenis_layanan === j).length, byJenis[j]!]),
    },
  });

  const rekap = rekapKebutuhan(cases);
  sections.push({
    judul: "Analisis Kebutuhan",
    isi: rekap.length
      ? `Permasalahan terbanyak: ${rekap.slice(0, 3).map((r) => `${r.kategori} (${r.jumlah})`).join(", ")}. Sebaran bidang: ${Object.entries(countBy(cases, (c) => c.bidang)).map(([b, n]) => `${b} ${n}`).join(", ")}.`
      : "Tidak ada kasus baru pada periode ini.",
    tabel: rekap.length ? { kepala: ["No", "Kategori permasalahan", "Bidang", "Jumlah", "Persentase", "Kelas"], baris: rekap.map((r, i) => [i + 1, r.kategori, r.bidang, r.jumlah, pct(r.jumlah, cases.length), r.kelas.join(", ")]) } : undefined,
  });

  if (p.jenis === "rekap_kelas") {
    const kelasList = [...new Set([...services.map((s) => s.kelas), ...cases.map((c) => c.kelas)])].filter(Boolean).sort();
    sections.push({
      judul: "Rekapitulasi Layanan per Kelas",
      isi: "Jumlah kasus dan layanan per kelas pada periode laporan.",
      tabel: { kepala: ["No", "Kelas", "Kasus", "Klasikal", "Kelompok", "Konseling", "Lainnya"], baris: kelasList.map((k, i) => { const sv = services.filter((s) => s.kelas === k); return [i + 1, k, cases.filter((c) => c.kelas === k).length, sv.filter((s) => s.jenis_layanan === "Bimbingan klasikal").length, sv.filter((s) => s.jenis_layanan === "Bimbingan kelompok").length, sv.filter((s) => s.jenis_layanan.startsWith("Konseling")).length, sv.filter((s) => !["Bimbingan klasikal", "Bimbingan kelompok"].includes(s.jenis_layanan) && !s.jenis_layanan.startsWith("Konseling")).length]; }) },
    });
  }

  if (p.jenis === "kasus_individual" && !agregat) {
    sections.push({
      judul: "Uraian Kasus",
      isi: cases.length ? cases.map((c) => `${c.nomor_kasus} — ${fmtTanggal(c.tanggal_kejadian)} — ${c.kategori} (${c.status})\nDeskripsi: ${c.deskripsi}\nObservasi: ${c.hasil_observasi || "-"}\nWawancara: ${c.hasil_wawancara || "-"}\nTindakan awal: ${c.tindakan_awal || "-"}`).join("\n\n") : "Tidak ada kasus pada periode ini.",
    });
  }

  sections.push({
    judul: "Hasil Pelaksanaan Layanan",
    isi: done.length ? `Sebanyak ${done.length} layanan telah dilaksanakan.` : "Belum ada layanan yang dilaksanakan pada periode ini.",
    tabel: done.length
      ? agregat
        ? { kepala: ["No", "Tanggal", "Jenis layanan", "Sasaran", "Topik"], baris: done.map((s, i) => [i + 1, fmtTanggal(s.tanggal), s.jenis_layanan, s.jenis_layanan.startsWith("Konseling") ? `${s.student_ids.length} siswa` : s.sasaran, s.jenis_layanan.startsWith("Konseling") ? "(rahasia)" : s.topik]) }
        : { kepala: ["No", "Tanggal", "Jenis layanan", "Sasaran", "Topik", "Hasil"], baris: done.map((s, i) => [i + 1, fmtTanggal(s.tanggal), s.jenis_layanan, s.sasaran, s.topik, s.hasil]) }
      : undefined,
  });

  const ket = countBy(evals, (e) => e.ketercapaian);
  sections.push({
    judul: "Evaluasi",
    isi: evals.length
      ? `Tercatat ${evals.length} evaluasi: tujuan tercapai ${ket.tercapai ?? 0} (${pct(ket.tercapai ?? 0, evals.length)}), tercapai sebagian ${ket.sebagian ?? 0}, belum tercapai ${ket.belum ?? 0}. Kasus selesai pada periode ini: ${cases.filter((c) => c.status === "Selesai").length} dari ${cases.length}.`
      : "Belum ada data evaluasi pada periode ini.",
  });

  const kendala = done.filter((s) => s.kendala.trim());
  sections.push({
    judul: "Kendala",
    isi: kendala.length ? (agregat ? `Terdapat ${kendala.length} catatan kendala pelaksanaan, umumnya terkait waktu dan koordinasi. Rincian tersedia pada laporan internal guru BK.` : kendala.map((s) => `• ${fmtTanggal(s.tanggal)} (${s.jenis_layanan}): ${s.kendala}`).join("\n")) : "Tidak ada kendala yang dicatat.",
  });

  const rekom = rekap.slice(0, 3).map((r) => `• ${r.kategori}: ${(KB[r.kategori]?.topik ?? []).slice(0, 1).map((t) => `layanan dasar bertema "${t}"`).join("")}${r.jumlah >= 3 ? ", penguatan layanan responsif, dan kolaborasi dengan wali kelas" : ""}.`);
  sections.push({ judul: "Rekomendasi", isi: rekom.length ? `Berdasarkan data, direkomendasikan:\n${rekom.join("\n")}` : "Mempertahankan layanan dasar sesuai program." });

  const fuOpen = follow.filter((f) => f.status === "terjadwal");
  sections.push({
    judul: "Tindak Lanjut",
    isi: `Terdapat ${follow.length} tindak lanjut (${follow.filter((f) => f.status === "selesai").length} selesai, ${fuOpen.length} terjadwal).`,
    tabel: follow.length && (p.jenis === "tindak_lanjut" || !agregat) ? { kepala: ["No", "Tanggal", "Jenis", "Penanggung jawab", "Status"].concat(agregat ? [] : ["Siswa"]), baris: follow.map((f, i) => [i + 1, fmtTanggal(f.tanggal), f.jenis, f.penanggung_jawab, f.status].concat(agregat ? [] : [f.student_id ? nama(f.student_id) : "-"])) } : undefined,
  });

  if (p.jenis === "evaluasi_program") {
    const progs = [...db.annual_programs, ...db.semester_programs].filter((x) => x.status === "disahkan");
    const linked = db.counseling_services.filter((s) => s.program_item_id && s.status === "terlaksana");
    const totalItems = progs.reduce((a, x) => a + x.items.length, 0);
    const doneItems = new Set(linked.map((s) => s.program_item_id)).size;
    sections.push({ judul: "Ketercapaian Program", isi: `Dari ${totalItems} kegiatan pada program yang disahkan, ${doneItems} kegiatan telah dilaksanakan dan terdokumentasi (${pct(doneItems, totalItems)}).` });
  }

  sections.push({
    judul: "Kesimpulan",
    isi: `Selama periode ${periode}, layanan BK telah dilaksanakan sebanyak ${done.length} kegiatan dengan ${cases.length} kasus baru tercatat. ${rekap[0] ? `Kebutuhan dominan adalah ${rekap[0].kategori.toLowerCase()} sehingga perlu menjadi prioritas program berikutnya.` : ""}`,
  });

  return {
    id: uid(),
    school_id: school.id,
    jenis: type.value,
    judul: `${type.label}${p.kelas ? ` Kelas ${p.kelas}` : ""} — ${periode}`,
    periode_mulai: p.mulai,
    periode_selesai: p.selesai,
    filter: { ...(p.kelas ? { kelas: p.kelas } : {}), ...(p.student_id ? { student_id: p.student_id } : {}) },
    agregat,
    bagian: sections,
    status: "draf",
    created_by: p.user_id,
    created_at: nowIso(),
    updated_at: nowIso(),
  };
}

function kop(school: School) {
  return { sekolah: school.nama, alamat: `${school.alamat}, ${school.kota}, ${school.provinsi} — NPSN ${school.npsn}` };
}

function sign(school: School, guruBk: { nama: string; nip: string }, tanggal: string): DocBlock {
  return {
    type: "sign",
    tempat_tanggal: `${school.kota}, ${fmtTanggal(tanggal)}`,
    kiri: { jabatan: "Kepala Sekolah", nama: school.kepala_sekolah, nip: school.nip_kepala },
    kanan: { jabatan: "Guru Bimbingan dan Konseling", nama: guruBk.nama, nip: guruBk.nip },
  };
}

export function reportToDoc(r: Report, school: School, guruBk: { nama: string; nip: string }): Doc {
  const blocks: DocBlock[] = [{ type: "h1", text: r.judul }];
  r.bagian.forEach((s, i) => {
    blocks.push({ type: "h2", text: `${i + 1}. ${s.judul}` });
    if (s.isi) blocks.push({ type: "p", text: s.isi });
    if (s.tabel) blocks.push({ type: "table", head: s.tabel.kepala, rows: s.tabel.baris, sheet: s.judul });
  });
  blocks.push({ type: "h2", text: `${r.bagian.length + 1}. Pengesahan` });
  blocks.push(sign(school, guruBk, r.updated_at.slice(0, 10)));
  return { title: r.judul, kop: kop(school), blocks };
}

export function programToDoc(p: Program, school: School, guruBk: { nama: string; nip: string }): Doc {
  const b = p.bagian;
  const blocks: DocBlock[] = [{ type: "h1", text: p.judul }];
  const sec: [string, string][] = [
    ["Rasional", b.rasional],
    ["Dasar Hukum", b.dasar_hukum.map((d, i) => `${i + 1}. ${d}`).join("\n")],
    ["Visi dan Misi", `Visi: ${b.visi}\nMisi: ${b.misi}`],
    ["Deskripsi Kebutuhan", b.deskripsi_kebutuhan],
    ["Tujuan Program", b.tujuan],
    ["Komponen Program", b.komponen],
    ["Bidang Layanan", b.bidang],
    ["Rencana Operasional (Action Plan)", b.rencana_operasional],
  ];
  sec.forEach(([j, t], i) => { blocks.push({ type: "h2", text: `${String.fromCharCode(65 + i)}. ${j}` }); blocks.push({ type: "p", text: t }); });
  blocks.push({
    type: "table",
    sheet: "Program",
    head: ["No", "Bidang", "Komponen", "Identifikasi kebutuhan", "Tujuan", "Topik", "Strategi", "Sasaran", "Waktu", "Indikator keberhasilan", "Evaluasi"],
    rows: p.items.map((it, i) => [i + 1, it.bidang, it.komponen, it.kebutuhan, it.tujuan, it.topik, it.strategi, it.sasaran, it.waktu, it.indikator, it.evaluasi]),
  });
  const rest: [string, string][] = [
    ["Pengembangan Tema Layanan", b.pengembangan_tema],
    ["Jadwal Kegiatan", b.jadwal],
    ["Sarana dan Prasarana", b.sarana],
    ["Evaluasi, Pelaporan, dan Tindak Lanjut", b.evaluasi],
    ["Anggaran", b.anggaran],
  ];
  rest.forEach(([j, t], i) => { blocks.push({ type: "h2", text: `${String.fromCharCode(65 + sec.length + i)}. ${j}` }); blocks.push({ type: "p", text: t }); });
  blocks.push(sign(school, guruBk, (p.disahkan_at ?? p.updated_at).slice(0, 10)));
  return { title: p.judul, kop: kop(school), blocks };
}

export function rplToDoc(r: RPLDocument, school: School, guruBk: { nama: string; nip: string }): Doc {
  const label = JENIS_RPL.find((j) => j.value === r.jenis)?.label ?? "RPL";
  const blocks: DocBlock[] = [
    { type: "h1", text: `Rencana Pelaksanaan Layanan (RPL)\n${label.replace("RPL ", "")}` },
    { type: "kv", rows: RPL_SECTION_LABELS.slice(0, 7).map((l) => [l.label.replace(/^\d+\.\s/, ""), r.sections[l.key]]) },
  ];
  for (const l of RPL_SECTION_LABELS.slice(7)) {
    blocks.push({ type: "h2", text: l.label });
    blocks.push({ type: "p", text: r.sections[l.key] });
  }
  blocks.push({ type: "h2", text: "22. Pengesahan" });
  blocks.push(sign(school, guruBk, r.updated_at.slice(0, 10)));
  for (const l of RPL_LAMPIRAN_LABELS) {
    blocks.push({ type: "pagebreak" });
    blocks.push({ type: "h2", text: l.label });
    const txt = r.lampiran[l.key];
    // Baris tabel sederhana berformat "| a | b |" dikonversi menjadi tabel
    const lines = txt.split("\n");
    const tableLines = lines.filter((x) => x.trim().startsWith("|"));
    const para = lines.filter((x) => !x.trim().startsWith("|")).join("\n").trim();
    if (para) blocks.push({ type: "p", text: para });
    if (tableLines.length > 1) {
      const parse = (x: string) => x.split("|").slice(1, -1).map((c) => c.trim());
      blocks.push({ type: "table", head: parse(tableLines[0]!), rows: tableLines.slice(1).map(parse), sheet: l.label.slice(0, 30) });
    }
  }
  return { title: r.judul, kop: kop(school), blocks };
}

export function programLabel(jenis: string) {
  return JENIS_PROGRAM.find((j) => j.value === jenis)?.label ?? jenis;
}
