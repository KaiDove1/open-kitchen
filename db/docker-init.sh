#!/bin/sh
set -eu

run_sql() {
  psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" -f "$1"
}

run_sql /open-kitchen-db/schema.sql

for migration in /open-kitchen-db/migrations/*.sql; do
  [ -e "$migration" ] || continue
  run_sql "$migration"
done
