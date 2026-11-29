import type { Bidang, JenisLayanan, Komponen } from "../data/types";

/**
 * Basis pengetahuan rule-based untuk analisis kebutuhan dan rekomendasi.
 * Isinya adalah alternatif layanan yang lazim dalam praktik BK komprehensif,
 * bukan diagnosis. Guru BK dapat menyesuaikan setiap draf yang dihasilkan.
 */
export interface KategoriKB {
  kebutuhan: string[];
  komponen: Komponen;
  layanan: JenisLayanan[];
  tujuan: string;
  strategi: string[];
  pihak: string[];
  indikator: string[];
  topik: string[]; // topik layanan dasar/pencegahan
  materi: string[]; // poin materi untuk RPL
  teknik: string;
}

export const KB: Record<string, KategoriKB> = {
  Kedisiplinan: {
    kebutuhan: ["Memahami dan menginternalisasi aturan sekolah", "Mengembangkan kontrol diri dan tanggung jawab", "Memiliki strategi mengelola waktu dan perilaku"],
    komponen: "Layanan Responsif",
    layanan: ["Konseling individual", "Bimbingan kelompok", "Konsultasi"],
    tujuan: "Siswa mampu memahami konsekuensi perilaku, menyusun komitmen perubahan, dan menunjukkan perilaku disiplin secara konsisten.",
    strategi: ["Konseling individual dengan pendekatan realitas (WDEP)", "Kontrak perilaku yang disepakati bersama siswa", "Konsultasi dengan wali kelas untuk penguatan positif"],
    pihak: ["Wali kelas", "Orang tua/wali", "Guru mata pelajaran"],
    indikator: ["Jumlah pelanggaran tata tertib menurun", "Siswa mampu menyebutkan komitmen perubahan", "Wali kelas melaporkan perubahan perilaku positif"],
    topik: ["Disiplin sebagai kunci sukses", "Mengenal tata tertib dan maknanya"],
    materi: ["Pengertian disiplin diri", "Manfaat disiplin bagi diri dan lingkungan", "Strategi membangun kebiasaan disiplin", "Menyusun komitmen pribadi"],
    teknik: "Diskusi, refleksi diri, kontrak perilaku",
  },
  Keterlambatan: {
    kebutuhan: ["Manajemen waktu pagi hari", "Mengidentifikasi penyebab keterlambatan", "Membangun rutinitas yang konsisten"],
    komponen: "Layanan Responsif",
    layanan: ["Konseling individual", "Bimbingan kelompok", "Konsultasi"],
    tujuan: "Siswa mampu mengidentifikasi penyebab keterlambatan dan menerapkan jadwal harian sehingga hadir tepat waktu.",
    strategi: ["Konseling individual untuk menggali penyebab", "Self-monitoring jadwal harian", "Konsultasi dengan orang tua tentang rutinitas pagi"],
    pihak: ["Wali kelas", "Orang tua/wali", "Petugas piket"],
    indikator: ["Frekuensi terlambat per bulan menurun", "Siswa memiliki jadwal harian tertulis", "Catatan piket menunjukkan kehadiran tepat waktu"],
    topik: ["Manajemen waktu efektif", "Menyusun rutinitas harian"],
    materi: ["Mengenali pencuri waktu", "Teknik prioritas (penting-mendesak)", "Menyusun jadwal harian", "Evaluasi diri mingguan"],
    teknik: "Diskusi, simulasi jadwal, self-monitoring",
  },
  Ketidakhadiran: {
    kebutuhan: ["Mengidentifikasi hambatan kehadiran", "Motivasi untuk hadir dan mengikuti pembelajaran", "Dukungan keluarga terhadap kehadiran"],
    komponen: "Layanan Responsif",
    layanan: ["Konseling individual", "Konsultasi", "Kolaborasi", "Kunjungan rumah"],
    tujuan: "Siswa dan keluarga memahami pentingnya kehadiran dan menyepakati langkah agar kehadiran siswa meningkat.",
    strategi: ["Konseling individual untuk mengidentifikasi hambatan", "Konsultasi dan kolaborasi dengan orang tua/wali", "Kunjungan rumah apabila diperlukan sesuai prosedur sekolah"],
    pihak: ["Wali kelas", "Orang tua/wali", "Wakil kepala sekolah bidang kesiswaan"],
    indikator: ["Persentase kehadiran meningkat", "Hambatan kehadiran teridentifikasi dan ditangani", "Komunikasi rutin dengan orang tua terjalin"],
    topik: ["Pentingnya kehadiran di sekolah"],
    materi: ["Dampak ketidakhadiran terhadap belajar", "Mengenali hambatan diri", "Menyusun rencana kehadiran"],
    teknik: "Wawancara konseling, problem solving",
  },
  "Motivasi belajar": {
    kebutuhan: ["Menemukan tujuan dan makna belajar", "Strategi belajar yang efektif", "Penguatan rasa mampu (self-efficacy) akademik"],
    komponen: "Layanan Responsif",
    layanan: ["Konseling individual", "Bimbingan kelompok", "Bimbingan klasikal"],
    tujuan: "Siswa mampu merumuskan tujuan belajar pribadi dan menerapkan strategi belajar yang meningkatkan keterlibatan dalam pembelajaran.",
    strategi: ["Konseling individual pendekatan solution-focused", "Bimbingan kelompok tentang goal setting", "Kolaborasi dengan guru mata pelajaran"],
    pihak: ["Wali kelas", "Guru mata pelajaran", "Orang tua/wali"],
    indikator: ["Siswa memiliki tujuan belajar tertulis", "Pengumpulan tugas meningkat", "Keterlibatan di kelas meningkat menurut guru mapel"],
    topik: ["Menemukan motivasi belajar", "Goal setting untuk pelajar"],
    materi: ["Motivasi intrinsik dan ekstrinsik", "Menetapkan tujuan SMART", "Strategi belajar aktif", "Mengelola rasa bosan dan menunda"],
    teknik: "Diskusi kelompok, goal setting, refleksi",
  },
  "Kesulitan belajar": {
    kebutuhan: ["Mengidentifikasi gaya dan hambatan belajar", "Keterampilan belajar (membaca, mencatat, mengulang)", "Dukungan akademik dari guru"],
    komponen: "Layanan Responsif",
    layanan: ["Konseling individual", "Konsultasi", "Kolaborasi", "Alih tangan kasus"],
    tujuan: "Siswa mengenali hambatan belajarnya dan memperoleh strategi serta dukungan belajar yang sesuai.",
    strategi: ["Asesmen gaya belajar sederhana", "Bimbingan keterampilan belajar", "Kolaborasi dengan guru mapel untuk remedial", "Rujukan ke psikolog bila ada indikasi hambatan belajar spesifik"],
    pihak: ["Guru mata pelajaran", "Wali kelas", "Orang tua/wali", "Psikolog (bila perlu)"],
    indikator: ["Siswa menerapkan minimal satu strategi belajar baru", "Nilai atau ketuntasan tugas meningkat", "Siswa melaporkan kemudahan memahami materi"],
    topik: ["Cara belajar efektif", "Teknik mencatat dan mengingat"],
    materi: ["Mengenal gaya belajar", "Teknik mencatat (Cornell, peta pikiran)", "Teknik mengulang terjadwal", "Meminta bantuan secara tepat"],
    teknik: "Demonstrasi, latihan, diskusi",
  },
  "Konflik teman sebaya": {
    kebutuhan: ["Keterampilan komunikasi asertif", "Resolusi konflik secara damai", "Empati dan memahami sudut pandang orang lain"],
    komponen: "Layanan Responsif",
    layanan: ["Konseling individual", "Konseling kelompok", "Bimbingan kelompok"],
    tujuan: "Siswa mampu menyelesaikan konflik dengan komunikasi asertif dan membangun kembali hubungan yang sehat dengan teman.",
    strategi: ["Konseling individual pada masing-masing pihak", "Mediasi teman sebaya yang difasilitasi guru BK", "Bimbingan kelompok keterampilan sosial"],
    pihak: ["Wali kelas", "Pihak yang berkonflik", "Orang tua/wali bila perlu"],
    indikator: ["Konflik tidak berulang dalam periode monitoring", "Siswa mampu menyampaikan perasaan secara asertif", "Hubungan pertemanan membaik menurut pengamatan wali kelas"],
    topik: ["Komunikasi asertif", "Mengelola konflik dengan bijak"],
    materi: ["Jenis gaya komunikasi", "Langkah resolusi konflik", "Mendengar aktif", "Latihan kalimat 'saya'"],
    teknik: "Role play, diskusi, mediasi",
  },
  Perundungan: {
    kebutuhan: ["Rasa aman dan perlindungan bagi korban", "Pemahaman dampak perundungan bagi pelaku", "Lingkungan kelas yang suportif"],
    komponen: "Layanan Responsif",
    layanan: ["Konseling individual", "Konferensi kasus", "Konsultasi", "Kolaborasi", "Bimbingan klasikal"],
    tujuan: "Menghentikan perundungan, memulihkan rasa aman siswa, dan membangun iklim kelas yang menghargai perbedaan.",
    strategi: ["Penanganan sesuai prosedur pencegahan dan penanganan kekerasan di satuan pendidikan (TPPK)", "Konseling individual terpisah untuk korban dan pelaku", "Konferensi kasus dengan wali kelas, kesiswaan, dan orang tua", "Bimbingan klasikal anti-perundungan"],
    pihak: ["Tim Pencegahan dan Penanganan Kekerasan (TPPK)", "Wali kelas", "Orang tua/wali", "Wakil kepala sekolah bidang kesiswaan"],
    indikator: ["Tidak ada laporan perundungan berulang", "Korban melaporkan merasa aman", "Pelaku menunjukkan pemahaman dan perubahan perilaku"],
    topik: ["Stop perundungan, mulai dari diri sendiri", "Menjadi bystander yang peduli"],
    materi: ["Bentuk-bentuk perundungan", "Dampak bagi korban, pelaku, dan saksi", "Cara melapor dan menolong", "Membangun budaya saling menghargai"],
    teknik: "Diskusi kasus, video, kampanye kelas",
  },
  "Penyesuaian diri": {
    kebutuhan: ["Adaptasi dengan lingkungan baru", "Membangun relasi sosial", "Mengenali dukungan yang tersedia di sekolah"],
    komponen: "Layanan Responsif",
    layanan: ["Konseling individual", "Bimbingan kelompok", "Bimbingan klasikal"],
    tujuan: "Siswa mampu beradaptasi dengan lingkungan sekolah dan memiliki relasi sosial yang mendukung.",
    strategi: ["Konseling individual", "Bimbingan kelompok keterampilan sosial", "Program teman sebaya (buddy)"],
    pihak: ["Wali kelas", "Teman sebaya pendamping", "Orang tua/wali"],
    indikator: ["Siswa memiliki minimal satu teman dekat", "Siswa aktif dalam kegiatan kelas", "Siswa melaporkan rasa nyaman di sekolah"],
    topik: ["Beradaptasi di lingkungan baru", "Membangun pertemanan sehat"],
    materi: ["Tahapan penyesuaian diri", "Memulai percakapan", "Mengenali layanan dukungan sekolah"],
    teknik: "Diskusi, permainan kelompok, refleksi",
  },
  "Manajemen emosi": {
    kebutuhan: ["Mengenali dan menamai emosi", "Strategi regulasi emosi yang sehat", "Ekspresi emosi secara tepat"],
    komponen: "Layanan Responsif",
    layanan: ["Konseling individual", "Konseling kelompok", "Bimbingan kelompok"],
    tujuan: "Siswa mampu mengenali pemicu emosi dan menerapkan strategi regulasi emosi yang sehat.",
    strategi: ["Konseling individual pendekatan kognitif-perilaku (CBT) sederhana", "Latihan relaksasi dan pernapasan", "Jurnal emosi harian"],
    pihak: ["Wali kelas", "Orang tua/wali"],
    indikator: ["Frekuensi ledakan emosi menurun", "Siswa mampu menyebutkan dan mempraktikkan strategi regulasi", "Siswa rutin mengisi jurnal emosi"],
    topik: ["Mengenal dan mengelola emosi", "Teknik menenangkan diri"],
    materi: ["Jenis-jenis emosi", "Mengenali pemicu", "Teknik STOP dan pernapasan 4-7-8", "Mengekspresikan emosi secara asertif"],
    teknik: "Psikoedukasi, latihan relaksasi, jurnal",
  },
  "Kepercayaan diri": {
    kebutuhan: ["Mengenali kekuatan diri", "Mengubah pikiran negatif tentang diri", "Keberanian tampil dan berpendapat"],
    komponen: "Layanan Responsif",
    layanan: ["Konseling individual", "Bimbingan kelompok", "Konseling kelompok"],
    tujuan: "Siswa mampu mengenali kekuatan diri dan menunjukkan keberanian berpartisipasi dalam kegiatan kelas.",
    strategi: ["Konseling individual dengan teknik reframing", "Bimbingan kelompok pengembangan diri", "Penugasan bertahap untuk tampil"],
    pihak: ["Wali kelas", "Guru mata pelajaran"],
    indikator: ["Siswa mampu menyebutkan minimal tiga kekuatan diri", "Frekuensi berpendapat di kelas meningkat", "Siswa melaporkan peningkatan rasa percaya diri"],
    topik: ["Aku berharga: mengenali kekuatan diri", "Berani berbicara di depan umum"],
    materi: ["Konsep diri dan harga diri", "Mengenali kekuatan dan prestasi kecil", "Menantang pikiran negatif", "Latihan presentasi singkat"],
    teknik: "Diskusi, refleksi, latihan bertahap",
  },
  "Penggunaan gawai": {
    kebutuhan: ["Pengelolaan waktu layar", "Literasi digital dan keamanan daring", "Aktivitas alternatif yang bermakna"],
    komponen: "Layanan Responsif",
    layanan: ["Konseling individual", "Bimbingan klasikal", "Konsultasi", "Layanan melalui media"],
    tujuan: "Siswa mampu mengatur penggunaan gawai secara sehat dan bertanggung jawab.",
    strategi: ["Konseling individual dan self-monitoring waktu layar", "Bimbingan klasikal literasi digital", "Konsultasi dengan orang tua tentang kesepakatan penggunaan gawai"],
    pihak: ["Orang tua/wali", "Wali kelas"],
    indikator: ["Waktu layar harian menurun sesuai target siswa", "Siswa memiliki kesepakatan penggunaan gawai", "Gangguan gawai di kelas menurun"],
    topik: ["Bijak bermedia digital", "Detoks digital"],
    materi: ["Dampak penggunaan gawai berlebihan", "Keamanan dan etika digital", "Teknik mengatur waktu layar", "Aktivitas alternatif"],
    teknik: "Diskusi, self-monitoring, studi kasus",
  },
  "Perencanaan karier": {
    kebutuhan: ["Pemahaman minat dan bakat", "Informasi studi lanjut dan dunia kerja", "Keterampilan mengambil keputusan karier"],
    komponen: "Peminatan dan Perencanaan Individual",
    layanan: ["Konseling individual", "Bimbingan kelompok", "Bimbingan klasikal", "Layanan melalui media"],
    tujuan: "Siswa mampu memahami minat dan potensinya serta menyusun rencana karier atau studi lanjut yang realistis.",
    strategi: ["Asesmen minat dan bakat", "Konseling perencanaan individual", "Bimbingan kelompok eksplorasi karier", "Kolaborasi dengan alumni dan dunia kerja"],
    pihak: ["Orang tua/wali", "Wali kelas", "Alumni", "Perguruan tinggi/dunia kerja"],
    indikator: ["Siswa memiliki rencana karier tertulis", "Siswa mengetahui minimal tiga pilihan studi/karier", "Pilihan selaras dengan minat dan potensi"],
    topik: ["Mengenal minat dan bakat", "Merancang masa depan karier"],
    materi: ["Teori pilihan karier sederhana", "Mengenali minat (RIASEC)", "Informasi studi lanjut", "Menyusun rencana karier"],
    teknik: "Asesmen, diskusi, eksplorasi informasi",
  },
  "Permasalahan keluarga": {
    kebutuhan: ["Dukungan emosional", "Strategi koping yang sehat", "Komunikasi dengan keluarga"],
    komponen: "Layanan Responsif",
    layanan: ["Konseling individual", "Konsultasi", "Kunjungan rumah", "Alih tangan kasus"],
    tujuan: "Siswa memperoleh dukungan emosional dan strategi koping sehingga tetap dapat mengikuti kegiatan belajar dengan baik.",
    strategi: ["Konseling individual yang menjaga kerahasiaan", "Konsultasi dengan orang tua/wali bila disetujui siswa dan sesuai prosedur", "Rujukan ke layanan profesional bila diperlukan"],
    pihak: ["Orang tua/wali", "Wali kelas (terbatas sesuai kebutuhan)", "Psikolog/layanan perlindungan anak bila perlu"],
    indikator: ["Siswa melaporkan memiliki strategi koping", "Konsentrasi dan kehadiran belajar stabil", "Siswa mengetahui sumber dukungan"],
    topik: ["Mengelola stres", "Komunikasi efektif dalam keluarga"],
    materi: ["Mengenali sumber stres", "Strategi koping sehat", "Sumber dukungan di sekolah dan masyarakat"],
    teknik: "Konseling, psikoedukasi",
  },
  "Permasalahan lainnya": {
    kebutuhan: ["Identifikasi masalah lebih lanjut", "Dukungan sesuai kebutuhan siswa"],
    komponen: "Layanan Responsif",
    layanan: ["Konseling individual", "Konsultasi"],
    tujuan: "Masalah siswa teridentifikasi dengan jelas dan siswa memperoleh layanan yang sesuai.",
    strategi: ["Wawancara konseling lanjutan", "Konsultasi dengan pihak terkait"],
    pihak: ["Wali kelas", "Orang tua/wali"],
    indikator: ["Masalah teridentifikasi", "Rencana layanan tersusun dan dijalankan"],
    topik: ["Mengenal diri"],
    materi: ["Mengenali masalah diri", "Mencari bantuan"],
    teknik: "Wawancara, diskusi",
  },
};

export const KOMPONEN_BIDANG_DEFAULT: Record<Bidang, Komponen> = {
  Pribadi: "Layanan Responsif",
  Sosial: "Layanan Responsif",
  Belajar: "Layanan Responsif",
  Karier: "Peminatan dan Perencanaan Individual",
};

/**
 * Kata kunci indikasi ancaman keselamatan. Bila ditemukan, sistem hanya
 * memberi PERINGATAN agar segera ditinjau guru BK berwenang; sistem tidak
 * mengambil keputusan apa pun.
 */
export const SAFETY_KEYWORDS = [
  "bunuh diri", "mengakhiri hidup", "ingin mati", "tidak ingin hidup", "menyakiti diri", "melukai diri",
  "self-harm", "self harm", "menyayat", "overdosis", "kekerasan fisik", "dipukul", "dianiaya", "penganiayaan",
  "pelecehan", "kekerasan seksual", "ancaman", "mengancam", "senjata tajam", "pisau", "kabur dari rumah",
  "diusir", "penelantaran", "eksploitasi",
];

export const FUNGSI_LAYANAN = ["Pemahaman", "Pencegahan", "Pengentasan", "Pemeliharaan dan pengembangan", "Advokasi"];
