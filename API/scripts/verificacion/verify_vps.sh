#!/usr/bin/env bash
set -euo pipefail
DOMAIN="${1:-https://api240537.148-113-247-81.sslip.io}"
DOMAIN="${DOMAIN%/}"
echo '== Contenedores =='
docker ps --filter label=com.docker.compose.project=ecommerce-u3 --format 'table {{.Names}}\t{{.Status}}\t{{.Ports}}'
echo '== Health =='
curl -fsS "$DOMAIN/health"
curl -fsS "$DOMAIN/ready"
curl -fsS "$DOMAIN/openapi.json" | python3 -c 'import json,sys; d=json.load(sys.stdin); assert d["openapi"] == "3.0.3"; print("OpenAPI:", len(d["paths"]), "rutas")'
curl -fsS "$DOMAIN/docs/" -o /dev/null
echo
echo '== GraphQL =='
curl -fsS -X POST "$DOMAIN/graphql" -H 'Content-Type: application/json' -d '{"query":"{__typename}"}' |
  python3 -c 'import json,sys; d=json.load(sys.stdin); assert not d.get("errors") and d["data"]["__typename"] == "Query"; print("GraphQL: Query")'
