#!/usr/bin/env bash
# Runs the migration, the seed and the access-rule checks on a throwaway
# PostgreSQL server. Needs initdb, pg_ctl and psql on PATH. Nothing is kept.
set -euo pipefail
cd "$(dirname "$0")/.."
export LC_ALL=C

for tool in initdb pg_ctl psql; do
  command -v "$tool" >/dev/null || { echo "PostgreSQL tool '$tool' was not found." >&2; exit 2; }
done

work="$(mktemp -d "${TMPDIR:-/tmp}/avt-db.XXXXXX")"
port="${AVT_TEST_PG_PORT:-54329}"
cleanup() {
  pg_ctl -D "$work/data" -m immediate stop >/dev/null 2>&1 || true
  rm -rf "$work"
}
trap cleanup EXIT

initdb -D "$work/data" -U postgres --auth=trust --encoding=UTF8 >/dev/null
pg_ctl -D "$work/data" -w -l "$work/server.log" -o "-p $port -h 127.0.0.1 -c unix_socket_directories=''" start >/dev/null

run() { psql -h 127.0.0.1 -p "$port" -U postgres -d postgres -v ON_ERROR_STOP=1 -q "$@"; }
run -f tests/db/shim.sql
for migration in supabase/migrations/*.sql; do run -f "$migration"; done
run -f supabase/seed.sql
run -f supabase/seed.sql   # the seed must be safe to apply twice
run -f tests/db/rls.sql
