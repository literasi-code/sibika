import type { Bidang, DB, JenisProgram, Komponen, Program, ProgramItem, School } from "../data/types";
import { KB } from "./knowledge";
import { rekapKebutuhan } from "./analysis";
import { BULAN, JENIS_PROGRAM } from "../constants";
import { inRange, nowIso, rentangSemester, rentangTahunAjaran, uid } from "../utils";

export interface ProgramParams {
  jenis: JenisProgram;
  tahun_ajaran: string;
  semester?: "Ganjil" | "Genap" | null;
  periode?: string; // nama bulan untuk program bulanan, "Minggu ke-n Bulan" untuk mingguan
  sasaran_kelas?: string; // untuk program kebutuhan kelas
  user_id: string;
}

const BULAN_GANJIL = ["Juli", "Agustus", "September", "Oktober", "November", "Desember"];
const BULAN_GENAP = ["Januari", "Februari", "Maret", "April", "Mei", "Juni"];

interface Need {
  kategori: string;
  bidang: Bidang;
  skor: number; // gabungan jumlah kasus dan persentase asesmen
  sumber: string;
}

/** Menggabungkan data kasus dan asesmen kebutuhan menjadi daftar kebutuhan berprioritas. */
export function kumpulkanKebutuhan(db: Pick<DB, "cases" | "needs_assessments">, p: Pick<ProgramParams, "tahun_ajaran" | "semester" | "sasaran_kelas">): Need[] {
  const [a] = p.tahun_ajaran.split("/").map(Number);
  // Data dasar: kasus tahun ajaran ini dan tahun ajaran sebelumnya (dasar perencanaan berkelanjutan)
  const mulai = `${a! - 1}-07-01`;
  const selesai = rentangTahunAjaran(p.tahun_ajaran).selesai;
  let cases = db.cases.filter((c) => inRange(c.tanggal_kejadian, mulai, selesai));
  if (p.sasaran_kelas) cases = cases.filter((c) => c.kelas === p.sasaran_kelas);
  const map = new Map<string, Need>();
  for (const r of rekapKebutuhan(cases)) {
    map.set(r.kategori, { kategori: r.kategori, bidang: r.bidang as Bidang, skor: r.jumlah * 10, sumber: `${r.jumlah} kasus tercatat` });
  }
  let asesmen = db.needs_assessments.filter((n) => n.tahun_ajaran === p.tahun_ajaran || n.tahun_ajaran < p.tahun_ajaran);
  if (p.sasaran_kelas) asesmen = asesmen.filter((n) => n.kelas === p.sasaran_kelas || n.kelas === "Semua");
  for (const n of asesmen) {
    for (const h of n.hasil) {
      const kategori = Object.keys(KB).find((k) => h.kebutuhan.toLowerCase().includes(k.toLowerCase())) ?? h.kebutuhan;
      const ex = map.get(kategori);
      if (ex) {
        ex.skor += h.persentase;
        ex.sumber += `; asesmen ${n.instrumen} ${h.persentase}%`;
      } else {
        map.set(kategori, { kategori, bidang: h.bidang, skor: h.persentase, sumber: `asesmen ${n.instrumen} kelas ${n.kelas}: ${h.persentase}%` });
      }
    }
  }
  return [...map.values()].sort((x, y) => y.skor - x.skor);
}

function item(bidang: Bidang, komponen: Komponen, kebutuhan: string, tujuan: string, topik: string, strategi: string, sasaran: string, waktu: string, indikator: string, evaluasi: string): ProgramItem {
  return { id: uid(), bidang, komponen, kebutuhan, tujuan, topik, strategi, sasaran, waktu, indikator, evaluasi };
}

export function bulanProgram(p: Pick<ProgramParams, "jenis" | "semester" | "periode">): string[] {
  if (p.jenis === "bulanan" || p.jenis === "mingguan") return [p.periode?.split(" ").pop() ?? BULAN_GANJIL[0]!];
  if (p.jenis === "semester") return p.semester === "Genap" ? BULAN_GENAP : BULAN_GANJIL;
  return [...BULAN_GANJIL, ...BULAN_GENAP];
}

