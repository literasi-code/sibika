/**
 * Menghasilkan supabase/seed.sql dari data FIKTIF lib/data/seed.ts.
 * Hanya untuk lingkungan pengembangan/demo. Jangan jalankan di basis data
 * produksi yang berisi data siswa nyata.
 *
 *   npm run seed:sql
 */
import { writeFileSync } from "node:fs";
import { buildSeed, DEMO_PASSWORD } from "../lib/data/seed";
import type { TableName } from "../lib/data/types";

const db = buildSeed();

// Urutan mengikuti ketergantungan foreign key.
const ORDER: TableName[] = [
  "schools", "profiles", "students", "cases", "referrals", "case_notes", "needs_assessments",
  "service_recommendations", "annual_programs", "semester_programs", "rpl_documents",
  "counseling_services", "daily_journals", "evaluations", "follow_ups", "reports",
  "calendar_events", "documents",
];

const q = (s: string) => `'${s.replace(/'/g, "''")}'`;
const clean = (row: Record<string, unknown>) =>
  Object.fromEntries(Object.entries(row).map(([k, v]) => [k, v === "" && /tanggal|jadwal|periode_/.test(k) ? null : v]));

let sql = `-- DATA FIKTIF SIBIKA untuk pengembangan/demo. Dihasilkan oleh scripts/generate-seed-sql.ts.
-- Seluruh nama dan nomor induk adalah rekaan. JANGAN dijalankan di produksi.
-- Kata sandi semua akun demo: ${DEMO_PASSWORD}
begin;

-- Kunci enkripsi khusus pengembangan (ganti untuk produksi, lihat README).
insert into private.app_secrets (name, value)
values ('enc_key', encode(gen_random_bytes(32), 'hex'))
on conflict (name) do nothing;

-- Akun demo di auth.users (format Supabase lokal).
do $$
declare
  full_auth boolean := exists (select 1 from information_schema.columns
                               where table_schema = 'auth' and table_name = 'users' and column_name = 'encrypted_password');
  has_ident boolean := exists (select 1 from information_schema.tables where table_schema = 'auth' and table_name = 'identities');
  u record;
begin
  for u in select * from (values
${db.profiles.map((p) => `    (${q(p.id)}::uuid, ${q(p.email)})`).join(",\n")}
  ) as t(id, email) loop
    if full_auth then
      execute 'insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
                 raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
                 confirmation_token, recovery_token, email_change_token_new, email_change)
               values (''00000000-0000-0000-0000-000000000000'', $1, ''authenticated'', ''authenticated'', $2,
                 crypt(${q(DEMO_PASSWORD).replace(/'/g, "''")}, gen_salt(''bf'')), now(),
                 ''{"provider":"email","providers":["email"]}'', ''{}'', now(), now(), '''', '''', '''', '''')
               on conflict (id) do nothing' using u.id, u.email;
      if has_ident then
        execute 'insert into auth.identities (id, user_id, provider_id, identity_data, provider, created_at, updated_at)
                 values (gen_random_uuid(), $1, $1::text, jsonb_build_object(''sub'', $1::text, ''email'', $2), ''email'', now(), now())
                 on conflict do nothing' using u.id, u.email;
      end if;
    else
      insert into auth.users (id, email) values (u.id, u.email) on conflict (id) do nothing;
    end if;
  end loop;
end $$;
`;

for (const t of ORDER) {
  const rows = (db[t] as unknown as Record<string, unknown>[]).map(clean);
  if (!rows.length) continue;
  sql += `\n-- ${t} (${rows.length})\ninsert into public.${t}\nselect * from jsonb_populate_recordset(null::public.${t}, ${q(JSON.stringify(rows))}::jsonb);\n`;
}
sql += "\ncommit;\n";

writeFileSync("supabase/seed.sql", sql);
console.log(`supabase/seed.sql ditulis: ${ORDER.map((t) => `${t}=${db[t].length}`).join(", ")}`);
