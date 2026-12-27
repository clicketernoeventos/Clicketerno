#!/usr/bin/env bash
# Pruebas del SQL de Captain Experience contra un Postgres real (no un falso).
#   PGHOST=/tmp PGPORT=54329 PGUSER=postgres bash captain-src/sql/tests/correr.sh
set -euo pipefail
cd "$(dirname "$0")/.."
export PGHOST="${PGHOST:-/tmp}" PGPORT="${PGPORT:-54329}" PGUSER="${PGUSER:-postgres}"
DB=cx_prueba
psql -q -d postgres -c "drop database if exists $DB" -c "create database $DB" >/dev/null
export PGOPTIONS="-c client_min_messages=warning"
P="psql -q -d $DB -v ON_ERROR_STOP=1"
$P -f tests/00_shim_supabase.sql
for f in 001_esquema 002_seguridad 003_capitan 004_operador 005_storage 006_biblioteca 007_demo; do
  $P -f $f.sql >/dev/null || { echo "ERROR en $f.sql"; exit 1; }
done
# idempotencia: todo se puede volver a correr
for f in 001_esquema 002_seguridad 003_capitan 004_operador 005_storage 006_biblioteca; do
  $P -f $f.sql >/dev/null || { echo "ERROR al repetir $f.sql"; exit 1; }
done
PGOPTIONS='-c client_min_messages=notice' $P -f tests/10_pruebas.sql 2>&1 | sed -e 's/^psql:[^ ]* //' -e 's/^NOTICE:  //' | grep -v '^$' || true
