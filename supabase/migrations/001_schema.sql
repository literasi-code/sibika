-- =====================================================================
-- SIBIKA — Sistem Informasi Bimbingan dan Konseling Adaptif
-- Skema PostgreSQL untuk Supabase: tabel, RLS, enkripsi kolom sensitif,
-- audit log otomatis, view agregat, dan kebijakan storage privat.
--
-- Nama kolom identik dengan lib/data/types.ts (snake_case).
-- Jalankan sekali di SQL Editor Supabase atau via `supabase db push`.
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------
-- 0. Skema privat untuk kunci enkripsi dan fungsi internal
--    Skema ini TIDAK diekspos oleh PostgREST.
-- ---------------------------------------------------------------------
create schema if not exists private;
revoke all on schema private from public;

create table if not exists private.app_secrets (
  name  text primary key,
  value text not null
);
revoke all on private.app_secrets from public;

-- Kunci enkripsi. Di produksi, simpan di Supabase Vault (lihat README) dan
-- ubah fungsi ini agar membaca vault.decrypted_secrets.
create or replace function private.enc_key() returns text
language sql stable security definer set search_path = private, pg_temp as $$
  select value from private.app_secrets where name = 'enc_key'
$$;

create or replace function private.encrypt_text(p text) returns bytea
language plpgsql stable security definer set search_path = public, private, extensions, pg_temp as $$
begin
  if p is null or p = '' then return null; end if;
  if private.enc_key() is null then
    raise exception 'Kunci enkripsi belum diatur (private.app_secrets.enc_key)';
  end if;
  return pgp_sym_encrypt(p, private.enc_key(), 'cipher-algo=aes256');
end $$;

create or replace function private.decrypt_text(p bytea) returns text
language sql stable security definer set search_path = public, private, extensions, pg_temp as $$
  select case when p is null then '' else pgp_sym_decrypt(p, private.enc_key()) end
$$;

-- ---------------------------------------------------------------------
-- 1. Sekolah dan profil pengguna
-- ---------------------------------------------------------------------
create table public.schools (
  id                 uuid primary key default gen_random_uuid(),
  nama               text not null check (length(nama) between 3 and 200),
  npsn               text not null default '',
  jenjang            text not null default 'SMA',
  alamat             text not null default '',
  kota               text not null default '',
  provinsi           text not null default '',
  kepala_sekolah     text not null default '',
  nip_kepala         text not null default '',
  tahun_ajaran_aktif text not null check (tahun_ajaran_aktif ~ '^\d{4}/\d{4}$'),
  semester_aktif     text not null check (semester_aktif in ('Ganjil','Genap')),
  visi               text not null default '',
  misi               text not null default '',
  dasar_hukum        text[] not null default '{}',
  pengaturan         jsonb not null default '{"session_timeout_menit":30,"retensi_tahun":5,"ai_aktif":false,"nomor_kasus_prefix":"KSS"}',
  created_at         timestamptz not null default now()
);

create table public.profiles (
  id           uuid primary key references auth.users(id) on delete cascade,
  school_id    uuid not null references public.schools(id),
  nama         text not null,
  email        text not null,
  role         text not null check (role in ('admin','guru_bk','kepala_sekolah','wali_kelas')),
  nip          text not null default '',
  kelas_binaan text,
  aktif        boolean not null default true,
  created_at   timestamptz not null default now(),
  check (role <> 'wali_kelas' or kelas_binaan is not null)
);

-- Fungsi bantu RLS (security definer agar tidak rekursif terhadap RLS profiles).
create or replace function public.current_school() returns uuid
language sql stable security definer set search_path = public, pg_temp as $$
  select school_id from public.profiles where id = auth.uid() and aktif
$$;

create or replace function public.current_role_name() returns text
language sql stable security definer set search_path = public, pg_temp as $$
  select role from public.profiles where id = auth.uid() and aktif
$$;

create or replace function public.has_role(variadic roles text[]) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce(public.current_role_name() = any(roles), false)
$$;

create or replace function public.current_kelas_binaan() returns text
language sql stable security definer set search_path = public, pg_temp as $$
  select kelas_binaan from public.profiles where id = auth.uid() and aktif
$$;

-- ---------------------------------------------------------------------
-- 2. Siswa (kolom catatan_pendukung dienkripsi)
-- ---------------------------------------------------------------------
create table public.students (
  id                     uuid primary key default gen_random_uuid(),
  school_id              uuid not null references public.schools(id),
  nis                    text not null check (length(nis) between 1 and 20),
  nisn                   text not null default '' check (nisn = '' or nisn ~ '^\d{10}$'),
  nama                   text not null check (length(nama) between 2 and 120),
  kelas                  text not null,
  jenis_kelamin          text not null check (jenis_kelamin in ('L','P')),
  tahun_ajaran           text not null,
  wali_kelas             text not null default '',
  tanggal_lahir          date,
  cita_cita              text not null default '',
  minat                  text not null default '',
  catatan_pendukung      text,             -- selalu dikosongkan trigger; isi ada di *_enc
  catatan_pendukung_enc  bytea,
  aktif                  boolean not null default true,
  created_at             timestamptz not null default now(),
  unique (school_id, nis)
);
create index on public.students (school_id, kelas);

