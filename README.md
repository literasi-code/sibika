# SIBIKA — Sistem Informasi Bimbingan dan Konseling Adaptif

> **Catat, Analisis, Rencanakan, Layani, dan Evaluasi.**

SIBIKA adalah aplikasi web administrasi Bimbingan dan Konseling (BK) untuk sekolah. Aplikasi ini menghubungkan seluruh alur kerja guru BK:

```
Catatan kasus → Analisis kebutuhan → Draf rekomendasi layanan → Validasi guru BK → RPL
   → Pelaksanaan layanan → Hasil & evaluasi → Jurnal harian / Laporan → Monitoring
   → Data agregat → Program BK periode berikutnya
```

Seluruh data pada repositori ini **fiktif** (sekolah, siswa, guru, dan peristiwa rekaan).

---

## 1. Menjalankan secara lokal (mode demo)

Kebutuhan: Node.js 20 atau lebih baru.

```bash
npm install
cp .env.example .env.local     # NEXT_PUBLIC_DATA_MODE=demo sudah menjadi bawaan
npm run dev                    # buka http://localhost:3000
```

Mode demo menyimpan data di browser (localStorage untuk tabel, IndexedDB untuk lampiran). Data fiktif dimuat otomatis saat pertama dibuka, dan dapat dikembalikan dari **Pengaturan → Backup & restore → Reset data demo**.

### Akun demo

Semua akun memakai kata sandi `sibika123`.

| Peran | Email | Yang dapat diakses |
|---|---|---|
| Guru BK | `guru.bk@sibika.test` | Seluruh modul BK, termasuk kasus rahasia miliknya |
| Guru BK 2 | `guru.bk2@sibika.test` | Seluruh modul BK, tetapi tidak dapat membuka kasus rahasia guru BK lain |
| Kepala sekolah | `kepsek@sibika.test` | Dashboard agregat, program (mengesahkan), RPL, laporan agregat, kalender, arsip non-rahasia |
| Administrator | `admin@sibika.test` | Data siswa (tanpa data sensitif), akun pengguna, pengaturan sekolah, audit log, backup. **Tidak** dapat membuka kasus |
| Wali kelas X-1, XI-1, XII-1 | `walikelas.x1@sibika.test` dan seterusnya | Siswa kelas binaannya (data tersamar), rujukan ke guru BK, tindak lanjut yang dibagikan |

### Perintah lain

```bash
npm run lint      # pemeriksaan TypeScript (tsc --noEmit)
npm test          # 24 uji alur kerja dan hak akses (Vitest)
npm run build     # build produksi Next.js
npm run seed:sql  # membuat ulang supabase/seed.sql dari data fiktif
npm run test:db   # uji skema, RLS, dan enkripsi pada PostgreSQL lokal (lihat bagian 4)
```

---

## 2. Arsitektur

| Lapisan | Teknologi |
|---|---|
| Antarmuka | Next.js 15 (App Router), React 19, Tailwind CSS, komponen gaya shadcn/ui (Radix), Lucide, Recharts |
| Dokumen | Satu model dokumen netral (`lib/export/doc.ts`) untuk preview A4, cetak, Word (`docx`), PDF (`jsPDF`), Excel (`SheetJS`) |
| Data | `NEXT_PUBLIC_DATA_MODE=demo` (browser) atau `supabase` (PostgreSQL, Auth, Storage privat) |
| Mesin rule-based | `lib/engine/`: analisis kasus, deteksi indikasi keselamatan, rekomendasi, generator program, RPL, dan laporan |
| AI (opsional) | `app/api/ai/route.ts` di server, dengan anonimisasi dua lapis. Tanpa kunci API, asisten memakai rule-based |

Struktur folder utama:

