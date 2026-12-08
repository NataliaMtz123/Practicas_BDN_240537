# Instalación local (API/)
$ErrorActionPreference = 'Stop'
node -v
npm -v
npm install
if (-not (Test-Path .env)) { Copy-Item .env.example .env; Write-Host 'Se cre? .env desde .env.example. Completa secretos antes de ejecutar.' }
Write-Host 'Instalación base completada.'
