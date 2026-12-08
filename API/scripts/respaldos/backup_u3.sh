#!/usr/bin/env bash
set -euo pipefail
OUT="${1:-$HOME/backups/u3-$(date +%Y%m%d-%H%M)}"
mkdir -p "$OUT"
echo "Guardando respaldos en $OUT"
docker exec postgres pg_dump -U "${U3_POSTGRES_ADMIN_USER:-postgres}" -d ecommerce > "$OUT/ecommerce_u2.sql"
docker exec u3-postgres pg_dump -U "${U3_POSTGRES_ADMIN_USER:-postgres}" -d ecommerce_u3 > "$OUT/ecommerce_u3.sql"
docker exec mongodb mongodump --db "${MONGO_DB:-db_test}" --out "$OUT/mongodump"
ls -lh "$OUT"
echo 'Respaldo completado.'