```
app/(app)/…            halaman modul (dashboard, siswa, kasus, analisis, rekomendasi, layanan,
                       program-tahunan, program-semester, rpl, jurnal, monev, laporan,
                       kalender, arsip, rujukan, pengaturan)
app/api/ai             endpoint asisten AI (server)
app/api/admin/users    undangan pengguna via service role (server, mode supabase)
lib/data/types.ts      model domain, nama kolom identik dengan tabel PostgreSQL
lib/data/repo.ts       Repo: satu-satunya jalur perubahan data (izin, validasi, audit, keterhubungan modul)
lib/auth/permissions   matriks RBAC
lib/engine/            mesin rule-based
lib/supabase/          klien, server, dan adapter Supabase
supabase/migrations    skema SQL, RLS, enkripsi, audit
supabase/seed.sql      data fiktif untuk pengembangan
tests/                 uji Vitest
```

Semua perubahan data melewati `Repo`. Repo memeriksa izin, memvalidasi input, mencatat audit, lalu menyebarkan perubahan ke modul terkait. Contohnya:

- Layanan berstatus *terlaksana* otomatis masuk jurnal harian.
- Persetujuan rekomendasi mengubah status kasus.
- RPL hanya dapat dibuat dari rekomendasi yang sudah disetujui guru BK.

Di mode Supabase, RLS di basis data menegakkan aturan yang sama sekali lagi, sehingga pemeriksaan tidak hanya bergantung pada antarmuka.

---

## 3. Keamanan dan perlindungan data anak

| Kontrol | Implementasi |
|---|---|
| RBAC | `lib/auth/permissions.ts` (antarmuka dan Repo), ditegakkan ulang oleh RLS di `001_schema.sql` |
| Kasus rahasia | Hanya konselor penanggung jawab yang dapat membuka dan mengubahnya |
| Kepala sekolah | Hanya melihat data agregat (view `cases_agregat`, tanpa identitas atau isi konseling) |
| Wali kelas | Hanya melihat siswa kelas binaannya. NISN disamarkan, catatan sensitif tidak terlihat, dan tindak lanjut hanya yang dibagikan guru BK |
| Enkripsi kolom | Kolom naratif kasus, catatan kasus, dan catatan pendukung siswa dienkripsi AES-256 (pgcrypto) oleh trigger. Teks biasa tidak disimpan |
| Kata sandi | Mode Supabase memakai Supabase Auth (bcrypt). Mode demo memakai PBKDF2-SHA256 dengan 120.000 iterasi |
| Sesi | Logout otomatis setelah tidak aktif (bawaan 30 menit, dapat diatur di Pengaturan) |
| Audit log | Mode Supabase: trigger mencatat setiap create/update/delete, ditambah peristiwa klien (membuka kasus, ekspor, login, impor). Log tidak dapat diubah atau dihapus dari aplikasi dan tidak menyimpan isi kasus |
| Lampiran | Bucket privat `dokumen-bk` dengan URL bertanda tangan. Batas 5 MB; tipe yang diizinkan PDF, JPG, PNG, DOCX, XLSX |
| Retensi | Kasus selesai/dirujuk yang melewati masa retensi dapat dihapus (`purge_retention()` / Pengaturan) |
| Penghapusan | Setiap penghapusan meminta konfirmasi |
| Impor siswa dari berkas rekap kelas | Menu Data Siswa → Impor Excel menerima template SIBIKA atau berkas rekap kelas sekolah (kolom NO, NAMA SISWA, JK dan tulisan "KELAS : 7.2"). Dari berkas rekap hanya nama, L/P, dan kelas yang diambil; nilai diabaikan. Siswa baru mendapat NIS sementara (TMP-...) yang perlu dilengkapi; nama + kelas yang sudah ada dilewati. Berkas dibaca di peramban, tidak diunggah ke server. Data siswa asli jangan dimasukkan ke repositori atau seed |
| Backup/restore | Ekspor/impor JSON oleh admin (mode demo). Di produksi, gunakan backup terjadwal Supabase |
| Header keamanan | `next.config.mjs` (X-Frame-Options, X-Content-Type-Options, Referrer-Policy, Permissions-Policy) |