-- ---------------------------------------------------------------------
-- 3. Kasus dan catatan kasus (kolom naratif dienkripsi)
-- ---------------------------------------------------------------------
create table public.cases (
  id                        uuid primary key default gen_random_uuid(),
  school_id                 uuid not null references public.schools(id),
  nomor_kasus               text not null,
  student_id                uuid not null references public.students(id) on delete cascade,
  kelas                     text not null,
  tanggal_kejadian          date not null,
  sumber_informasi          text not null,
  lokasi                    text not null default '',
  bidang                    text not null check (bidang in ('Pribadi','Sosial','Belajar','Karier')),
  kategori                  text not null,
  deskripsi                 text, deskripsi_enc bytea,
  hasil_observasi           text, hasil_observasi_enc bytea,
  hasil_wawancara           text, hasil_wawancara_enc bytea,
  faktor_pendukung          text, faktor_pendukung_enc bytea,
  urgensi                   text not null check (urgensi in ('rendah','sedang','tinggi','darurat')),
  tindakan_awal             text, tindakan_awal_enc bytea,
  rencana_tindak_lanjut     text, rencana_tindak_lanjut_enc bytea,
  jadwal_tindak_lanjut      date,
  status                    text not null check (status in ('Baru','Dalam asesmen','Dalam penanganan','Monitoring','Selesai','Dirujuk')),
  rahasia                   boolean not null default false,
  indikasi_keselamatan      boolean not null default false,
  lampiran                  jsonb not null default '[]',
  referral_id               uuid,
  counselor_id              uuid not null references public.profiles(id),
  created_by                uuid not null references public.profiles(id),
  created_at                timestamptz not null default now(),
  updated_at                timestamptz not null default now(),
  unique (school_id, nomor_kasus)
);
create index on public.cases (school_id, tanggal_kejadian);
create index on public.cases (student_id);

create table public.case_notes (
  id          uuid primary key default gen_random_uuid(),
  case_id     uuid not null references public.cases(id) on delete cascade,
  tanggal     date not null,
  jenis       text not null check (jenis in ('catatan','status','analisis','rekomendasi','layanan','evaluasi','tindak_lanjut','rujukan')),
  isi         text, isi_enc bytea,
  status_baru text,
  created_by  uuid not null references public.profiles(id),
  created_at  timestamptz not null default now()
);
create index on public.case_notes (case_id);

-- Trigger enkripsi: klien mengirim teks biasa ke kolom asli; trigger
-- memindahkannya ke kolom *_enc dan mengosongkan kolom teks.
create or replace function private.encrypt_students() returns trigger
language plpgsql security definer set search_path = public, private, pg_temp as $$
begin
  -- Hanya guru BK yang boleh menulis catatan pendukung; peran lain menerima
  -- nilai kosong dari view, sehingga nilai lama dipertahankan.
  if tg_op = 'UPDATE' and not public.has_role('guru_bk') and auth.uid() is not null then
    new.catatan_pendukung_enc := old.catatan_pendukung_enc;
    new.catatan_pendukung := null;
  elsif new.catatan_pendukung is not null then
    new.catatan_pendukung_enc := private.encrypt_text(new.catatan_pendukung);
    new.catatan_pendukung := null;
  elsif tg_op = 'UPDATE' then
    new.catatan_pendukung_enc := old.catatan_pendukung_enc;
  end if;
  return new;
end $$;

