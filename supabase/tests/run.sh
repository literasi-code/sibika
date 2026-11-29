#!/usr/bin/env bash
# Menguji skema pada PostgreSQL lokal (tanpa Supabase). Contoh:
#   PGHOST=/tmp PGPORT=5499 PGUSER=postgres bash supabase/tests/run.sh
set -euo pipefail
cd "$(dirname "$0")/../.."
DB=sibika_test_$$
createdb "$DB"
trap 'dropdb --if-exists "$DB"' EXIT
psql -d "$DB" -v ON_ERROR_STOP=1 -q -f supabase/tests/stub_supabase.sql -f supabase/migrations/001_schema.sql -f supabase/seed.sql
psql -d "$DB" -v ON_ERROR_STOP=1 -q -f supabase/tests/rls_test.sql 2>&1 | sed -n 's/.*NOTICE: *//p'
echo "Semua pemeriksaan RLS lulus."