### Prinsip rekomendasi dan AI

- Rekomendasi layanan **hanya draf** pendukung keputusan. Guru BK wajib meninjau, mengedit, menyetujui, atau menolaknya. Menolak wajib disertai alasan.
- Mesin tidak mengarang hasil wawancara, diagnosis, maupun perkembangan siswa. Data yang belum dicatat ditulis "(belum dicatat)".
- Indikasi ancaman keselamatan (kata kunci atau urgensi darurat) memunculkan peringatan agar segera ditangani sesuai prosedur perlindungan anak.
- Tidak ada skor otomatis untuk melabeli kepribadian atau menentukan hukuman. Indikator monev diisi guru BK pada skala yang ditetapkan guru.
- Asisten AI hanya untuk guru BK. Sebelum dikirim:
  - nama, NIS/NISN, email, dan nomor telepon dianonimkan di klien dan sekali lagi di server;
  - hasil observasi/wawancara tidak pernah dikirim;
  - pengguna harus mencentang persetujuan.
- Kunci API hanya dibaca di server (`ANTHROPIC_API_KEY`). Pada mode demo, AI eksternal nonaktif kecuali `AI_ALLOW_DEMO=true`.

---

## 4. Menyiapkan Supabase (produksi)

1. Buat proyek di Supabase (region terdekat, misalnya Singapore). Simpan kata sandi database.
2. **SQL Editor** → jalankan `supabase/migrations/001_schema.sql`.
3. **Authentication → Users → Add user → Create new user**: buat akun administrator (email + kata sandi, centang *Auto Confirm User*).
4. **SQL Editor** → jalankan `supabase/setup-sekolah.sql` setelah mengganti `GANTI_EMAIL_ADMIN` dan `GANTI_NAMA_SEKOLAH`. Skrip ini membuat kunci enkripsi, profil sekolah, dan profil admin. Aman dijalankan ulang.
   Kunci enkripsi tersimpan di `private.app_secrets`. Salin nilainya ke tempat aman, karena **kehilangan kunci berarti data terenkripsi tidak dapat dibaca**:
   ```sql
   select value from private.app_secrets where name = 'enc_key';
   ```
   Disarankan: pindahkan kunci ke **Supabase Vault**, lalu ubah `private.enc_key()` agar membaca `vault.decrypted_secrets`.
5. **Authentication → Sign In / Providers → Email**: nonaktifkan *Allow new users to sign up*, karena akun dibuat oleh admin. Di **Authentication → URL Configuration**, isi *Site URL* dengan alamat aplikasi.
6. Isi variabel lingkungan Vercel (atau `.env.local`), lalu deploy ulang:
   ```
   NEXT_PUBLIC_DATA_MODE=supabase
   NEXT_PUBLIC_SUPABASE_URL=...
   NEXT_PUBLIC_SUPABASE_ANON_KEY=...
   SUPABASE_SERVICE_ROLE_KEY=...      # hanya server
   ANTHROPIC_API_KEY=...              # opsional
   ```
7. Masuk sebagai admin, lalu isi data dari aplikasi:
   - **Data Siswa → Impor Excel** (template SIBIKA atau berkas rekap kelas);
   - **Pengaturan → Akun pengguna → Impor data guru**. Baris tanpa email mendapat email masuk `nama.depan@<domain>`. Akun langsung aktif dengan **kata sandi sementara** yang ditampilkan sekali (dapat diunduh .xlsx). Tidak ada email undangan yang dikirim, jadi tidak bergantung pada batas email Supabase. Pengguna mengganti kata sandinya lewat menu nama → **Ganti kata sandi**. Admin dapat mengatur ulang kata sandi dari daftar akun.

`supabase/seed.sql` hanya untuk pengembangan (akun demo dan data fiktif); jangan dijalankan di produksi.

### Menguji skema tanpa Supabase

`supabase/tests/` berisi stub minimal `auth`/`storage` dan 35 pemeriksaan RLS dan enkripsi. Yang diperiksa antara lain:

