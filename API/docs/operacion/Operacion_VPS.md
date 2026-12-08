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
- Publicar solo API/Swagger/GraphQL por proxy HTTPS.
- Mantener pgAdmin/Mongo Express restringidos.
- Verificar certificado y rutas `/docs`, `/openapi.json`, `/graphql`.

## Recuperación
- Restaurar respaldos antes de cambios destructivos.
- Reconciliar operaciones híbridas pendientes (`/api/v1/hybrid/operations/{id}/reconcile`).
- Revisar logs de contenedor y `tb_logs`/`col_logs`.
