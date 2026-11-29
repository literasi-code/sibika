-- Uji RLS & enkripsi SIBIKA. Jalankan setelah stub_supabase.sql, 001_schema.sql, seed.sql.
-- Setiap pemeriksaan yang gagal menghentikan skrip dengan pesan GAGAL.
\set ON_ERROR_STOP 1
create or replace function pg_temp.as_user(p_email text) returns void language plpgsql as $$
declare v uuid;
begin
  select id into v from public.profiles where email = p_email;
  perform set_config('request.jwt.claim.sub', v::text, false);
end $$;
create or replace function pg_temp.cek(ok boolean, msg text) returns void language plpgsql as $$
begin
  if not ok then raise exception 'GAGAL: %', msg; end if;
  raise notice 'OK: %', msg;
end $$;

-- Data tersimpan terenkripsi di tabel dasar
select pg_temp.cek((select count(*) from public.cases where deskripsi is not null) = 0, 'kolom deskripsi kasus tidak menyimpan teks biasa');
select pg_temp.cek((select count(*) from public.cases where deskripsi_enc is null) = 0, 'semua deskripsi kasus terenkripsi');
select pg_temp.cek((select count(*) from public.case_notes where isi is not null) = 0, 'catatan kasus terenkripsi');

-- ===== Guru BK 1 =====
select pg_temp.as_user('guru.bk@sibika.test');
set role authenticated;
select pg_temp.cek((select count(*) from public.cases_v) > 0, 'guru BK dapat membaca kasus');
select pg_temp.cek((select count(*) from public.cases_v where deskripsi = '') < (select count(*) from public.cases_v), 'guru BK mendapat deskripsi terdekripsi');
select pg_temp.cek((select count(*) from public.cases_v where rahasia and counselor_id <> auth.uid()) = 0, 'guru BK tidak melihat kasus rahasia konselor lain');
select pg_temp.cek((select count(*) from public.students_v where catatan_pendukung <> '') >= 0, 'guru BK membaca students_v');
reset role;

-- ===== Guru BK 2: kasus rahasia milik guru BK 1 tidak terlihat =====
select pg_temp.as_user('guru.bk2@sibika.test');
set role authenticated;
select pg_temp.cek((select count(*) from public.cases_v where rahasia and counselor_id <> auth.uid()) = 0, 'guru BK 2 tidak melihat kasus rahasia guru BK 1');
reset role;
select pg_temp.cek((select count(*) from public.cases where rahasia) > 0, 'data uji memiliki kasus rahasia');

-- ===== Admin: tidak ada akses isi kasus =====
select pg_temp.as_user('admin@sibika.test');
set role authenticated;
select pg_temp.cek((select count(*) from public.cases) = 0, 'admin tidak dapat membaca tabel kasus');
select pg_temp.cek((select count(*) from public.cases_v) = 0, 'admin tidak dapat membaca isi kasus melalui view');
select pg_temp.cek((select count(*) from public.case_notes_v) = 0, 'admin tidak dapat membaca catatan kasus');
select pg_temp.cek((select count(*) from public.cases_agregat) > 0, 'admin dapat membaca statistik agregat');
select pg_temp.cek((select count(*) from public.audit_logs) > 0, 'admin dapat membaca audit log');
select pg_temp.cek((select count(*) from public.students_v where catatan_pendukung <> '') = 0, 'admin tidak melihat catatan pendukung siswa');
reset role;

-- ===== Kepala sekolah: agregat saja =====
select pg_temp.as_user('kepsek@sibika.test');
set role authenticated;
select pg_temp.cek((select count(*) from public.cases_v) = 0, 'kepala sekolah tidak membaca isi kasus');
select pg_temp.cek((select count(*) from public.students) = 0, 'kepala sekolah tidak membaca daftar siswa');
select pg_temp.cek((select count(*) from public.cases_agregat) = 26, 'kepala sekolah membaca agregat seluruh kasus');
select pg_temp.cek((select count(*) from public.annual_programs) > 0, 'kepala sekolah melihat program');
select pg_temp.cek((select count(*) from public.reports where not agregat) = 0, 'kepala sekolah tidak melihat laporan individual');
select pg_temp.cek((select count(*) from public.audit_logs) = 0, 'kepala sekolah tidak membaca audit log');
reset role;

