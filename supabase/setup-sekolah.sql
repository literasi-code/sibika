-- =====================================================================
-- SIBIKA — penyiapan awal produksi (jalankan SEKALI, setelah 001_schema.sql)
--
-- Sebelum menjalankan:
--   1. Supabase → Authentication → Users → Add user → Create new user.
--      Isi email dan kata sandi admin, centang "Auto Confirm User".
--   2. Ganti tiga nilai bertanda GANTI di bawah ini.
--
-- Skrip ini:
--   - membuat kunci enkripsi data sensitif (sekali saja; tidak ditimpa bila sudah ada),
--   - membuat profil sekolah,
--   - menjadikan akun di langkah 1 sebagai Administrator SIBIKA.
-- Aman dijalankan ulang. Tidak berisi data siswa.
-- =====================================================================
do $$
declare
  v_email       text := 'GANTI_EMAIL_ADMIN';        -- email akun dari langkah 1
  v_nama_admin  text := 'Administrator SIBIKA';     -- nama yang tampil di aplikasi
  v_sekolah     text := 'GANTI_NAMA_SEKOLAH';       -- contoh: SMP Negeri 1 Contoh
  v_jenjang     text := 'SMP';
  v_tahun       text := '2026/2027';
  v_semester    text := 'Ganjil';
  v_uid    uuid;
  v_school uuid;
begin
  if v_email like 'GANTI%' or v_sekolah like 'GANTI%' then
    raise exception 'Ganti dulu nilai GANTI_EMAIL_ADMIN dan GANTI_NAMA_SEKOLAH di bagian atas skrip.';
  end if;

  -- 1. Kunci enkripsi (32 byte acak). Jangan pernah dihapus: tanpa kunci ini data terenkripsi tidak terbaca.
  if not exists (select 1 from private.app_secrets where name = 'enc_key') then
    insert into private.app_secrets (name, value) values ('enc_key', encode(gen_random_bytes(32), 'hex'));
  end if;

  -- 2. Akun admin harus sudah dibuat di Authentication → Users.
  select id into v_uid from auth.users where lower(email) = lower(trim(v_email));
  if v_uid is null then
    raise exception 'Akun % belum ada. Buat dulu di Authentication → Users → Add user.', v_email;
  end if;

  -- 3. Sekolah (satu sekolah per proyek).
  select id into v_school from public.schools order by created_at limit 1;
  if v_school is null then
    insert into public.schools (nama, jenjang, tahun_ajaran_aktif, semester_aktif, dasar_hukum)
    values (v_sekolah, v_jenjang, v_tahun, v_semester, array[
      'Undang-Undang Nomor 20 Tahun 2003 tentang Sistem Pendidikan Nasional',
      'Undang-Undang Nomor 35 Tahun 2014 tentang Perubahan atas UU Nomor 23 Tahun 2002 tentang Perlindungan Anak',
      'Undang-Undang Nomor 27 Tahun 2022 tentang Pelindungan Data Pribadi',
      'Permendikbud Nomor 111 Tahun 2014 tentang Bimbingan dan Konseling pada Pendidikan Dasar dan Pendidikan Menengah',
      'Permendikbudristek Nomor 46 Tahun 2023 tentang Pencegahan dan Penanganan Kekerasan di Lingkungan Satuan Pendidikan',
      'Panduan Operasional Penyelenggaraan Bimbingan dan Konseling (POP BK) yang berlaku'])
    returning id into v_school;
  end if;

  -- 4. Profil administrator.
  insert into public.profiles (id, school_id, nama, email, role, aktif)
  values (v_uid, v_school, v_nama_admin, lower(trim(v_email)), 'admin', true)
  on conflict (id) do update set role = 'admin', aktif = true, school_id = excluded.school_id;

  raise notice 'Selesai. Masuk ke SIBIKA dengan % lalu buka Pengaturan.', v_email;
end $$;
