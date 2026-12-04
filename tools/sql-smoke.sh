#!/usr/bin/env bash
# Runs tools/sql-smoke.sql against a throwaway Postgres (needs postgres 14+ binaries and psql; run as a non-root user).
# Usage: PGBIN=/usr/lib/postgresql/16/bin tools/sql-smoke.sh
set -euo pipefail
PGBIN=${PGBIN:-/usr/lib/postgresql/16/bin}; D=$(mktemp -d); PORT=${PORT:-5545}
trap '"$PGBIN/pg_ctl" -D "$D" stop >/dev/null 2>&1 || true; rm -rf "$D"' EXIT
"$PGBIN/initdb" -D "$D" -A trust >/dev/null; "$PGBIN/pg_ctl" -D "$D" -o "-p $PORT -k $D" -l "$D/log" start >/dev/null; sleep 2
psql -h "$D" -p "$PORT" -d postgres -q -f "$(dirname "$0")/sql-smoke.sql"
