# Inicia las aplicaciones después de preparar y validar ambas bases.
$ErrorActionPreference = 'Stop'
Push-Location (Join-Path $PSScriptRoot '../..')
try {
    if (-not (Test-Path .env)) { throw 'Falta configurar .env' }
    $composeArgs = @('compose', '-f', 'docker-compose.u3.yml', '--env-file', '.env')
    & docker @composeArgs config -q
    if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
    $migrationCheck = @'
SELECT count(*) = 6 FROM tb_u3_schema_migrations WHERE version ~ '^00[1-6]_';
'@ | & docker @composeArgs exec -T u3-postgres sh -ec 'psql -X -qAt -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB"'
    if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
    if ($migrationCheck -ne 't') { throw 'El historial de migraciones SQL está incompleto' }
    & docker @composeArgs up -d --build --wait --wait-timeout 180 u3-api u3-graphql
    if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
    Invoke-RestMethod http://127.0.0.1:3002/ready
    Invoke-RestMethod http://127.0.0.1:4001/health
} finally {
    Pop-Location
}