-- ===== Wali kelas X-1 =====
select pg_temp.as_user('walikelas.x1@sibika.test');
set role authenticated;
select pg_temp.cek((select count(*) from public.students where kelas <> 'X-1') = 0, 'wali kelas hanya melihat siswa kelas binaan');
select pg_temp.cek((select count(*) from public.students) > 0, 'wali kelas melihat siswa kelasnya');
select pg_temp.cek((select count(*) from public.students_v where nisn like '••%' or nisn = '') = (select count(*) from public.students_v), 'NISN disamarkan untuk wali kelas');
select pg_temp.cek((select count(*) from public.cases_v) = 0, 'wali kelas tidak membaca kasus');
select pg_temp.cek((select count(*) from public.cases_agregat) = 0, 'wali kelas tidak membaca agregat kasus');
select pg_temp.cek((select count(*) from public.follow_ups where not terlihat_wali_kelas) = 0, 'wali kelas hanya melihat tindak lanjut yang dibagikan');
reset role;

-- Wali kelas tidak boleh menyisipkan kasus
select pg_temp.as_user('walikelas.x1@sibika.test');
set role authenticated;
do $$
begin
  begin
    insert into public.cases (school_id, nomor_kasus, student_id, kelas, tanggal_kejadian, sumber_informasi, bidang, kategori, urgensi, status, counselor_id, created_by)
    select school_id, 'X-TEST', id, kelas, current_date, 'Wali kelas', 'Belajar', 'Keterlambatan', 'rendah', 'Baru', auth.uid(), auth.uid()
    from public.students limit 1;
    raise exception 'GAGAL: wali kelas dapat membuat kasus';
  exception when insufficient_privilege then
    raise notice 'OK: wali kelas ditolak saat membuat kasus';
  end;
end $$;
reset role;

-- Audit log tidak dapat diubah atau dihapus oleh pengguna
select pg_temp.as_user('admin@sibika.test');
set role authenticated;
do $$
begin
  begin
    delete from public.audit_logs;
    raise exception 'GAGAL: admin dapat menghapus audit log';
  exception when insufficient_privilege then
    raise notice 'OK: audit log tidak dapat dihapus';
  end;
end $$;
reset role;

-- Guru BK membuat kasus: tercatat terenkripsi dan diaudit
select pg_temp.as_user('guru.bk@sibika.test');
set role authenticated;
insert into public.cases (school_id, nomor_kasus, student_id, kelas, tanggal_kejadian, sumber_informasi, bidang, kategori, deskripsi, urgensi, status, counselor_id, created_by)
select school_id, 'KSS-UJI-0001', id, kelas, current_date, 'Observasi guru BK', 'Belajar', 'Motivasi belajar', 'Deskripsi uji rahasia', 'rendah', 'Baru', auth.uid(), auth.uid()
from public.students limit 1;
select pg_temp.cek((select deskripsi from public.cases_v where nomor_kasus = 'KSS-UJI-0001') = 'Deskripsi uji rahasia', 'guru BK membaca kembali kasus baru yang terdekripsi');
reset role;
select pg_temp.cek((select deskripsi from public.cases where nomor_kasus = 'KSS-UJI-0001') is null, 'kasus baru tersimpan terenkripsi');
select pg_temp.cek(exists (select 1 from public.audit_logs where tabel = 'cases' and aksi = 'create' and user_nama <> 'sistem'), 'pembuatan kasus tercatat di audit log');
select pg_temp.cek(not exists (select 1 from public.audit_logs where ringkasan like '%Deskripsi uji%'), 'audit log tidak menyimpan isi kasus');

-- Pembaruan sebagian (hanya status) tidak menghapus isi terenkripsi
update public.cases set status = 'Dalam asesmen' where nomor_kasus = 'KSS-UJI-0001';
select pg_temp.cek((select private.decrypt_text(deskripsi_enc) from public.cases where nomor_kasus = 'KSS-UJI-0001') = 'Deskripsi uji rahasia', 'pembaruan status mempertahankan deskripsi terenkripsi');

-- Admin menyimpan data siswa tidak menghapus catatan pendukung milik guru BK
update public.students set catatan_pendukung = 'Catatan uji BK' where nis = (select min(nis) from public.students);
select pg_temp.as_user('admin@sibika.test');
set role authenticated;
update public.students set minat = 'Musik', catatan_pendukung = '' where nis = (select min(nis) from public.students);
reset role;
select pg_temp.cek((select private.decrypt_text(catatan_pendukung_enc) from public.students where nis = (select min(nis) from public.students)) = 'Catatan uji BK', 'admin tidak dapat menimpa catatan pendukung');