-- Kolom teks yang bernilai null pada UPDATE berarti "tidak diubah".
create or replace function private.encrypt_cases() returns trigger
language plpgsql security definer set search_path = public, private, pg_temp as $$
begin
  if new.deskripsi is not null then new.deskripsi_enc := private.encrypt_text(new.deskripsi); new.deskripsi := null;
  elsif tg_op = 'UPDATE' then new.deskripsi_enc := old.deskripsi_enc; end if;
  if new.hasil_observasi is not null then new.hasil_observasi_enc := private.encrypt_text(new.hasil_observasi); new.hasil_observasi := null;
  elsif tg_op = 'UPDATE' then new.hasil_observasi_enc := old.hasil_observasi_enc; end if;
  if new.hasil_wawancara is not null then new.hasil_wawancara_enc := private.encrypt_text(new.hasil_wawancara); new.hasil_wawancara := null;
  elsif tg_op = 'UPDATE' then new.hasil_wawancara_enc := old.hasil_wawancara_enc; end if;
  if new.faktor_pendukung is not null then new.faktor_pendukung_enc := private.encrypt_text(new.faktor_pendukung); new.faktor_pendukung := null;
  elsif tg_op = 'UPDATE' then new.faktor_pendukung_enc := old.faktor_pendukung_enc; end if;
  if new.tindakan_awal is not null then new.tindakan_awal_enc := private.encrypt_text(new.tindakan_awal); new.tindakan_awal := null;
  elsif tg_op = 'UPDATE' then new.tindakan_awal_enc := old.tindakan_awal_enc; end if;
  if new.rencana_tindak_lanjut is not null then new.rencana_tindak_lanjut_enc := private.encrypt_text(new.rencana_tindak_lanjut); new.rencana_tindak_lanjut := null;
  elsif tg_op = 'UPDATE' then new.rencana_tindak_lanjut_enc := old.rencana_tindak_lanjut_enc; end if;
  new.updated_at := now();
  return new;
end $$;

create or replace function private.encrypt_case_notes() returns trigger
language plpgsql security definer set search_path = public, private, pg_temp as $$
begin
  if new.isi is not null then new.isi_enc := private.encrypt_text(new.isi); new.isi := null;
  elsif tg_op = 'UPDATE' then new.isi_enc := old.isi_enc; end if;
  return new;
end $$;

create trigger trg_encrypt_students before insert or update on public.students
  for each row execute function private.encrypt_students();
create trigger trg_encrypt_cases before insert or update on public.cases
  for each row execute function private.encrypt_cases();
create trigger trg_encrypt_case_notes before insert or update on public.case_notes
  for each row execute function private.encrypt_case_notes();

-- ---------------------------------------------------------------------
-- 4. Modul layanan, program, RPL, jurnal, evaluasi, laporan, kalender
-- ---------------------------------------------------------------------
create table public.needs_assessments (
  id               uuid primary key default gen_random_uuid(),
  school_id        uuid not null references public.schools(id),
  judul            text not null,
  instrumen        text not null default '',
  kelas            text not null default '',
  tanggal          date not null,
  tahun_ajaran     text not null,
  semester         text not null check (semester in ('Ganjil','Genap')),
  jumlah_responden int not null default 0 check (jumlah_responden >= 0),
  hasil            jsonb not null default '[]',
  catatan          text not null default '',
  created_by       uuid not null references public.profiles(id),
  created_at       timestamptz not null default now()
);

create table public.service_recommendations (
  id                     uuid primary key default gen_random_uuid(),
  case_id                uuid not null references public.cases(id) on delete cascade,
  student_id             uuid not null references public.students(id) on delete cascade,
  status                 text not null check (status in ('draf','disetujui','ditolak')),
  sumber                 text not null check (sumber in ('rule-based','ai')),
  ringkasan              text not null default '',
  kebutuhan              text[] not null default '{}',
  bidang                 text not null,
  komponen               text not null,
  jenis_layanan          text[] not null default '{}',
  jenis_terpilih         text,
  tujuan                 text not null default '',
  strategi               text[] not null default '{}',
  durasi                 text not null default '',
  pihak_terlibat         text[] not null default '{}',
  indikator              text[] not null default '{}',
  rencana_evaluasi       text not null default '',
  tindak_lanjut          text not null default '',
  peringatan_keselamatan boolean not null default false,
  catatan_guru           text not null default '',
  reviewed_by            uuid references public.profiles(id),
  reviewed_at            timestamptz,
  created_by             uuid not null references public.profiles(id),
  created_at             timestamptz not null default now(),
  check (status <> 'disetujui' or (jenis_terpilih is not null and reviewed_by is not null)),
  check (status <> 'ditolak' or length(catatan_guru) > 0)
);

