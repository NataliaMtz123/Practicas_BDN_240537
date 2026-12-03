# PostgreSQL y pgAdmin

## Estado actual

La base relacional desplegada se llama `ecommerce` y fue sustituida el **3 de diciembre de 2026** por el esquema y los datos de `ecommerce_postgresql.sql`. Quedó con **4 tablas y 33 registros**:

| Tabla | Propósito | Registros |
|---|---|---:|
| `tb_users` | Usuarios/vendedores | 10 |
| `tb_products` | Productos | 10 |
| `tb_buyer_orders` | Órdenes de compra | 10 |
| `tb_logs` | Auditoría de operaciones | 3 |

La base anterior (7 tablas) se conserva renombrada como `ecommerce_backup_20261203_055806` y respaldada en el VPS. El procedimiento completo, la validación y la recuperación están en [`informe_sustitucion_postgresql.md`](./informe_sustitucion_postgresql.md).

## Servicios

| Servicio | Imagen | Contenedor | Puerto local |
|---|---|---|---|
| PostgreSQL | `postgres:16-alpine` | `natalia-nosql-postgres-1` | `127.0.0.1:5432` |
| pgAdmin | `dpage/pgadmin4:9` | `natalia-nosql-pgadmin-1` | `127.0.0.1:5050` |

Los puertos están publicados solo en loopback; el acceso público pasa por Nginx con HTTPS.

## Variables de entorno

```env
POSTGRES_USER=<usuario>
POSTGRES_PASSWORD=<contraseña>
POSTGRES_DB=ecommerce
```

Las variables `PGADMIN_DEFAULT_EMAIL` y `PGADMIN_DEFAULT_PASSWORD` solo se usan para la cuenta inicial de pgAdmin; las cuentas administradoras se gestionan con `setup.py`. No versionar `.env` ni escribir contraseñas reales en la documentación.

## Inicialización

`init.sql` se monta en `/docker-entrypoint-initdb.d/01-init.sql` y se ejecuta **únicamente cuando el volumen `postgres_data` está vacío**. Crea las 4 tablas, sus restricciones e identidades, inserta los 33 registros de demostración y ajusta las secuencias.

`ecommerce_postgresql.sql` es el script fuente usado en la sustitución y su contenido coincide con `init.sql`. No volver a ejecutarlo sobre la base desplegada: las tablas ya existen y la transacción fallaría sin sobrescribir datos.

No eliminar el volumen `natalia-nosql_postgres_data` en producción. Para reinicializar en un entorno de práctica:

```bash
docker compose down
docker volume rm natalia-nosql_postgres_data
docker compose up -d
```

## Esquema

- `tb_users`: `id` identity, `email` único, `nick`, `password`, `status`.
- `tb_products`: `id` identity, `sku` único, `name`, `current_price`, `current_stock`.
- `tb_buyer_orders`: `id` identity, `seller_id` con FK a `tb_users(id)`, `subtotal`, `fulfillment_status` con lista permitida.
- `tb_logs`: `id` identity, `table_name`, `operation`, `db_user`, `description`.

Restricciones verificadas: claves primarias, unicidad de `email` y `sku`, FK de órdenes, checks de precios/stock/subtotal y estados válidos. Secuencias en `11`, `11`, `11` y `4` con `is_called=false`.

## Conexión desde pgAdmin

El servidor se muestra en el árbol como **PostgreSQL - Xicode**. Configuración:

| Campo | Valor |
|---|---|
| Host | `postgres` |
| Port | `5432` |
| Maintenance database | `ecommerce` |
| Username | valor de `POSTGRES_USER` |
| Password | valor de `POSTGRES_PASSWORD` |

El host es `postgres` porque pgAdmin y PostgreSQL comparten la red `natalia-nosql_nosql_net`. No usar `localhost` desde el contenedor de pgAdmin. La contraseña se solicita al abrir el servidor y puede guardarse desde la propia interfaz.

## Acceso

- pgAdmin público: `https://xicode.site/pgadmin/browser/`
- Login pgAdmin: `https://xicode.site/pgadmin/login`
- pgAdmin local: `http://127.0.0.1:5050`
- PostgreSQL local: `127.0.0.1:5432`

## Publicación con Nginx

pgAdmin se publica en modo servidor con el prefijo `/pgadmin/`. La ubicación configurada reenvía el prefijo y las cabeceras necesarias:

```nginx
location /pgadmin/ {
    proxy_set_header X-Script-Name /pgadmin;
    proxy_set_header X-Scheme $scheme;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_set_header X-Forwarded-Host $host;
    proxy_set_header Host $host;
    proxy_pass http://127.0.0.1:5050/;
    proxy_redirect off;
}
```

Validar y recargar Nginx:

```bash
sudo nginx -t
sudo systemctl reload nginx
```

## Persistencia

- PostgreSQL: volumen `natalia-nosql_postgres_data` montado en `/var/lib/postgresql/data`.
- pgAdmin: volumen `natalia-nosql_pgadmin_data` montado en `/var/lib/pgadmin`.

La base actual se conserva en el volumen; se verificó reiniciando los contenedores de PostgreSQL y pgAdmin sin pérdida de tablas, datos, cuentas ni servidores.

## Respaldo y recuperación

Respaldo de la base anterior en el VPS:

```text
/home/ubuntu/backups_pg_ecommerce_20261203_055709/
├── ecommerce_pre.dump      # pg_dump formato custom
├── ecommerce_pre.sql       # volcado en texto
├── globals_pre.sql         # roles/globales
├── ecommerce_postgresql.sql
└── final_validation.txt
```

Recuperación de la base anterior (resumen; ejecutar con el servicio detenido o validando antes el nombre):

```bash
# Opción A: restaurar el dump en una base nueva
docker exec -T natalia-nosql-postgres-1 \
  sh -c 'createdb -U "$POSTGRES_USER" ecommerce_restaurada'
docker exec -T natalia-nosql-postgres-1 \
  sh -c 'pg_restore -U "$POSTGRES_USER" -d ecommerce_restaurada' < /ruta/ecommerce_pre.dump

# Opción B: volver a usar la base antigua renombrada
docker exec -T natalia-nosql-postgres-1 \
  sh -c 'psql -U "$POSTGRES_USER" -d postgres -c "ALTER DATABASE ecommerce RENAME TO ecommerce_actual;"'
docker exec -T natalia-nosql-postgres-1 \
  sh -c 'psql -U "$POSTGRES_USER" -d postgres -c "ALTER DATABASE ecommerce_backup_20261203_055806 RENAME TO ecommerce;"'
```

No ejecutar la opción B sin respaldar antes la base actual y sin cerrar las conexiones activas.

## Notas

- Las cuentas de pgAdmin no son usuarios ni roles de PostgreSQL.
- El único rol PostgreSQL es el definido en `POSTGRES_USER` (superusuario en este despliegue de práctica).
- No se almacenan contraseñas reales en este documento ni en el repositorio.
