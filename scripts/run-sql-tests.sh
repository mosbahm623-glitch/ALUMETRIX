#!/usr/bin/env bash
# Builds the database from supabase/migrations on a plain Postgres and runs the SQL tests in supabase/tests.
# Each test file prints rows of "check_name|t" and is rolled back, so the files don't affect each other.
# Usage: PGURL=postgres://postgres:postgres@localhost:5432/postgres scripts/run-sql-tests.sh
set -euo pipefail
cd "$(dirname "$0")/.."
: "${PGURL:?set PGURL to a throwaway database}"
psql() { command psql "$PGURL" -v ON_ERROR_STOP=1 -q "$@"; }
psql -f supabase/tests/ci/bootstrap.sql
for f in supabase/migrations/*.sql; do
  psql -f "$f" >/dev/null || { echo "migration failed: $f"; exit 1; }
done
psql -f supabase/tests/ci/seed.sql
fail=0
for f in supabase/tests/*.sql; do
  echo "== $f"
  out=$( (echo 'begin;'; cat "$f"; echo 'rollback;') | command psql "$PGURL" -v ON_ERROR_STOP=1 -q -At -F '|' 2>&1) || {
    echo "$out"
    fail=1
    continue
  }
  rows=$(grep -E '^[a-z_0-9]+\|[tf]$' <<<"$out" || true)
  if [ -z "$rows" ]; then echo "$out"; echo "no results from $f"; fail=1; continue; fi
  while IFS='|' read -r name ok; do
    if [ "$ok" == t ]; then echo "$name ok"; else echo "$name FAIL"; fail=1; fi
  done <<<"$rows"
done
scripts/run-concurrency-test.sh || fail=1
exit $fail