export function generateProgram(db: DB, school: School, p: ProgramParams): Program {
  const needs = kumpulkanKebutuhan(db, p);
  const bulan = bulanProgram(p);
  const pick = (i: number) => bulan[i % bulan.length]!;
  const items: ProgramItem[] = [];
  const kecil = p.jenis === "bulanan" || p.jenis === "mingguan";
  const maxNeeds = kecil ? 3 : 6;
  const sasaranUmum = p.sasaran_kelas ? `Siswa kelas ${p.sasaran_kelas}` : "Seluruh siswa per rombel";

  const focus = needs.filter((n) => {
    if (p.jenis === "pencegahan") return ["Perundungan", "Penggunaan gawai", "Konflik teman sebaya", "Kedisiplinan", "Ketidakhadiran", "Manajemen emosi"].includes(n.kategori);
    if (p.jenis === "pengembangan") return ["Perencanaan karier", "Motivasi belajar", "Kepercayaan diri", "Kesulitan belajar", "Penyesuaian diri"].includes(n.kategori);
    return true;
  });
  const top = focus.slice(0, maxNeeds);
  let w = 0;

  // 1. Layanan dasar (bimbingan klasikal) untuk kebutuhan prioritas
  for (const n of top) {
    const kb = KB[n.kategori] ?? KB["Permasalahan lainnya"]!;
    items.push(item(n.bidang, "Layanan Dasar", `${kb.kebutuhan[0]} (${n.sumber})`, kb.tujuan, kb.topik[0]!, "Bimbingan klasikal", sasaranUmum, pick(w++), kb.indikator[0]!, "Evaluasi proses (lembar observasi) dan evaluasi hasil (angket pemahaman)"));
  }
  if (p.jenis !== "pengembangan") {
    // 2. Layanan responsif untuk kategori yang memiliki kasus
    for (const n of top.filter((x) => x.sumber.includes("kasus")).slice(0, kecil ? 2 : 4)) {
      const kb = KB[n.kategori] ?? KB["Permasalahan lainnya"]!;
      items.push(item(n.bidang, "Layanan Responsif", `Penanganan kasus ${n.kategori.toLowerCase()} (${n.sumber})`, kb.tujuan, `Penanganan ${n.kategori.toLowerCase()}`, kb.layanan.slice(0, 2).join(", "), "Siswa yang teridentifikasi", "Sesuai kebutuhan (insidental)", kb.indikator[1] ?? kb.indikator[0]!, "Monitoring perkembangan dan evaluasi ketercapaian tujuan"));
    }
    if (!kecil) items.push(item("Pribadi", "Layanan Responsif", "Penanganan kasus berulang/kompleks", "Menyusun penanganan terpadu bersama pihak terkait", "Konferensi kasus", "Konferensi kasus", "Siswa dengan kasus kompleks", "Sesuai kebutuhan", "Rencana penanganan terpadu disepakati", "Notulen dan tindak lanjut konferensi"));
  }
  if (p.jenis !== "pencegahan") {
    // 3. Peminatan dan perencanaan individual
    const kbK = KB["Perencanaan karier"]!;
    items.push(item("Karier", "Peminatan dan Perencanaan Individual", kbK.kebutuhan[0]!, kbK.tujuan, kbK.topik[0]!, "Asesmen minat dan bakat, bimbingan klasikal", sasaranUmum, pick(w++), kbK.indikator[0]!, "Hasil asesmen dan rencana individual siswa"));
    if (!kecil) items.push(item("Karier", "Peminatan dan Perencanaan Individual", kbK.kebutuhan[1]!, "Siswa memperoleh informasi studi lanjut dan dunia kerja", kbK.topik[1]!, "Bimbingan kelompok, layanan melalui media", "Siswa kelas akhir", pick(w++), kbK.indikator[1]!, "Angket pemahaman informasi karier"));
    if (!kecil) items.push(item("Belajar", "Peminatan dan Perencanaan Individual", "Perencanaan belajar individual", "Siswa memiliki rencana belajar dan target akademik", "Rencana belajar semester", "Konseling individual (perencanaan individual)", "Seluruh siswa", pick(w++), "Siswa memiliki rencana belajar tertulis", "Telaah dokumen rencana individual"));
  }
  // 4. Dukungan sistem
  const ds: [string, string, string, string][] = [
    ["Koordinasi dengan wali kelas dan guru mapel", "Kolaborasi", "Wali kelas, guru mapel", "Terlaksana koordinasi berkala"],
    ["Konsultasi dengan orang tua/wali", "Konsultasi", "Orang tua/wali siswa", "Orang tua memahami program dan perkembangan siswa"],
    ["Pengembangan profesi guru BK", "Pengembangan diri (MGBK, pelatihan)", "Guru BK", "Guru BK mengikuti minimal 1 kegiatan pengembangan"],
    ["Evaluasi dan pelaporan program", "Evaluasi program", "Kepala sekolah, guru BK", "Laporan evaluasi program tersusun"],
  ];
  for (const [kebutuhan, strategi, sasaran, indikator] of ds.slice(0, kecil ? 2 : 4)) {
    items.push(item("Pribadi", "Dukungan Sistem", kebutuhan, `Mendukung efektivitas layanan BK melalui ${strategi.toLowerCase()}`, kebutuhan, strategi, sasaran, kebutuhan.startsWith("Evaluasi") ? bulan[bulan.length - 1]! : "Setiap bulan", indikator, "Daftar hadir, notulen, laporan"));
  }

  const label = JENIS_PROGRAM.find((j) => j.value === p.jenis)?.label ?? "Program BK";
  const judul = `${label}${p.sasaran_kelas ? ` Kelas ${p.sasaran_kelas}` : ""} Bimbingan dan Konseling ${p.periode ? p.periode + " " : ""}${p.semester && p.jenis !== "tahunan" ? `Semester ${p.semester} ` : ""}Tahun Ajaran ${p.tahun_ajaran}`;
  const daftarKebutuhan = needs.slice(0, 8).map((n, i) => `${i + 1}. ${n.kategori} (bidang ${n.bidang}) — ${n.sumber}`).join("\n");
  const totalKasus = db.cases.length;

  return {
    id: uid(),
    school_id: school.id,
    annual_program_id: null,
    jenis: p.jenis,
    judul,
    tahun_ajaran: p.tahun_ajaran,
    semester: p.jenis === "tahunan" || p.jenis === "pencegahan" || p.jenis === "pengembangan" || p.jenis === "kelas" ? null : p.semester ?? school.semester_aktif,
    periode: p.periode ?? "",
    sasaran_kelas: p.sasaran_kelas ?? "",
    status: "draf",
    bagian: {
      rasional: `Layanan bimbingan dan konseling merupakan bagian integral dari pendidikan di ${school.nama} yang membantu peserta didik mencapai perkembangan optimal dalam bidang pribadi, sosial, belajar, dan karier. Program ini disusun berdasarkan data kebutuhan yang tercatat dalam SIBIKA (${totalKasus} catatan kasus dan ${db.needs_assessments.length} asesmen kebutuhan) sehingga layanan yang direncanakan sesuai dengan kebutuhan nyata peserta didik.`,
      dasar_hukum: school.dasar_hukum,
      visi: school.visi,
      misi: school.misi,
      deskripsi_kebutuhan: `Berdasarkan analisis data kasus dan asesmen kebutuhan, kebutuhan prioritas peserta didik adalah:\n${daftarKebutuhan || "(belum ada data kebutuhan)"}`,
      tujuan: "Membantu peserta didik memahami diri dan lingkungannya, merencanakan masa depan, serta mengembangkan potensi secara optimal; mencegah munculnya masalah melalui layanan dasar; serta menangani permasalahan peserta didik secara tepat melalui layanan responsif.",
      komponen: "Layanan Dasar, Layanan Responsif, Peminatan dan Perencanaan Individual, serta Dukungan Sistem.",
      bidang: "Bidang Pribadi, Sosial, Belajar, dan Karier.",
      rencana_operasional: `Rencana operasional dijabarkan pada tabel program yang memuat ${items.length} kegiatan, meliputi bidang, komponen, kebutuhan, tujuan, topik, strategi, sasaran, waktu, indikator keberhasilan, dan evaluasi.`,
      pengembangan_tema: top.map((n) => `${n.bidang}: ${(KB[n.kategori]?.topik ?? [n.kategori]).join("; ")}`).join("\n"),
      jadwal: `Kegiatan dilaksanakan pada bulan ${bulan.join(", ")} sesuai kalender pendidikan sekolah dan terintegrasi dengan Kalender Kegiatan SIBIKA.`,
      sarana: "Ruang BK (ruang konseling individual dan kelompok), LCD proyektor, instrumen asesmen (AKPD/DCM/ITP), lembar kerja, buku catatan kasus, dan perangkat SIBIKA.",
      evaluasi: "Evaluasi proses dilakukan setiap kegiatan; evaluasi hasil setiap akhir semester berdasarkan indikator keberhasilan. Hasil evaluasi dilaporkan kepada kepala sekolah dan menjadi dasar penyusunan program berikutnya.",
      anggaran: "Disesuaikan dengan Rencana Kegiatan dan Anggaran Sekolah (RKAS).",
    },
    items,
    disahkan_oleh: null,
    disahkan_at: null,
    created_by: p.user_id,
    created_at: nowIso(),
    updated_at: nowIso(),
  };
}

export function periodeProgram(p: Program): { mulai: string; selesai: string } {
  if (p.semester && (p.jenis === "semester" || p.jenis === "bulanan" || p.jenis === "mingguan")) return rentangSemester(p.tahun_ajaran, p.semester);
  return rentangTahunAjaran(p.tahun_ajaran);
}

/** Tanggal pertama (hari kerja ke-n) di bulan yang disebut dalam kolom waktu program. */
export function tanggalDariWaktu(waktu: string, tahun_ajaran: string): string | null {
  const idx = BULAN.findIndex((b) => waktu.toLowerCase().includes(b.toLowerCase()));
  if (idx < 0) return null;
  const [a] = tahun_ajaran.split("/").map(Number);
  const year = idx >= 6 ? a! : a! + 1;
  return `${year}-${String(idx + 1).padStart(2, "0")}-10`;
}
