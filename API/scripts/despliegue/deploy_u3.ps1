# Deploy U3 (PowerShell) - ejecutar desde API/
$ErrorActionPreference = 'Stop'
Write-Host '== Inventario previo ==' 
docker ps
docker network ls | Select-String natalia-nosql
if (-not (Test-Path .env)) { Copy-Item .env.example .env; Write-Warning 'Completa .env antes de continuar'; exit 1 }
Write-Host '== Build y up (sin down -v) =='
docker compose -f docker-compose.u3.yml --env-file .env up -d --build
Write-Host '== Migraciones SQL =='
docker compose -f docker-compose.u3.yml --profile tools run --rm u3-migrate
Write-Host '== Esquema Mongo =='
docker compose -f docker-compose.u3.yml --profile tools run --rm u3-mongo-schema
Write-Host '== Healthchecks =='
curl -fsS http://127.0.0.1:3000/health
curl -fsS http://127.0.0.1:4000/health
