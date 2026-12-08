#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
echo '== Inventario previo =='
docker ps
docker network ls | grep natalia-nosql || true
[ -f .env ] || { cp .env.example .env; echo 'Completa .env antes de continuar'; exit 1; }
echo '== Build y up (sin down -v) =='
docker compose -f docker-compose.u3.yml --env-file .env up -d --build
echo '== Migraciones SQL =='
docker compose -f docker-compose.u3.yml --profile tools run --rm u3-migrate
echo '== Esquema Mongo =='
docker compose -f docker-compose.u3.yml --profile tools run --rm u3-mongo-schema
echo '== Healthchecks =='
curl -fsS http://127.0.0.1:3000/health
curl -fsS http://127.0.0.1:4000/health
