#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
node -v
npm -v
npm install
[ -f .env ] || { cp .env.example .env; echo 'Se cre? .env. Completa secretos antes de ejecutar.'; }
echo 'Instalación base completada.'
