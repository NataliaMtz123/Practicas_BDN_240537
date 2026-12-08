param([string]$Out = "$HOME/backups/u3-$(Get-Date -Format yyyyMMdd-HHmm)")
New-Item -ItemType Directory -Force -Path $Out | Out-Null
Write-Host "Guardando respaldos en $Out"
docker exec postgres pg_dump -U $env:U3_POSTGRES_ADMIN_USER -d ecommerce > "$Out/ecommerce_u2.sql"
docker exec u3-postgres pg_dump -U $env:U3_POSTGRES_ADMIN_USER -d ecommerce_u3 > "$Out/ecommerce_u3.sql"
docker exec mongodb mongodump --db ($env:MONGO_DB ?? 'db_test') --out "$Out/mongodump"
Get-ChildItem $Out
