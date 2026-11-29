/**
 * DATA FIKTIF untuk demonstrasi. Seluruh nama, nomor induk, sekolah, dan
 * peristiwa di bawah ini adalah rekaan dan tidak merujuk pada orang nyata.
 */
import type { Case, CaseNote, CounselingService, DailyJournal, DB, Evaluation, FollowUp, NeedsAssessment, Profile, Referral, School, ServiceRecommendation, Student, StatusKasus, Urgensi, CalendarEvent, JenisLayanan } from "./types";
import { KATEGORI } from "../constants";
import { analyzeCase } from "../engine/analysis";
import { generateProgram } from "../engine/program";
import { generateRPL } from "../engine/rpl";
import { generateReport } from "../engine/report";
import { addDays, uid } from "../utils";

export const DEMO_PASSWORD = "sibika123";

const ts = (d: string, h = 8) => `${d}T${String(h).padStart(2, "0")}:00:00.000Z`;

export function buildSeed(): DB {
  const school: School = {
    id: uid(),
    nama: "SMA Negeri Harapan Bangsa (Fiktif)",
    npsn: "10000000",
    jenjang: "SMA",
    alamat: "Jl. Pendidikan No. 1",
    kota: "Kota Harapan",
    provinsi: "Provinsi Contoh",
    kepala_sekolah: "Drs. Bambang Suryadi, M.Pd.",
    nip_kepala: "196805121994031001",
    tahun_ajaran_aktif: "2026/2027",
    semester_aktif: "Ganjil",
    visi: "Terwujudnya peserta didik yang beriman, berkarakter, berprestasi, dan mandiri.",
    misi: "1. Menyelenggarakan layanan BK yang komprehensif dan berbasis data.\n2. Memfasilitasi perkembangan pribadi, sosial, belajar, dan karier peserta didik.\n3. Membangun kolaborasi dengan orang tua, guru, dan masyarakat.",
    dasar_hukum: [
      "Undang-Undang Nomor 20 Tahun 2003 tentang Sistem Pendidikan Nasional",
      "Undang-Undang Nomor 35 Tahun 2014 tentang Perubahan atas UU Nomor 23 Tahun 2002 tentang Perlindungan Anak",
      "Undang-Undang Nomor 27 Tahun 2022 tentang Pelindungan Data Pribadi",
      "Permendikbud Nomor 111 Tahun 2014 tentang Bimbingan dan Konseling pada Pendidikan Dasar dan Pendidikan Menengah",
      "Permendikbudristek Nomor 46 Tahun 2023 tentang Pencegahan dan Penanganan Kekerasan di Lingkungan Satuan Pendidikan",
      "Panduan Operasional Penyelenggaraan Bimbingan dan Konseling (POP BK) yang berlaku",
    ],
    pengaturan: { session_timeout_menit: 30, retensi_tahun: 5, ai_aktif: false, nomor_kasus_prefix: "KSS" },
    created_at: ts("2026-07-01"),
  };

  const P = (nama: string, email: string, role: Profile["role"], nip: string, kelas: string | null = null): Profile => ({
    id: uid(), school_id: school.id, nama, email, role, nip, kelas_binaan: kelas, aktif: true, created_at: ts("2026-07-01"),
  });
  const admin = P("Rudi Hartono, S.Kom.", "admin@sibika.test", "admin", "");
  const bk1 = P("Sri Wahyuni, S.Pd., M.Pd.", "guru.bk@sibika.test", "guru_bk", "197903152005012003");
  const bk2 = P("Andi Pratama, S.Pd.", "guru.bk2@sibika.test", "guru_bk", "198811022019031004");
  const kepsek = P("Drs. Bambang Suryadi, M.Pd.", "kepsek@sibika.test", "kepala_sekolah", school.nip_kepala);
  const wk1 = P("Rina Marlina, S.Pd.", "walikelas.x1@sibika.test", "wali_kelas", "198502102010012001", "X-1");
  const wk2 = P("Hendra Saputra, S.Pd.", "walikelas.xi1@sibika.test", "wali_kelas", "198707072011011002", "XI-1");
  const wk3 = P("Dewi Lestari, S.Si.", "walikelas.xii1@sibika.test", "wali_kelas", "198901012014022003", "XII-1");
  const profiles = [admin, bk1, bk2, kepsek, wk1, wk2, wk3];
  const wali: Record<string, string> = { "X-1": wk1.nama, "X-2": "Yusuf Hidayat, S.Pd.", "XI-1": wk2.nama, "XI-2": "Fitri Handayani, S.Pd.", "XII-1": wk3.nama, "XII-2": "Agus Salim, S.Pd." };

  const daftar: [string, "L" | "P", string, string, string][] = [
    ["Ahmad Fauzan", "L", "X-1", "Insinyur sipil", "Sepak bola"],
    ["Bunga Citra Lestari", "P", "X-1", "Dokter", "Menulis"],
    ["Cahya Ramadhan", "L", "X-1", "Pilot", "Game daring"],
    ["Dinda Ayu Pertiwi", "P", "X-1", "Guru", "Menari"],
    ["Eko Saputra", "L", "X-1", "Belum menentukan", "Otomotif"],
    ["Fadhila Nur Aini", "P", "X-1", "Psikolog", "Membaca"],
    ["Galih Prakoso", "L", "X-2", "Programmer", "Robotik"],
    ["Hana Safitri", "P", "X-2", "Desainer", "Menggambar"],
    ["Irfan Maulana", "L", "X-2", "Tentara", "Futsal"],
    ["Jihan Aulia", "P", "X-2", "Apoteker", "Memasak"],
    ["Kevin Aditya", "L", "X-2", "Pengusaha", "Musik"],
    ["Laras Wulandari", "P", "X-2", "Akuntan", "Voli"],
    ["Muhammad Rizki", "L", "XI-1", "Polisi", "Pencak silat"],
    ["Nadia Putri Anggraini", "P", "XI-1", "Diplomat", "Debat bahasa Inggris"],
    ["Oki Setiawan", "L", "XI-1", "Belum menentukan", "Fotografi"],
    ["Putri Maharani", "P", "XI-1", "Perawat", "PMR"],
    ["Qori Akbar", "L", "XI-1", "Arsitek", "Menggambar"],
    ["Rahma Dwi Lestari", "P", "XI-1", "Jurnalis", "Menulis"],
    ["Satria Wibowo", "L", "XI-2", "Atlet", "Basket"],
    ["Tiara Anjani", "P", "XI-2", "Bidan", "Paduan suara"],
    ["Umar Faruq", "L", "XI-2", "Ustaz", "Rohis"],
    ["Vina Oktaviani", "P", "XI-2", "Ahli gizi", "Memasak"],
    ["Wahyu Nugroho", "L", "XI-2", "Teknisi", "Elektronika"],
    ["Yolanda Sari", "P", "XI-2", "Pramugari", "Model"],
    ["Zaki Ananda", "L", "XII-1", "Dokter gigi", "Biologi"],
    ["Aisyah Rahmawati", "P", "XII-1", "Hakim", "Debat"],
    ["Bima Sakti Pratama", "L", "XII-1", "Belum menentukan", "Game daring"],
    ["Citra Kirana Dewi", "P", "XII-1", "Ilmuwan data", "Matematika"],
    ["Dimas Arya Putra", "L", "XII-1", "Pengusaha kuliner", "Memasak"],
    ["Elsa Febriani", "P", "XII-1", "Guru BK", "Konseling sebaya"],
    ["Farhan Hakim", "L", "XII-2", "Teknik mesin", "Otomotif"],
    ["Gita Permata Sari", "P", "XII-2", "Penerjemah", "Bahasa Jepang"],
    ["Hafiz Ramadhani", "L", "XII-2", "Pelaut", "Renang"],
    ["Intan Purnamasari", "P", "XII-2", "Notaris", "Membaca"],
    ["Joko Susilo", "L", "XII-2", "Petani modern", "Berkebun"],
    ["Kartika Sari Dewi", "P", "XII-2", "Desainer busana", "Menjahit"],
  ];
  const tahunLahir: Record<string, number> = { X: 2011, XI: 2010, XII: 2009 };
  const students: Student[] = daftar.map(([nama, jk, kelas, cita, minat], i) => ({
    id: uid(),
    school_id: school.id,
    nis: String(260001 + i),
    nisn: `00${String(tahunLahir[kelas.split("-")[0]!]! % 100).padStart(2, "0")}${String(1000000 + i * 7919).slice(-6)}`,
    nama,
    kelas,
    jenis_kelamin: jk,
    tahun_ajaran: school.tahun_ajaran_aktif,
    wali_kelas: wali[kelas]!,
    tanggal_lahir: `${tahunLahir[kelas.split("-")[0]!]}-${String((i % 12) + 1).padStart(2, "0")}-${String((i % 27) + 1).padStart(2, "0")}`,
    cita_cita: cita,
    minat,
    catatan_pendukung: i % 5 === 0 ? "Aktif dalam kegiatan ekstrakurikuler; lebih nyaman berbicara secara individual." : "",
    aktif: true,
    created_at: ts("2026-07-10"),
  }));

  type CaseSeed = [number, string, string, string, string, Urgensi, StatusKasus, string, string, string, string, string, string, boolean?];
  const caseSeeds: CaseSeed[] = [
    [2, "2026-07-21", "Wali kelas", "Ruang kelas", "Penggunaan gawai", "sedang", "Selesai", "Siswa sering bermain game di gawai saat pembelajaran berlangsung dan mengantuk di kelas.", "Siswa tampak mengantuk pada jam pertama selama satu minggu.", "Siswa menyampaikan bermain game daring hingga larut malam.", "Belum ada aturan penggunaan gawai di rumah.", "Pemanggilan dan konseling awal.", "Konseling individual dan konsultasi orang tua."],
    [4, "2026-07-28", "Petugas piket", "Gerbang sekolah", "Keterlambatan", "rendah", "Selesai", "Siswa terlambat datang 6 kali dalam dua minggu.", "Siswa datang 15–30 menit setelah bel.", "Siswa membantu orang tua membuka warung sebelum berangkat.", "Jarak rumah cukup jauh; kendaraan umum terbatas.", "Konseling awal dan penyusunan jadwal pagi.", "Monitoring kehadiran dua minggu."],
    [1, "2026-08-04", "Siswa datang sendiri", "Ruang BK", "Kepercayaan diri", "rendah", "Monitoring", "Siswa merasa tidak percaya diri saat harus presentasi di depan kelas.", "Siswa berbicara pelan dan menghindari kontak mata saat presentasi.", "Siswa takut dinilai buruk oleh teman.", "Pengalaman ditertawakan saat SMP.", "Konseling individual sesi 1.", "Latihan presentasi bertahap."],
    [8, "2026-08-11", "Guru mata pelajaran", "Lapangan", "Konflik teman sebaya", "sedang", "Selesai", "Terjadi adu mulut antara siswa dengan teman sekelas saat pelajaran olahraga.", "Kedua siswa saling menghindar setelah kejadian.", "Siswa merasa diejek terkait kemampuan bermain futsal.", "Kesalahpahaman dalam permainan tim.", "Pemisahan sementara dan konseling masing-masing pihak.", "Mediasi teman sebaya."],
    [13, "2026-08-18", "Siswa datang sendiri", "Ruang BK", "Perencanaan karier", "rendah", "Selesai", "Siswa bingung memilih jurusan kuliah antara Hubungan Internasional dan Sastra Inggris.", "", "Siswa menyukai debat dan bahasa; orang tua menyarankan jurusan lain.", "Perbedaan harapan dengan orang tua.", "Konseling perencanaan individual.", "Asesmen minat dan konsultasi orang tua."],
    [14, "2026-08-25", "Wali kelas", "Ruang kelas", "Motivasi belajar", "sedang", "Dalam penanganan", "Siswa tidak mengumpulkan tugas di empat mata pelajaran.", "Siswa sering melamun dan tidak membawa buku.", "Siswa merasa pelajaran tidak berkaitan dengan minatnya di fotografi.", "Belum memiliki tujuan belajar.", "Konseling individual.", "Goal setting dan kolaborasi guru mapel."],
    [18, "2026-09-01", "Tata tertib/kesiswaan", "Kantin", "Kedisiplinan", "sedang", "Monitoring", "Siswa beberapa kali keluar kelas tanpa izin pada jam pelajaran.", "Siswa ditemukan di kantin saat jam pelajaran sebanyak tiga kali.", "Siswa merasa jenuh dengan pelajaran tertentu.", "Kurang tidur karena latihan basket malam.", "Konseling awal dan kontrak perilaku.", "Monitoring dengan wali kelas."],
    [10, "2026-09-08", "Wali kelas", "Ruang kelas", "Ketidakhadiran", "tinggi", "Dalam penanganan", "Siswa tidak hadir tanpa keterangan selama 5 hari dalam dua minggu.", "", "Siswa menyampaikan sedang membantu usaha keluarga.", "Kondisi ekonomi keluarga sedang sulit.", "Komunikasi dengan orang tua melalui telepon.", "Konsultasi orang tua dan kunjungan rumah bila perlu."],
    [19, "2026-09-10", "Teman sebaya", "Media sosial", "Perundungan", "tinggi", "Dalam penanganan", "Siswa menjadi sasaran komentar merendahkan di grup media sosial kelas.", "Siswa tampak murung dan menarik diri saat istirahat.", "Siswa menyampaikan merasa malu dan enggan ke sekolah.", "Komentar dilakukan beberapa teman secara berulang.", "Pengamanan bukti, konseling korban, koordinasi TPPK.", "Konferensi kasus dan bimbingan klasikal anti-perundungan."],
    [26, "2026-09-15", "Guru mata pelajaran", "Ruang kelas", "Penggunaan gawai", "sedang", "Dalam asesmen", "Siswa bermain game daring saat ujian harian dan nilai menurun.", "Siswa memegang gawai di bawah meja.", "", "", "Teguran dan pemanggilan ke ruang BK.", "Asesmen penggunaan gawai."],
    [6, "2026-09-22", "Hasil asesmen", "Ruang BK", "Kesulitan belajar", "sedang", "Dalam penanganan", "Hasil AKPD menunjukkan siswa kesulitan memahami pelajaran matematika dan fisika.", "Siswa sering bertanya ulang kepada teman.", "Siswa merasa cepat lupa materi.", "Belum memiliki teknik belajar yang sesuai.", "Konseling individual.", "Bimbingan keterampilan belajar dan kolaborasi guru mapel."],
    [23, "2026-09-29", "Siswa datang sendiri", "Ruang BK", "Manajemen emosi", "sedang", "Monitoring", "Siswa mudah marah ketika ditegur dan pernah membanting pintu kelas.", "Siswa tampak tegang saat diajak bicara tentang kejadian.", "Siswa menyadari sulit menahan marah dan ingin berubah.", "Tekanan tugas menumpuk.", "Latihan pernapasan dan jurnal emosi.", "Konseling individual 3 sesi."],
    [27, "2026-10-05", "Siswa datang sendiri", "Ruang BK", "Perencanaan karier", "rendah", "Selesai", "Siswa ingin mengetahui informasi program studi sains data dan beasiswa.", "", "Siswa berminat di bidang matematika dan komputer.", "", "Pemberian informasi studi lanjut.", "Bimbingan kelompok eksplorasi karier."],
    [3, "2026-10-08", "Orang tua/wali", "Rumah", "Permasalahan keluarga", "tinggi", "Dalam penanganan", "Orang tua menyampaikan siswa sering menangis dan menutup diri setelah perubahan situasi keluarga.", "Siswa tampak kurang fokus di kelas.", "Siswa bersedia bercerita bertahap; menyatakan merasa sedih.", "Perubahan situasi keluarga.", "Konseling individual dengan menjaga kerahasiaan.", "Konseling lanjutan dan konsultasi orang tua.", true],
    [30, "2026-10-12", "Wali kelas", "Ruang kelas", "Motivasi belajar", "sedang", "Dalam asesmen", "Siswa kelas XII menunjukkan penurunan nilai menjelang ujian.", "", "", "", "Pemanggilan siswa.", "Asesmen kebutuhan belajar."],
    [9, "2026-10-15", "Teman sebaya", "Ruang kelas", "Konflik teman sebaya", "rendah", "Selesai", "Terjadi perselisihan dalam kelompok tugas karena pembagian kerja.", "", "Siswa merasa bekerja sendirian.", "", "Mediasi kelompok.", "Bimbingan kelompok kerja sama tim."],
    [32, "2026-10-19", "Petugas piket", "Gerbang sekolah", "Keterlambatan", "rendah", "Monitoring", "Siswa terlambat 4 kali dalam satu bulan.", "", "Siswa tidur larut karena menonton video.", "", "Konseling singkat.", "Self-monitoring jadwal harian."],
    [21, "2026-10-26", "Siswa datang sendiri", "Ruang BK", "Penyesuaian diri", "rendah", "Monitoring", "Siswa pindahan merasa sulit berbaur dengan teman di kelas baru.", "Siswa sering sendirian saat istirahat.", "Siswa merasa teman-teman sudah memiliki kelompok masing-masing.", "Pindah sekolah di tengah tahun.", "Konseling individual dan program teman pendamping.", "Bimbingan kelompok keterampilan sosial."],
    [15, "2026-11-02", "Siswa datang sendiri", "Ruang BK", "Manajemen emosi", "darurat", "Dirujuk", "Siswa menyampaikan kepada guru BK bahwa ia pernah berpikir untuk menyakiti diri saat merasa tertekan.", "Siswa tampak sangat cemas dan menangis.", "Siswa bersedia didampingi dan setuju orang tua dihubungi.", "Tekanan akademik dan masalah pertemanan.", "Pendampingan segera, menghubungi orang tua, koordinasi dengan kepala sekolah.", "Alih tangan kasus kepada psikolog mitra sekolah dan monitoring intensif.", true],
    [11, "2026-11-05", "Guru mata pelajaran", "Laboratorium", "Kedisiplinan", "rendah", "Baru", "Siswa tidak mematuhi aturan keselamatan di laboratorium.", "", "", "", "Teguran lisan.", "Konseling individual."],
    [33, "2026-11-10", "Wali kelas", "Ruang kelas", "Perencanaan karier", "sedang", "Dalam asesmen", "Siswa kelas XII belum menentukan rencana setelah lulus.", "", "", "", "Pemanggilan siswa.", "Asesmen minat dan bakat."],
    [0, "2026-11-16", "Guru mata pelajaran", "Ruang kelas", "Motivasi belajar", "rendah", "Baru", "Siswa sering tidak fokus dan tidak mencatat materi.", "", "", "", "Pemanggilan ke ruang BK.", "Wawancara awal."],
    [20, "2026-11-20", "Teman sebaya", "Masjid sekolah", "Perundungan", "sedang", "Dalam asesmen", "Siswa dilaporkan mengejek teman dengan julukan yang merendahkan.", "", "", "", "Pemanggilan siswa yang dilaporkan.", "Konseling individual dan klarifikasi."],
    [7, "2026-11-24", "Siswa datang sendiri", "Ruang BK", "Kepercayaan diri", "rendah", "Baru", "Siswa ingin ikut lomba desain tetapi ragu dengan kemampuannya.", "", "", "", "Konseling awal.", "Konseling individual."],
    [12, "2026-03-10", "Tata tertib/kesiswaan", "Ruang kelas", "Kedisiplinan", "sedang", "Selesai", "Siswa melanggar aturan seragam berulang kali.", "", "Siswa menyampaikan seragam rusak.", "", "Koordinasi dengan wali kelas.", "Selesai setelah bantuan seragam."],
    [16, "2026-04-14", "Siswa datang sendiri", "Ruang BK", "Kesulitan belajar", "rendah", "Selesai", "Siswa kesulitan mengatur waktu belajar menjelang PAT.", "", "", "", "Konseling individual.", "Selesai."],
  ];

  const cases: Case[] = [];
  const notes: CaseNote[] = [];
  caseSeeds.forEach(([si, tgl, sumber, lokasi, kategori, urgensi, status, desk, obs, waw, faktor, awal, rencana, rahasia], i) => {
    const st = students[si]!;
    const counselor = st.kelas.startsWith("XII") ? bk2 : bk1;
    const bidang = KATEGORI.find((k) => k.nama === kategori)!.bidang;
    const c: Case = {
      id: uid(), school_id: school.id, nomor_kasus: `KSS-${tgl.slice(0, 4)}-${String(i + 1).padStart(4, "0")}`,
      student_id: st.id, kelas: st.kelas, tanggal_kejadian: tgl, sumber_informasi: sumber, lokasi, bidang, kategori,
      deskripsi: desk, hasil_observasi: obs, hasil_wawancara: waw, faktor_pendukung: faktor, urgensi,
      tindakan_awal: awal, rencana_tindak_lanjut: rencana,
      jadwal_tindak_lanjut: status === "Selesai" ? null : addDays("2026-11-29", (i % 9) + 1),
      status, rahasia: !!rahasia, indikasi_keselamatan: urgensi === "darurat", lampiran: [], referral_id: null,
      counselor_id: counselor.id, created_by: counselor.id, created_at: ts(tgl, 9), updated_at: ts(tgl, 9),
    };
    cases.push(c);
    notes.push({ id: uid(), case_id: c.id, tanggal: tgl, jenis: "catatan", isi: `Kasus dicatat. Tindakan awal: ${awal}`, status_baru: "Baru", created_by: counselor.id, created_at: ts(tgl, 9) });
    if (status !== "Baru") notes.push({ id: uid(), case_id: c.id, tanggal: addDays(tgl, 2), jenis: "status", isi: `Status diubah menjadi ${status === "Dalam asesmen" ? status : "Dalam asesmen"}.`, status_baru: "Dalam asesmen", created_by: counselor.id, created_at: ts(addDays(tgl, 2), 10) });
    if (["Dalam penanganan", "Monitoring", "Selesai", "Dirujuk"].includes(status)) notes.push({ id: uid(), case_id: c.id, tanggal: addDays(tgl, 5), jenis: "status", isi: `Status diubah menjadi ${status}.`, status_baru: status, created_by: counselor.id, created_at: ts(addDays(tgl, 5), 10) });
  });

  // Rekomendasi: dibuat untuk kasus yang sudah melewati tahap Baru
  const recs: ServiceRecommendation[] = [];
  for (const c of cases.filter((x) => x.status !== "Baru")) {
    const st = students.find((s) => s.id === c.student_id);
    const draft = analyzeCase(c, st, cases);
    const approved = c.status !== "Dalam asesmen";
    recs.push({
      ...draft, id: uid(), status: approved ? "disetujui" : "draf", jenis_terpilih: approved ? draft.jenis_layanan[0]! : null,
      catatan_guru: approved ? "Disetujui setelah ditinjau." : "", reviewed_by: approved ? c.counselor_id : null,
      reviewed_at: approved ? ts(addDays(c.tanggal_kejadian, 3)) : null, created_by: c.counselor_id, created_at: ts(addDays(c.tanggal_kejadian, 2), 11),
    });
  }

  // Pelaksanaan layanan
  const services: CounselingService[] = [];
  const mk = (o: Partial<CounselingService> & Pick<CounselingService, "tanggal" | "jenis_layanan" | "topik" | "sasaran" | "kelas" | "status">): CounselingService => ({
    id: uid(), school_id: school.id, case_id: null, recommendation_id: null, rpl_id: null, program_id: null, program_item_id: null,
    student_ids: [], waktu: "09:00", tujuan: "", ringkasan: "", hasil: "", evaluasi_proses: "", evaluasi_hasil: "", kendala: "", tindak_lanjut: "",
    dokumentasi: [], counselor_id: bk1.id, created_at: ts(o.tanggal), updated_at: ts(o.tanggal), ...o,
  });
  for (const r of recs.filter((x) => x.status === "disetujui")) {
    const c = cases.find((x) => x.id === r.case_id)!;
    const st = students.find((s) => s.id === c.student_id)!;
    const terlaksana = ["Selesai", "Monitoring", "Dirujuk", "Dalam penanganan"].includes(c.status);
    services.push(mk({
      case_id: c.id, recommendation_id: r.id, student_ids: [st.id], tanggal: addDays(c.tanggal_kejadian, 6), jenis_layanan: r.jenis_terpilih!,
      sasaran: st.nama, kelas: st.kelas, topik: `Penanganan ${c.kategori.toLowerCase()}`, tujuan: r.tujuan, status: terlaksana ? "terlaksana" : "direncanakan",
      ringkasan: terlaksana ? "Sesi dilaksanakan sesuai rencana; konseli mengikuti sesi dengan terbuka." : "",
      hasil: terlaksana ? "Konseli mampu mengidentifikasi penyebab masalah dan menyusun rencana tindakan." : "",
      evaluasi_proses: terlaksana ? "Konseli kooperatif dan aktif." : "", evaluasi_hasil: terlaksana ? "Konseli memahami langkah yang akan dilakukan." : "",
      kendala: terlaksana && c.kategori === "Ketidakhadiran" ? "Waktu sesi terbatas karena siswa sering tidak hadir." : "",
      tindak_lanjut: terlaksana ? "Monitoring perkembangan." : "", counselor_id: c.counselor_id,
    }));
  }
  const klasikal: [string, string, string, string][] = [
    ["2026-07-24", "X-1", "Beradaptasi di lingkungan baru", "Penyesuaian diri"],
    ["2026-07-25", "X-2", "Beradaptasi di lingkungan baru", "Penyesuaian diri"],
    ["2026-08-14", "XI-1", "Bijak bermedia digital", "Penggunaan gawai"],
    ["2026-08-21", "XI-2", "Bijak bermedia digital", "Penggunaan gawai"],
    ["2026-09-18", "XII-1", "Merancang masa depan karier", "Perencanaan karier"],
    ["2026-09-19", "XII-2", "Merancang masa depan karier", "Perencanaan karier"],
    ["2026-10-16", "X-1", "Stop perundungan, mulai dari diri sendiri", "Perundungan"],
    ["2026-10-17", "XI-2", "Stop perundungan, mulai dari diri sendiri", "Perundungan"],
    ["2026-11-13", "X-2", "Manajemen waktu efektif", "Keterlambatan"],
  ];
  for (const [tgl, kelas, topik] of klasikal) {
    services.push(mk({ tanggal: tgl, jenis_layanan: "Bimbingan klasikal", sasaran: `Seluruh siswa kelas ${kelas}`, kelas, topik, tujuan: `Siswa memahami materi "${topik}".`, status: "terlaksana", student_ids: students.filter((s) => s.kelas === kelas).map((s) => s.id), ringkasan: "Layanan dilaksanakan dengan diskusi kelompok dan LKPD.", hasil: "Sebagian besar siswa aktif berdiskusi dan mampu menyusun rencana tindakan.", evaluasi_proses: "Siswa antusias.", evaluasi_hasil: "Angket UCA: mayoritas siswa memahami materi.", kendala: tgl === "2026-09-18" ? "Proyektor kelas bermasalah." : "", tindak_lanjut: "Siswa yang membutuhkan dilanjutkan ke konseling individual." }));
  }
  services.push(mk({ tanggal: "2026-10-09", jenis_layanan: "Bimbingan kelompok", sasaran: "8 siswa kelas XII", kelas: "XII-1", topik: "Mengenal minat dan bakat", status: "terlaksana", student_ids: students.filter((s) => s.kelas === "XII-1").map((s) => s.id).slice(0, 6), tujuan: "Siswa mengenali minat dan potensi diri.", ringkasan: "Dinamika kelompok berjalan baik.", hasil: "Siswa menyusun peta minat masing-masing.", evaluasi_proses: "Aktif.", evaluasi_hasil: "Siswa memahami minatnya.", counselor_id: bk2.id }));
  services.push(mk({ tanggal: "2026-12-03", jenis_layanan: "Bimbingan klasikal", sasaran: "Seluruh siswa kelas XI-1", kelas: "XI-1", topik: "Mengenal dan mengelola emosi", status: "direncanakan", tujuan: "Siswa mampu mengenali emosi." }));
  services.push(mk({ tanggal: "2026-12-04", jenis_layanan: "Konseling kelompok", sasaran: "6 siswa", kelas: "XI-2", topik: "Komunikasi asertif", status: "direncanakan", tujuan: "Siswa berlatih komunikasi asertif." }));

  // Jurnal harian otomatis dari layanan terlaksana
  const journals: DailyJournal[] = services.filter((s) => s.status === "terlaksana").map((s) => ({
    id: uid(), school_id: school.id, tanggal: s.tanggal, jenis_kegiatan: s.jenis_layanan,
    sasaran: s.jenis_layanan.startsWith("Konseling") ? `Konseli kelas ${s.kelas}` : s.sasaran,
    topik: s.topik, hasil: s.hasil, tindak_lanjut: s.tindak_lanjut, keterangan: "Terlaksana", service_id: s.id, case_id: s.case_id,
    sumber: "otomatis", counselor_id: s.counselor_id, created_at: s.created_at,
  }));
  journals.push({ id: uid(), school_id: school.id, tanggal: "2026-11-18", jenis_kegiatan: "Rapat koordinasi", sasaran: "Wali kelas X dan XI", topik: "Koordinasi pemantauan kehadiran siswa", hasil: "Disepakati pelaporan kehadiran mingguan", tindak_lanjut: "Rekap kehadiran tiap Jumat", keterangan: "Dukungan sistem", service_id: null, case_id: null, sumber: "manual", counselor_id: bk1.id, created_at: ts("2026-11-18") });

  // Evaluasi & tindak lanjut
  const evaluations: Evaluation[] = [];
  const follow: FollowUp[] = [];
  for (const s of services.filter((x) => x.case_id && x.status === "terlaksana")) {
    const c = cases.find((x) => x.id === s.case_id)!;
    const ket = c.status === "Selesai" ? "tercapai" : c.status === "Monitoring" ? "sebagian" : "belum";
    evaluations.push({
      id: uid(), case_id: c.id, student_id: c.student_id, service_id: s.id, tanggal: addDays(s.tanggal, 7),
      catatan_perkembangan: ket === "tercapai" ? "Perilaku sasaran menunjukkan perubahan positif sesuai indikator." : "Terdapat perubahan namun belum konsisten.",
      hasil_evaluasi: ket === "tercapai" ? "Tujuan layanan tercapai." : "Perlu sesi lanjutan.", ketercapaian: ket,
      umpan_balik_siswa: "Siswa merasa terbantu dengan sesi konseling.",
      indikator: [{ nama: "Indikator utama", nilai: ket === "tercapai" ? 4 : ket === "sebagian" ? 3 : 2 }, { nama: "Komitmen rencana tindakan", nilai: ket === "tercapai" ? 5 : 3 }],
      created_by: c.counselor_id, created_at: ts(addDays(s.tanggal, 7)),
    });
    if (c.status === "Monitoring" && ket === "sebagian") {
      evaluations.push({ id: uid(), case_id: c.id, student_id: c.student_id, service_id: s.id, tanggal: addDays(s.tanggal, 21), catatan_perkembangan: "Perkembangan semakin konsisten.", hasil_evaluasi: "Mendekati tercapai.", ketercapaian: "sebagian", umpan_balik_siswa: "Siswa merasa lebih mampu.", indikator: [{ nama: "Indikator utama", nilai: 4 }, { nama: "Komitmen rencana tindakan", nilai: 4 }], created_by: c.counselor_id, created_at: ts(addDays(s.tanggal, 21)) });
    }
  }
  for (const c of cases.filter((x) => x.jadwal_tindak_lanjut)) {
    follow.push({
      id: uid(), case_id: c.id, student_id: c.student_id, service_id: null, tanggal: c.jadwal_tindak_lanjut!, waktu: "10:00",
      jenis: c.status === "Dirujuk" ? "Koordinasi rujukan" : c.status === "Monitoring" ? "Monitoring perkembangan" : "Sesi lanjutan",
      deskripsi: c.rencana_tindak_lanjut, status: "terjadwal", penanggung_jawab: profiles.find((p) => p.id === c.counselor_id)!.nama, hasil: "",
      terlihat_wali_kelas: !c.rahasia && c.status === "Monitoring", created_by: c.counselor_id, created_at: c.created_at,
    });
  }
  for (const c of cases.filter((x) => x.status === "Selesai").slice(0, 4)) {
    follow.push({ id: uid(), case_id: c.id, student_id: c.student_id, service_id: null, tanggal: addDays(c.tanggal_kejadian, 20), waktu: "10:00", jenis: "Monitoring perkembangan", deskripsi: "Pengecekan akhir perkembangan.", status: "selesai", penanggung_jawab: bk1.nama, hasil: "Perkembangan baik, kasus ditutup.", terlihat_wali_kelas: true, created_by: bk1.id, created_at: c.created_at });
  }

  const needs: NeedsAssessment[] = [
    { id: uid(), school_id: school.id, judul: "AKPD Kelas X Awal Tahun", instrumen: "AKPD", kelas: "X-1", tanggal: "2026-07-17", tahun_ajaran: "2026/2027", semester: "Ganjil", jumlah_responden: 34, hasil: [{ bidang: "Belajar", kebutuhan: "Motivasi belajar", persentase: 62 }, { bidang: "Sosial", kebutuhan: "Penyesuaian diri", persentase: 55 }, { bidang: "Pribadi", kebutuhan: "Kepercayaan diri", persentase: 41 }], catatan: "Data fiktif hasil AKPD.", created_by: bk1.id, created_at: ts("2026-07-17") },
    { id: uid(), school_id: school.id, judul: "AKPD Kelas XI", instrumen: "AKPD", kelas: "XI-1", tanggal: "2026-07-18", tahun_ajaran: "2026/2027", semester: "Ganjil", jumlah_responden: 33, hasil: [{ bidang: "Pribadi", kebutuhan: "Penggunaan gawai", persentase: 58 }, { bidang: "Pribadi", kebutuhan: "Manajemen emosi", persentase: 44 }, { bidang: "Belajar", kebutuhan: "Kesulitan belajar", persentase: 39 }], catatan: "", created_by: bk1.id, created_at: ts("2026-07-18") },
    { id: uid(), school_id: school.id, judul: "ITP Kelas XII", instrumen: "Inventori Tugas Perkembangan (ITP)", kelas: "XII-1", tanggal: "2026-07-19", tahun_ajaran: "2026/2027", semester: "Ganjil", jumlah_responden: 32, hasil: [{ bidang: "Karier", kebutuhan: "Perencanaan karier", persentase: 71 }, { bidang: "Belajar", kebutuhan: "Motivasi belajar", persentase: 37 }], catatan: "", created_by: bk2.id, created_at: ts("2026-07-19") },
  ];

  const referrals: Referral[] = [
    { id: uid(), student_id: students[14]!.id, dari_user_id: wk2.id, tanggal: "2026-08-24", alasan: "Siswa tidak mengumpulkan tugas di beberapa mata pelajaran.", bidang: "Belajar", status: "diterima", case_id: cases[5]!.id, tanggapan: "Diterima dan ditangani guru BK.", created_at: ts("2026-08-24") },
    { id: uid(), student_id: students[5]!.id, dari_user_id: wk1.id, tanggal: "2026-11-25", alasan: "Siswa tampak sering menyendiri dalam dua minggu terakhir.", bidang: "Sosial", status: "menunggu", case_id: null, tanggapan: "", created_at: ts("2026-11-25") },
  ];
  cases[5]!.referral_id = referrals[0]!.id;

  const base: DB = {
    schools: [school], profiles, students, cases, case_notes: notes, needs_assessments: needs, service_recommendations: recs,
    counseling_services: services, annual_programs: [], semester_programs: [], rpl_documents: [], daily_journals: journals,
    evaluations, follow_ups: follow, reports: [], calendar_events: [], documents: [], referrals, audit_logs: [],
  };

  // Program tahunan & semester (dihasilkan generator dari data di atas, lalu disahkan)
  const tahunan = generateProgram(base, school, { jenis: "tahunan", tahun_ajaran: "2026/2027", user_id: bk1.id });
  tahunan.status = "disahkan"; tahunan.disahkan_oleh = kepsek.id; tahunan.disahkan_at = ts("2026-07-14");
  const semester = generateProgram(base, school, { jenis: "semester", tahun_ajaran: "2026/2027", semester: "Ganjil", user_id: bk1.id });
  semester.annual_program_id = tahunan.id; semester.status = "disahkan"; semester.disahkan_oleh = kepsek.id; semester.disahkan_at = ts("2026-07-15");
  base.annual_programs.push(tahunan);
  base.semester_programs.push(semester);

  // RPL contoh
  const r1 = generateRPL({ jenis: "klasikal", school, user_id: bk1.id, kategori: "Perundungan", bidang: "Sosial", komponen: "Layanan Dasar", topik: "Stop perundungan, mulai dari diri sendiri", sasaran: "Siswa kelas X-1", program_id: tahunan.id, program_item: tahunan.items.find((i) => i.topik.includes("perundungan")) ?? null });
  r1.status = "final";
  const caseBully = cases[8]!;
  const r2 = generateRPL({ jenis: "konseling_individual", school, user_id: bk1.id, case: caseBully, student: students.find((s) => s.id === caseBully.student_id), recommendation: recs.find((r) => r.case_id === caseBully.id) });
  const r3 = generateRPL({ jenis: "kelompok", school, user_id: bk2.id, kategori: "Perencanaan karier", bidang: "Karier", komponen: "Peminatan dan Perencanaan Individual", topik: "Mengenal minat dan bakat", sasaran: "8 siswa kelas XII" });
  base.rpl_documents.push(r1, r2, r3);
  const klasikalPerundungan = services.find((s) => s.topik.startsWith("Stop perundungan"));
  if (klasikalPerundungan) klasikalPerundungan.rpl_id = r1.id;
  const svcBully = services.find((s) => s.case_id === caseBully.id);
  if (svcBully) svcBully.rpl_id = r2.id;

  // Agenda kalender dari program
  const events: CalendarEvent[] = [
    { id: uid(), school_id: school.id, judul: "Bimbingan klasikal: Mengenal dan mengelola emosi (XI-1)", jenis: "klasikal", tanggal: "2026-12-03", waktu_mulai: "08:00", waktu_selesai: "08:45", lokasi: "Kelas XI-1", deskripsi: "", ref_type: "service", ref_id: services[services.length - 2]!.id, pengingat_menit: 60, created_by: bk1.id, created_at: ts("2026-11-20") },
    { id: uid(), school_id: school.id, judul: "Konferensi kasus perundungan", jenis: "lainnya", tanggal: "2026-12-01", waktu_mulai: "13:00", waktu_selesai: "14:30", lokasi: "Ruang rapat", deskripsi: "Bersama TPPK, wali kelas, dan orang tua.", ref_type: "case", ref_id: caseBully.id, pengingat_menit: 120, created_by: bk1.id, created_at: ts("2026-11-25") },
    { id: uid(), school_id: school.id, judul: "Evaluasi program semester ganjil", jenis: "program", tanggal: "2026-12-14", waktu_mulai: "09:00", waktu_selesai: "11:00", lokasi: "Ruang BK", deskripsi: "", ref_type: "program", ref_id: semester.id, pengingat_menit: 1440, created_by: bk1.id, created_at: ts("2026-11-25") },
  ];
  base.calendar_events = events;

  // Laporan contoh
  const lapBulanan = generateReport(base, school, { jenis: "bulanan", mulai: "2026-10-01", selesai: "2026-10-31", agregat: true, user_id: bk1.id });
  lapBulanan.status = "disahkan";
  const lapRekap = generateReport(base, school, { jenis: "rekap_masalah", mulai: "2026-07-01", selesai: "2026-11-30", agregat: true, user_id: bk1.id });
  base.reports.push(lapBulanan, lapRekap);

  base.audit_logs.push({ id: uid(), user_id: admin.id, user_nama: admin.nama, role: "admin", aksi: "seed", tabel: "-", record_id: null, ringkasan: "Basis data demo diisi dengan data fiktif.", created_at: ts("2026-07-01") });
  return base;
}

export const SEED_INFO = { siswa: 36, kasus: 26 };
export type { JenisLayanan };
