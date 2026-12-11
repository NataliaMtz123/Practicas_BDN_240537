# Operación y despliegue VPS (Fase H)


**Integrantes del equipo (7A-IDGDS):** Yazmin Ariana Esquivel Márquez (240235), Cristopher Joseph Escamilla Vargas (240687), Jorge Olaf García Quiroga (240508), Uriel Leonardo González Hernández (240463), Ingrid Natalia Martínez Carrasco (240537), Yhostin Manuel Ramírez González (240071).

## Precondiciones
- Acceso autorizado al VPS.
- Respaldo previo verificado (SQL y MongoDB).
- No ejecutar `docker compose down -v`.
- No exponer puertos internos de BD.

## Inventario previo
```bash
docker ps
docker network ls
docker volume ls
docker compose ls
```

## Respaldo
```bash
mkdir -p ~/backups/u3-$(date +%Y%m%d-%H%M)
docker exec postgres pg_dump -U <user> -d ecommerce > ~/backups/.../ecommerce.sql
docker exec postgres pg_dump -U <user> -d ecommerce_u3 > ~/backups/.../ecommerce_u3.sql
docker exec mongodb mongodump --db db_test --out ~/backups/.../mongodump
```

## Despliegue U3 (sin destruir U2)
```bash
cd ~/Practicas_BDN_240537/API
cp .env.example .env  # completar secretos seguros
docker compose -f docker-compose.u3.yml --env-file .env up -d --build
docker compose -f docker-compose.u3.yml --profile tools run --rm u3-migrate
docker compose -f docker-compose.u3.yml --profile tools run --rm u3-mongo-schema
```

## Verificación
```bash
docker compose -f docker-compose.u3.yml ps
curl -fsS http://127.0.0.1:3000/health
curl -fsS http://127.0.0.1:3000/ready
curl -fsS http://127.0.0.1:4000/health
```

## HTTPS / Nginx
- Host público U3: `https://xicode.site/api240537/`; la raíz del dominio conserva su sitio existente y esta subruta redirige a Swagger.
- Fragmento desplegado: `deploy/nginx/xicode-api240537.locations.conf`; REST va al `127.0.0.1:3002`, GraphQL al `127.0.0.1:4001` y PostgreSQL/MongoDB no se exponen en este proxy.
- URL: `/api240537/docs/`, `/api240537/openapi.json`, `/api240537/graphql`, `/api240537/health` y `/api240537/ready`.
- Nginx pasó `nginx -t` antes de una recarga controlada. Se conservó el host SSLIP anterior y se creó copia previa de `/etc/nginx/sites-available/xicode.site` en el área privada de respaldos del VPS.
- Antes de futuras modificaciones, valida el certificado y las rutas mediante HTTPS sin desactivar la verificación TLS; conserva la configuración original y ejecuta `nginx -t` antes de recargar.

## Recuperación
- Restaurar respaldos antes de cambios destructivos.
- Reconciliar operaciones híbridas pendientes (`/api/v1/hybrid/operations/{id}/reconcile`).
- Revisar logs de contenedor y `tb_logs`/`col_logs`.
- Los archivos de contingencia de auditor?a se conservan en el volumen `u3_audit_fallback`. Cuando ambos motores est?n disponibles, reprocesa de manera controlada desde el contenedor REST con `docker compose -f docker-compose.u3.yml exec -T u3-api npm run audit:replay`. El comando bloquea temporalmente los appenders, rota los JSONL a archivos pendientes, aplica IDs idempotentes y archiva solo archivos procesados; ante errores deja el archivo pendiente y retorna c?digo distinto de cero. La salida informa conteos/c?digos, no datos de eventos. Verifica despu?s los request_id en SQL y MongoDB antes de cerrar la incidencia.
