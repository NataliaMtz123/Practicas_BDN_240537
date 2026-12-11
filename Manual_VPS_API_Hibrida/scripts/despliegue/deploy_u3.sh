#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
[[ -f .env ]] || { echo 'Falta configurar .env'; exit 1; }
compose=(docker compose -f docker-compose.u3.yml --env-file .env)
"${compose[@]}" config -q
migrations=$("${compose[@]}" exec -T u3-postgres sh -ec 'exec psql -X -qAt -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB"' <<'SQL'
SELECT count(*) = 6 FROM tb_u3_schema_migrations WHERE version ~ '^00[1-6]_';
SQL
)
[[ "$migrations" == t ]] || { echo 'Historial de migraciones SQL incompleto'; exit 1; }
"${compose[@]}" up -d --build --wait --wait-timeout 180 u3-api u3-graphql
curl -fsS http://127.0.0.1:3002/ready
curl -fsS http://127.0.0.1:4001/health