create table public.annual_programs (
  id            uuid primary key default gen_random_uuid(),
  school_id     uuid not null references public.schools(id),
  jenis         text not null check (jenis in ('tahunan','kelas','pencegahan','pengembangan')),
  judul         text not null,
  tahun_ajaran  text not null,
  semester      text check (semester in ('Ganjil','Genap')),
  periode       text not null default '',
  sasaran_kelas text not null default '',
  status        text not null check (status in ('draf','diajukan','disahkan')),
  bagian        jsonb not null,
  items         jsonb not null default '[]',
  disahkan_oleh uuid references public.profiles(id),
  disahkan_at   timestamptz,
  created_by    uuid not null references public.profiles(id),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create table public.semester_programs (
  like public.annual_programs including defaults including constraints,
  primary key (id),
  annual_program_id uuid references public.annual_programs(id) on delete set null
);
alter table public.semester_programs drop constraint if exists annual_programs_jenis_check;
alter table public.semester_programs add constraint semester_programs_jenis_check
  check (jenis in ('semester','bulanan','mingguan'));
alter table public.semester_programs add foreign key (school_id) references public.schools(id);

create table public.rpl_documents (
  id                uuid primary key default gen_random_uuid(),
  school_id         uuid not null references public.schools(id),
  jenis             text not null check (jenis in ('klasikal','kelompok','konseling_individual','konseling_kelompok','konsultasi','lainnya')),
  judul             text not null,
  case_id           uuid references public.cases(id) on delete set null,
  recommendation_id uuid references public.service_recommendations(id) on delete set null,
  program_id        uuid,
  program_item_id   text,
  sections          jsonb not null,
  lampiran          jsonb not null,
  status            text not null check (status in ('draf','final')),
  created_by        uuid not null references public.profiles(id),
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

create table public.counseling_services (
  id                uuid primary key default gen_random_uuid(),
  school_id         uuid not null references public.schools(id),
  case_id           uuid references public.cases(id) on delete set null,
  recommendation_id uuid references public.service_recommendations(id) on delete set null,
  rpl_id            uuid references public.rpl_documents(id) on delete set null,
  program_id        uuid,
  program_item_id   text,
  student_ids       uuid[] not null default '{}',
  tanggal           date not null,
  waktu             text not null default '',
  jenis_layanan     text not null,
  sasaran           text not null default '',
  kelas             text not null default '',
  topik             text not null,
  tujuan            text not null default '',
  ringkasan         text not null default '',
  hasil             text not null default '',
  evaluasi_proses   text not null default '',
  evaluasi_hasil    text not null default '',
  kendala           text not null default '',
  tindak_lanjut     text not null default '',
  status            text not null check (status in ('direncanakan','terlaksana','batal')),
  dokumentasi       jsonb not null default '[]',
  counselor_id      uuid not null references public.profiles(id),
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

create table public.daily_journals (
  id             uuid primary key default gen_random_uuid(),
  school_id      uuid not null references public.schools(id),
  tanggal        date not null,
  jenis_kegiatan text not null,
  sasaran        text not null default '',
  topik          text not null default '',
  hasil          text not null default '',
  tindak_lanjut  text not null default '',
  keterangan     text not null default '',
  service_id     uuid references public.counseling_services(id) on delete cascade,
  case_id        uuid references public.cases(id) on delete set null,
  sumber         text not null check (sumber in ('otomatis','manual')),
  counselor_id   uuid not null references public.profiles(id),
  created_at     timestamptz not null default now()
);

create table public.evaluations (
  id                   uuid primary key default gen_random_uuid(),
  case_id              uuid references public.cases(id) on delete cascade,
  student_id           uuid not null references public.students(id) on delete cascade,
  service_id           uuid references public.counseling_services(id) on delete set null,
  tanggal              date not null,
  catatan_perkembangan text not null default '',
  hasil_evaluasi       text not null default '',
  ketercapaian         text not null check (ketercapaian in ('belum','sebagian','tercapai')),
  umpan_balik_siswa    text not null default '',
  -- [{nama, nilai}] dengan nilai 1..5 yang ditetapkan guru; divalidasi juga di aplikasi
  indikator            jsonb not null default '[]',
  created_by           uuid not null references public.profiles(id),
  created_at           timestamptz not null default now()
);

create table public.follow_ups (
  id                  uuid primary key default gen_random_uuid(),
  case_id             uuid references public.cases(id) on delete cascade,
  student_id          uuid references public.students(id) on delete cascade,
  service_id          uuid references public.counseling_services(id) on delete set null,
  tanggal             date not null,
  waktu               text not null default '',
  jenis               text not null,
  deskripsi           text not null default '',
  status              text not null check (status in ('terjadwal','selesai','batal')),
  penanggung_jawab    text not null default '',
  hasil               text not null default '',
  terlihat_wali_kelas boolean not null default false,
  created_by          uuid not null references public.profiles(id),
  created_at          timestamptz not null default now()
);

create table public.reports (
  id              uuid primary key default gen_random_uuid(),
  school_id       uuid not null references public.schools(id),
  jenis           text not null,
  judul           text not null,
  periode_mulai   date not null,
  periode_selesai date not null,
  filter          jsonb not null default '{}',
  agregat         boolean not null default true,
  bagian          jsonb not null default '[]',
  status          text not null check (status in ('draf','diajukan','disahkan')),
  created_by      uuid not null references public.profiles(id),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  check (periode_selesai >= periode_mulai)
);

create table public.calendar_events (
  id              uuid primary key default gen_random_uuid(),
  school_id       uuid not null references public.schools(id),
  judul           text not null,
  jenis           text not null check (jenis in ('konseling','klasikal','kelompok','tindak_lanjut','program','lainnya')),
  tanggal         date not null,
  waktu_mulai     text not null default '',
  waktu_selesai   text not null default '',
  lokasi          text not null default '',
  deskripsi       text not null default '',
  ref_type        text check (ref_type in ('program','case','service','follow_up')),
  ref_id          uuid,
  pengingat_menit int not null default 0,
  created_by      uuid not null references public.profiles(id),
  created_at      timestamptz not null default now()
);

create table public.documents (
  id           uuid primary key default gen_random_uuid(),
  school_id    uuid not null references public.schools(id),
  nama         text not null,
  kategori     text not null,
  ref_type     text,
  ref_id       uuid,
  rahasia      boolean not null default false,
  tipe         text not null,
  ukuran       bigint not null check (ukuran between 0 and 5242880),
  storage_path text not null,
  created_by   uuid not null references public.profiles(id),
  created_at   timestamptz not null default now()
);

create table public.referrals (
  id           uuid primary key default gen_random_uuid(),
  student_id   uuid not null references public.students(id) on delete cascade,
  dari_user_id uuid not null references public.profiles(id),
  tanggal      date not null,
  alasan       text not null check (length(alasan) >= 5),
  bidang       text not null,
  status       text not null check (status in ('menunggu','diterima','ditolak')),
  case_id      uuid references public.cases(id) on delete set null,
  tanggapan    text not null default '',
  created_at   timestamptz not null default now()
);

create table public.audit_logs (
  id         uuid primary key default gen_random_uuid(),
  school_id  uuid references public.schools(id),
  user_id    uuid,
  user_nama  text not null default '',
  role       text,
  aksi       text not null,
  tabel      text not null,
  record_id  text,
  ringkasan  text not null default '',
  created_at timestamptz not null default now()
);
create index on public.audit_logs (school_id, created_at desc);

-- ---------------------------------------------------------------------
-- 5. View dekripsi (security_invoker: RLS tabel dasar tetap berlaku)
-- ---------------------------------------------------------------------
create view public.students_v with (security_invoker = true) as
select s.id, s.school_id, s.nis,
       case when public.has_role('guru_bk','admin') then s.nisn
            when s.nisn = '' then '' else '••••••' || right(s.nisn, 2) end as nisn,
       s.nama, s.kelas, s.jenis_kelamin, s.tahun_ajaran, s.wali_kelas,
       case when public.has_role('guru_bk','admin') then s.tanggal_lahir::text else '' end as tanggal_lahir,
       s.cita_cita, s.minat,
       case when public.has_role('guru_bk') then private.decrypt_text(s.catatan_pendukung_enc) else '' end as catatan_pendukung,
       s.aktif, s.created_at
from public.students s;

create view public.cases_v with (security_invoker = true) as
select c.id, c.school_id, c.nomor_kasus, c.student_id, c.kelas, c.tanggal_kejadian::text as tanggal_kejadian,
       c.sumber_informasi, c.lokasi, c.bidang, c.kategori,
       private.decrypt_text(c.deskripsi_enc)             as deskripsi,
       private.decrypt_text(c.hasil_observasi_enc)       as hasil_observasi,
       private.decrypt_text(c.hasil_wawancara_enc)       as hasil_wawancara,
       private.decrypt_text(c.faktor_pendukung_enc)      as faktor_pendukung,
       c.urgensi,
       private.decrypt_text(c.tindakan_awal_enc)         as tindakan_awal,
       private.decrypt_text(c.rencana_tindak_lanjut_enc) as rencana_tindak_lanjut,
       c.jadwal_tindak_lanjut::text as jadwal_tindak_lanjut,
       c.status, c.rahasia, c.indikasi_keselamatan, c.lampiran, c.referral_id,
       c.counselor_id, c.created_by, c.created_at, c.updated_at
from public.cases c;

create view public.case_notes_v with (security_invoker = true) as
select n.id, n.case_id, n.tanggal::text as tanggal, n.jenis, private.decrypt_text(n.isi_enc) as isi,
       n.status_baru, n.created_by, n.created_at
from public.case_notes n;

-- View agregat untuk kepala sekolah/admin: tanpa identitas dan tanpa isi
-- konseling. student_key adalah pseudonim (hash) hanya untuk menghitung
-- jumlah siswa yang berbeda. Security definer (default) dengan filter sekolah.
create view public.cases_agregat as
select c.id, c.school_id, c.kelas, c.tanggal_kejadian::text as tanggal_kejadian,
       c.bidang, c.kategori, c.urgensi, c.status, c.indikasi_keselamatan,
       md5(c.student_id::text || c.school_id::text) as student_key,
       c.created_at
from public.cases c
where c.school_id = public.current_school()
  and public.has_role('admin','kepala_sekolah','guru_bk');

-- ---------------------------------------------------------------------
-- 6. Row Level Security (mencerminkan lib/auth/permissions.ts)
-- ---------------------------------------------------------------------
alter table public.schools                 enable row level security;
alter table public.profiles                enable row level security;
alter table public.students                enable row level security;
alter table public.cases                   enable row level security;
alter table public.case_notes              enable row level security;
alter table public.needs_assessments       enable row level security;
alter table public.service_recommendations enable row level security;
alter table public.counseling_services     enable row level security;
alter table public.annual_programs         enable row level security;
alter table public.semester_programs       enable row level security;
alter table public.rpl_documents           enable row level security;
alter table public.daily_journals          enable row level security;
alter table public.evaluations             enable row level security;
alter table public.follow_ups              enable row level security;
alter table public.reports                 enable row level security;
alter table public.calendar_events         enable row level security;
alter table public.documents               enable row level security;
alter table public.referrals               enable row level security;
alter table public.audit_logs              enable row level security;

-- Fungsi: apakah kasus dapat diakses pengguna (guru BK; kasus rahasia hanya konselornya)
create or replace function public.can_access_case(p_case uuid) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select exists (
    select 1 from public.cases c
    where c.id = p_case and c.school_id = public.current_school()
      and public.has_role('guru_bk')
      and (not c.rahasia or c.counselor_id = auth.uid())
  )
$$;

create or replace function public.student_in_scope(p_student uuid) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select exists (
    select 1 from public.students s
    where s.id = p_student and s.school_id = public.current_school()
      and (public.has_role('admin','guru_bk','kepala_sekolah')
           or (public.has_role('wali_kelas') and s.kelas = public.current_kelas_binaan()))
  )
$$;

-- schools
create policy schools_select on public.schools for select using (id = public.current_school());
create policy schools_update on public.schools for update
  using (id = public.current_school() and public.has_role('admin','guru_bk'))
  with check (id = public.current_school());

-- profiles: semua pengguna sekolah dapat melihat nama/role rekan; hanya admin mengelola
create policy profiles_select on public.profiles for select using (school_id = public.current_school() or id = auth.uid());
create policy profiles_admin on public.profiles for all
  using (school_id = public.current_school() and public.has_role('admin'))
  with check (school_id = public.current_school() and public.has_role('admin'));

-- students: wali kelas hanya kelas binaannya; kepala sekolah tidak melihat daftar siswa
create policy students_select on public.students for select using (
  school_id = public.current_school() and (
    public.has_role('admin','guru_bk')
    or (public.has_role('wali_kelas') and kelas = public.current_kelas_binaan())));
create policy students_write on public.students for all
  using (school_id = public.current_school() and public.has_role('admin','guru_bk'))
  with check (school_id = public.current_school() and public.has_role('admin','guru_bk'));

-- cases: hanya guru BK; kasus rahasia hanya konselor penanggung jawab
create policy cases_select on public.cases for select using (
  school_id = public.current_school() and public.has_role('guru_bk')
  and (not rahasia or counselor_id = auth.uid()));
create policy cases_insert on public.cases for insert with check (
  school_id = public.current_school() and public.has_role('guru_bk') and created_by = auth.uid());
create policy cases_update on public.cases for update
  using (public.can_access_case(id))
  with check (school_id = public.current_school() and (not rahasia or counselor_id = auth.uid()));
create policy cases_delete on public.cases for delete using (public.can_access_case(id));

create policy case_notes_all on public.case_notes for all
  using (public.can_access_case(case_id)) with check (public.can_access_case(case_id));

create policy recs_all on public.service_recommendations for all
  using (public.can_access_case(case_id)) with check (public.can_access_case(case_id));

create policy evaluations_all on public.evaluations for all
  using (public.has_role('guru_bk') and (case_id is null or public.can_access_case(case_id)) and public.student_in_scope(student_id))
  with check (public.has_role('guru_bk') and (case_id is null or public.can_access_case(case_id)));

-- follow_ups: guru BK penuh; wali kelas hanya yang dibagikan untuk siswa kelasnya
create policy follow_ups_bk on public.follow_ups for all
  using (public.has_role('guru_bk') and (case_id is null or public.can_access_case(case_id)))
  with check (public.has_role('guru_bk') and (case_id is null or public.can_access_case(case_id)));
create policy follow_ups_wali on public.follow_ups for select using (
  public.has_role('wali_kelas') and terlihat_wali_kelas and student_id is not null and public.student_in_scope(student_id));

-- Modul guru BK (layanan, jurnal, asesmen kebutuhan)
create policy services_all on public.counseling_services for all
  using (school_id = public.current_school() and public.has_role('guru_bk') and (case_id is null or public.can_access_case(case_id)))
  with check (school_id = public.current_school() and public.has_role('guru_bk'));
create policy journals_all on public.daily_journals for all
  using (school_id = public.current_school() and public.has_role('guru_bk') and (case_id is null or public.can_access_case(case_id)))
  with check (school_id = public.current_school() and public.has_role('guru_bk'));
create policy needs_all on public.needs_assessments for all
  using (school_id = public.current_school() and public.has_role('guru_bk'))
  with check (school_id = public.current_school() and public.has_role('guru_bk'));

-- Program: semua staf (kecuali wali kelas) dapat melihat; guru BK mengelola;
-- kepala sekolah hanya dapat mengesahkan/mengembalikan yang berstatus diajukan.
create policy annual_select on public.annual_programs for select
  using (school_id = public.current_school() and public.has_role('admin','guru_bk','kepala_sekolah'));
create policy annual_bk on public.annual_programs for all
  using (school_id = public.current_school() and public.has_role('guru_bk'))
  with check (school_id = public.current_school() and public.has_role('guru_bk') and status <> 'disahkan');
create policy annual_kepsek on public.annual_programs for update
  using (school_id = public.current_school() and public.has_role('kepala_sekolah') and status = 'diajukan')
  with check (school_id = public.current_school() and status in ('disahkan','draf'));

create policy semester_select on public.semester_programs for select
  using (school_id = public.current_school() and public.has_role('admin','guru_bk','kepala_sekolah'));
create policy semester_bk on public.semester_programs for all
  using (school_id = public.current_school() and public.has_role('guru_bk'))
  with check (school_id = public.current_school() and public.has_role('guru_bk') and status <> 'disahkan');
create policy semester_kepsek on public.semester_programs for update
  using (school_id = public.current_school() and public.has_role('kepala_sekolah') and status = 'diajukan')
  with check (school_id = public.current_school() and status in ('disahkan','draf'));

-- RPL: RPL yang terkait kasus hanya untuk konselor yang berhak; RPL umum dapat dilihat staf
create policy rpl_select on public.rpl_documents for select using (
  school_id = public.current_school() and (
    (case_id is null and public.has_role('admin','guru_bk','kepala_sekolah'))
    or (case_id is not null and public.can_access_case(case_id))));
create policy rpl_write on public.rpl_documents for all
  using (school_id = public.current_school() and public.has_role('guru_bk') and (case_id is null or public.can_access_case(case_id)))
  with check (school_id = public.current_school() and public.has_role('guru_bk'));

-- Laporan: laporan individual hanya guru BK; laporan agregat dapat dilihat admin/kepala sekolah
create policy reports_select on public.reports for select using (
  school_id = public.current_school() and (public.has_role('guru_bk') or (agregat and public.has_role('admin','kepala_sekolah'))));
create policy reports_write on public.reports for all
  using (school_id = public.current_school() and public.has_role('guru_bk'))
  with check (school_id = public.current_school() and public.has_role('guru_bk'));

-- Kalender: semua pengguna sekolah melihat; agenda yang merujuk kasus disembunyikan dari non-BK
create policy calendar_select on public.calendar_events for select using (
  school_id = public.current_school() and (ref_type is distinct from 'case' or public.has_role('guru_bk')));
create policy calendar_write on public.calendar_events for all
  using (school_id = public.current_school() and public.has_role('guru_bk'))
  with check (school_id = public.current_school() and public.has_role('guru_bk'));

-- Arsip: dokumen rahasia hanya guru BK
create policy documents_select on public.documents for select using (
  school_id = public.current_school() and public.has_role('admin','guru_bk','kepala_sekolah')
  and (not rahasia or public.has_role('guru_bk')));
create policy documents_write on public.documents for all
  using (school_id = public.current_school() and public.has_role('guru_bk'))
  with check (school_id = public.current_school() and public.has_role('guru_bk'));

-- Rujukan: wali kelas membuat dan melihat rujukannya; guru BK menanggapi
create policy referrals_select on public.referrals for select using (
  public.student_in_scope(student_id) and (public.has_role('guru_bk') or dari_user_id = auth.uid()));
create policy referrals_insert on public.referrals for insert with check (
  public.has_role('wali_kelas','guru_bk') and dari_user_id = auth.uid() and status = 'menunggu'
  and public.student_in_scope(student_id));
create policy referrals_update on public.referrals for update
  using (public.has_role('guru_bk') and public.student_in_scope(student_id))
  with check (public.has_role('guru_bk'));

-- Audit log: hanya admin membaca; klien hanya menambah peristiwa miliknya;
-- tidak ada kebijakan update/delete (log tidak dapat diubah dari aplikasi).
create policy audit_select on public.audit_logs for select
  using (school_id = public.current_school() and public.has_role('admin'));
create policy audit_insert on public.audit_logs for insert with check (
  user_id = auth.uid() and school_id = public.current_school()
  and aksi in ('view','export','login','logout','import','restore'));

-- ---------------------------------------------------------------------
-- 7. Audit otomatis untuk setiap perubahan data (tanpa menyimpan isi)
-- ---------------------------------------------------------------------
create or replace function private.audit_row() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  r jsonb := to_jsonb(coalesce(new, old));
  p public.profiles;
begin
  select * into p from public.profiles where id = auth.uid();
  insert into public.audit_logs (school_id, user_id, user_nama, role, aksi, tabel, record_id, ringkasan)
  values (
    coalesce((r->>'school_id')::uuid, p.school_id),
    auth.uid(), coalesce(p.nama, 'sistem'), p.role,
    case tg_op when 'INSERT' then 'create' when 'UPDATE' then 'update' else 'delete' end,
    tg_table_name, r->>'id',
    tg_op || ' ' || tg_table_name ||
      coalesce(' status=' || (r->>'status'), '')
  );
  return coalesce(new, old);
end $$;

do $$
declare t text;
begin
  foreach t in array array['schools','profiles','students','cases','case_notes','needs_assessments',
    'service_recommendations','counseling_services','annual_programs','semester_programs','rpl_documents',
    'daily_journals','evaluations','follow_ups','reports','calendar_events','documents','referrals']
  loop
    execute format('create trigger trg_audit_%1$s after insert or update or delete on public.%1$I
                    for each row execute function private.audit_row()', t);
  end loop;
end $$;

-- ---------------------------------------------------------------------
-- 8. Retensi data: hapus kasus selesai/dirujuk yang melewati masa retensi.
--    Jalankan terjadwal (pg_cron) atau manual oleh admin.
-- ---------------------------------------------------------------------
create or replace function public.purge_retention() returns int
language plpgsql security definer set search_path = public, pg_temp as $$
declare n int; tahun int;
begin
  if not public.has_role('admin') then raise exception 'Hanya admin'; end if;
  select coalesce((pengaturan->>'retensi_tahun')::int, 5) into tahun from public.schools where id = public.current_school();
  delete from public.cases
   where school_id = public.current_school()
     and status in ('Selesai','Dirujuk')
     and updated_at < now() - make_interval(years => tahun);
  get diagnostics n = row_count;
  return n;
end $$;

-- ---------------------------------------------------------------------
-- 9. Hak akses peran API
-- ---------------------------------------------------------------------
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
revoke update, delete on public.audit_logs from authenticated;
grant select on public.students_v, public.cases_v, public.case_notes_v, public.cases_agregat to authenticated;
revoke all on all tables in schema public from anon;
grant usage on schema private to authenticated;
grant execute on function private.decrypt_text(bytea) to authenticated;
grant execute on function private.encrypt_text(text) to authenticated;
revoke execute on function private.enc_key() from public, authenticated;
grant execute on function public.purge_retention() to authenticated;

-- ---------------------------------------------------------------------
-- 10. Storage privat untuk lampiran dan arsip (bucket "dokumen-bk")
--     Path: <school_id>/<kategori>/<uuid>-<nama-file>
-- ---------------------------------------------------------------------
do $$
begin
  if exists (select 1 from pg_namespace where nspname = 'storage') then
    insert into storage.buckets (id, name, public, file_size_limit)
    values ('dokumen-bk', 'dokumen-bk', false, 5242880)
    on conflict (id) do update set public = false;

    execute $p$
      create policy "dokumen-bk baca" on storage.objects for select to authenticated
      using (bucket_id = 'dokumen-bk'
             and (storage.foldername(name))[1] = public.current_school()::text
             and (public.has_role('guru_bk')
                  or (public.has_role('admin','kepala_sekolah') and exists (
                        select 1 from public.documents d
                        where d.storage_path = storage.objects.name and not d.rahasia))))
    $p$;
    execute $p$
      create policy "dokumen-bk tulis" on storage.objects for insert to authenticated
      with check (bucket_id = 'dokumen-bk'
                  and (storage.foldername(name))[1] = public.current_school()::text
                  and public.has_role('guru_bk'))
    $p$;
    execute $p$
      create policy "dokumen-bk hapus" on storage.objects for delete to authenticated
      using (bucket_id = 'dokumen-bk'
             and (storage.foldername(name))[1] = public.current_school()::text
             and public.has_role('guru_bk'))
    $p$;
  end if;
end $$;
