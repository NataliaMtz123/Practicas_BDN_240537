#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
node -v
npm -v
npm ci
npm --prefix api ci
npm --prefix graphql ci
umask 077
[ -f .env ] || { cp .env.example .env; echo 'Se creó .env. Completa las credenciales antes de iniciar los servicios.'; }
echo 'Instalación base completada.'
