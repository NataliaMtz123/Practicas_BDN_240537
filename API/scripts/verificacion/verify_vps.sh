#!/usr/bin/env bash
set -euo pipefail
DOMAIN="${1:-https://xicode.site}"
echo '== Contenedores =='
docker ps --format 'table {{.Names}}\t{{.Status}}\t{{.Ports}}'
echo '== Health =='
curl -fsS "$DOMAIN/health" || true
curl -fsS "$DOMAIN/api/v1/health" || true
curl -fsS "$DOMAIN/openapi.json" | head -c 200 || true
echo
echo '== GraphQL =='
curl -fsS -X POST "$DOMAIN/graphql" -H 'Content-Type: application/json' -d '{"query":"{__typename}"}' || true