- admin tidak dapat membaca kasus;
- kasus rahasia tersembunyi dari guru BK lain;
- wali kelas hanya melihat kelasnya;
- teks kasus tersimpan terenkripsi;
- audit log tidak dapat dihapus.

```bash
PGHOST=/tmp PGPORT=5432 PGUSER=postgres npm run test:db
```

## 5. Deploy ke Vercel

1. Push repositori ke GitHub, lalu impor di Vercel (framework: Next.js).
2. Isi variabel lingkungan seperti pada langkah 6 di atas. Jangan beri awalan `NEXT_PUBLIC_` pada kunci rahasia.
3. Deploy. Endpoint `/api/ai` dan `/api/admin/users` berjalan sebagai fungsi server.

---

## 6. Status implementasi (jujur)

**Sudah diimplementasikan dan diuji**

- Seluruh 15 menu dan menu Rujukan Wali Kelas berfungsi dengan data fiktif di mode demo.
- Perintah yang diuji: `npm run lint` dan `npm run build` lulus.
- `npm test` lulus 24 uji yang mencakup:
  - pencatatan kasus (nomor, timeline, jurnal otomatis, tindak lanjut, audit);
  - deteksi keselamatan;
  - rekomendasi sebagai draf, persetujuan dan penolakan;
  - RPL (21 komponen, 7 lampiran, hanya dari rekomendasi yang disetujui, tanpa nama lengkap siswa);
  - layanan → jurnal;
  - pengajuan dan pengesahan program;
  - laporan agregat tanpa nama/isi konseling;
  - RBAC tiap peran;
  - rujukan wali kelas → kasus;
  - anonimisasi AI.
- Skema SQL diuji pada PostgreSQL 16 dengan stub Supabase: migrasi, seed, dan 35 pemeriksaan RLS/enkripsi lulus.
- Pemeriksaan tampilan dengan Playwright untuk keempat peran, layar ponsel, dan mode gelap; tidak ada error konsol.

**Belum diuji di lingkungan nyata**

- Mode `supabase` belum dijalankan terhadap proyek Supabase sungguhan, termasuk login, unggah ke Storage, undangan pengguna, dan RLS Storage. Skema hanya diuji pada PostgreSQL lokal dengan stub `auth`/`storage`, sehingga perbedaan kecil dengan Supabase mungkin perlu disesuaikan.
- Panggilan AI eksternal belum diuji dengan kunci API sungguhan. Jalur rule-based sudah berfungsi.
- Ekspor Word/PDF/Excel sudah diperiksa lewat Playwright pada satu laporan: berkas terunduh dan isinya terbaca. Ekspor ini belum memiliki uji otomatis untuk setiap jenis dokumen.

**Keterbatasan yang diketahui**

- `xlsx` 0.18.5 dari npm memiliki advisory keamanan (prototype pollution dan ReDoS saat membaca berkas). Impor Excel hanya tersedia bagi guru BK/admin. Untuk produksi, ganti dengan build resmi SheetJS: `npm i https://cdn.sheetjs.com/xlsx-0.20.3/xlsx-0.20.3.tgz`.
- `npm audit` juga melaporkan `postcss` versi lama di dalam `next`. Paket ini hanya dipakai saat build, bukan saat aplikasi berjalan.
- Mode demo menyimpan data di browser perangkat itu saja. Mode ini hanya untuk demonstrasi, bukan untuk data siswa nyata.
- Pengingat kalender ditampilkan sebagai notifikasi di aplikasi. Belum ada email atau push.

---

## 7. Lisensi dan data

Kode disediakan untuk dikembangkan oleh sekolah. Semua data contoh adalah fiktif. Sebelum digunakan dengan data siswa nyata, pastikan ada dasar hukum, persetujuan, kebijakan retensi, dan penunjukan penanggung jawab data sesuai UU No. 27 Tahun 2022 tentang Pelindungan Data Pribadi.
