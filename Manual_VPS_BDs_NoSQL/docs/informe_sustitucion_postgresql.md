# Informe de sustitución de la base PostgreSQL `ecommerce`

**VPS:** `ubuntu@148.113.247.81`  
**Proyecto:** `/home/natalia.martinez/Manual_VPS_BDs_NoSQL`  
**Fecha de ejecución:** 3 de diciembre de 2026  
**Resultado:** sustitución completada y validada. La base `ecommerce` quedó con 4 tablas y 33 registros; la base anterior se conserva renombrada y respaldada.

---

## 1. Base de datos anterior identificada

| Dato | Valor |
|---|---|
| Motor | PostgreSQL 16 |
| Base | `ecommerce` |
| Propietario | `equipo240537` |
| Tablas | 7: `addresses`, `order_items`, `orders`, `product_reviews`, `products`, `shipments`, `users` |
| Tamaño aproximado | 7999 kB |
| Registros | 0 en las 7 tablas (esquema vacío) |
| Rol PostgreSQL existente | `equipo240537` (superusuario) |

La base anterior no se eliminó: se renombró a **`ecommerce_backup_20261203_055806`** dentro del mismo clúster y se respaldó antes del cambio.

---

## 2. Respaldo realizado

Directorio en el VPS:

```text
/home/ubuntu/backups_pg_ecommerce_20261203_055709/
├── ecommerce_pre.dump          # pg_dump formato custom (23386 bytes)
├── ecommerce_pre.sql           # volcado en texto (16720 bytes)
├── globals_pre.sql             # roles/globales (679 bytes)
├── dump_contents.txt           # pg_restore --list
├── databases_before.txt
├── roles_before.txt
├── tables_before.txt
├── rowcounts_before.txt
├── post_swap_validation.txt
├── final_validation.txt
├── data_dump.txt
└── ecommerce_postgresql.sql    # script fuente usado
```

Validación del respaldo:

- `pg_restore --list` del dump muestra **7 objetos `TABLE DATA`** (una por tabla antigua).
- `dump_contents.txt` contiene esas 7 entradas.
- El respaldo incluye datos, definiciones y globales; no se registraron contraseñas en texto plano en la documentación.

Hashes SHA-256 relevantes:

| Archivo | SHA-256 |
|---|---|
| `ecommerce_pre.dump` | `4ca5f1b27badf70cf544b1cfe442c787a0e09096b78758eb5c04f9ccf21fcb5d` |
| `ecommerce_pre.sql` | `ec2a5310e3b5f2db80370aa29f47d677e51e43d2750116d070559391277109ab` |
| `ecommerce_postgresql.sql` | `a0068a1308e9a89d61f4494585467c8f3e3c81638cbe0635518f35bb64883b1b` |

---

## 3. Script SQL utilizado

| Dato | Valor |
|---|---|
| Archivo local | `Manual_VPS_BDs_NoSQL/ecommerce_postgresql.sql` |
| Archivo en el VPS | `/home/natalia.martinez/Manual_VPS_BDs_NoSQL/ecommerce_postgresql.sql` |
| Copia en respaldo | `/home/ubuntu/backups_pg_ecommerce_20261203_055709/ecommerce_postgresql.sql` |
| Tamaño | 4471 bytes |
| SHA-256 | `a0068a1308e9a89d61f4494585467c8f3e3c81638cbe0635518f35bb64883b1b` |
| Contenido | `BEGIN`/`COMMIT`, 4 tablas, 33 inserts, secuencias y `SELECT` final de validación |
| Base destino | `ecommerce` |

El script se subió temporalmente a `/tmp/ecommerce_postgresql.sql` en el host y en el contenedor para la importación; ambos temporales se eliminaron al finalizar. La copia permanente queda en el proyecto y en el respaldo.

---

## 4. Contenedores implicados

| Contenedor | Imagen | Función |
|---|---|---|
| `natalia-nosql-postgres-1` | `postgres:16-alpine` | Motor PostgreSQL y base `ecommerce` |
| `natalia-nosql-pgadmin-1` | `dpage/pgadmin4:9` | Gestión web y conexión a PostgreSQL |

Contenedores verificados sin cambios: `natalia-nosql-mongodb-1`, `natalia-nosql-mongo-express-1`, `natalia-nosql-graphql-1`.

Red: `natalia-nosql_nosql_net`. Volúmenes: `natalia-nosql_postgres_data` y `natalia-nosql_pgadmin_data`.

---

## 5. Comandos ejecutados (sin contraseñas)

Los comandos usan las variables internas del contenedor (`POSTGRES_USER`, `POSTGRES_PASSWORD`), por lo que no se escribieron credenciales en la línea de comandos ni en este informe.

```bash
# Inventario previo
docker exec natalia-nosql-postgres-1 sh -c 'psql -U "$POSTGRES_USER" -d postgres -c "\l"'
docker exec natalia-nosql-postgres-1 sh -c 'psql -U "$POSTGRES_USER" -d ecommerce -c "\dt"'
docker exec natalia-nosql-postgres-1 sh -c 'psql -U "$POSTGRES_USER" -d ecommerce -c "SELECT count(*) FROM ..."'

# Respaldo
docker exec natalia-nosql-postgres-1 sh -c 'pg_dump -U "$POSTGRES_USER" -d ecommerce -Fc' > ecommerce_pre.dump
docker exec natalia-nosql-postgres-1 sh -c 'pg_dump -U "$POSTGRES_USER" -d ecommerce' > ecommerce_pre.sql
docker exec natalia-nosql-postgres-1 pg_restore --list /ruta/ecommerce_pre.dump

# Prueba de importación aislada
docker exec natalia-nosql-postgres-1 sh -c 'createdb -U "$POSTGRES_USER" ecommerce_import_test'
docker exec -i natalia-nosql-postgres-1 sh -c 'psql -U "$POSTGRES_USER" -d ecommerce_import_test -v ON_ERROR_STOP=1 -f /tmp/ecommerce_postgresql.sql'
docker exec natalia-nosql-postgres-1 sh -c 'dropdb -U "$POSTGRES_USER" ecommerce_import_test'

# Sustitución
docker exec natalia-nosql-postgres-1 sh -c 'psql -U "$POSTGRES_USER" -d postgres -c "SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = '\''ecommerce'\'' AND pid <> pg_backend_pid();"'
docker exec natalia-nosql-postgres-1 sh -c 'psql -U "$POSTGRES_USER" -d postgres -c "ALTER DATABASE ecommerce RENAME TO ecommerce_backup_20261203_055806;"'
docker exec natalia-nosql-postgres-1 sh -c 'createdb -U "$POSTGRES_USER" ecommerce'
docker exec -i natalia-nosql-postgres-1 sh -c 'psql -U "$POSTGRES_USER" -d ecommerce -v ON_ERROR_STOP=1 -f /tmp/ecommerce_postgresql.sql'

# Persistencia y verificación
docker restart natalia-nosql-postgres-1 natalia-nosql-pgadmin-1
docker exec natalia-nosql-pgadmin-1 /venv/bin/python -c '...consulta de prueba con psycopg...'
curl -sS -o /dev/null -w '%{http_code}' -X POST https://xicode.site/graphql ...
```

La actualización del nombre del servidor en pgAdmin se hizo sobre la base interna `/var/lib/pgadmin/pgadmin4.db` (tabla `server`, campo `name`) y se verificó leyendo las filas resultantes.

---

## 6. Procedimiento de sustitución

1. **Inventario y preestado:** se listaron bases, roles, tablas y conteos de la base anterior; se guardaron en el directorio de respaldo.
2. **Respaldo:** `pg_dump` en formato custom y texto, más globales; se validó el dump con `pg_restore --list`.
3. **Importación de prueba:** se creó `ecommerce_import_test`, se ejecutó el SQL y se comprobaron tablas, conteos, FKs e identidades. La base temporal se eliminó.
4. **Cierre de conexiones:** se terminaron las sesiones activas sobre `ecommerce`.
5. **Renombrado:** `ecommerce` → `ecommerce_backup_20261203_055806`.
6. **Creación e importación:** se creó una base `ecommerce` nueva, propiedad de `equipo240537`, y se ejecutó `ecommerce_postgresql.sql` con `ON_ERROR_STOP=1`.
7. **Validación:** 4 tablas, 33 registros, FKs, checks, unicidad, identidades y secuencias correctas.
8. **pgAdmin:** se actualizaron los nombres de servidor a `PostgreSQL - Xicode` para las cuentas administradoras y se verificó la conexión real PostgreSQL desde el contenedor de pgAdmin.
9. **Persistencia:** se reiniciaron PostgreSQL y pgAdmin; se confirmó que tablas, datos, cuentas y servidores se conservaron.
10. **Repositorio:** `init.sql` se actualizó con el mismo contenido para futuras inicializaciones; `servers.json` se alineó con el nombre nuevo; se añadieron este informe y las actualizaciones de `README.md` y `docs/postgresql.md`.
11. **Limpieza:** se eliminaron los temporales `/tmp/ecommerce_postgresql.sql` del host y del contenedor.

---

## 7. Tablas importadas

| Tabla | Columnas principales | Restricciones |
|---|---|---|
| `tb_users` | `id` identity, `email`, `nick`, `password`, `status` | PK, `email` único, `status` por defecto `true` |
| `tb_products` | `id` identity, `sku`, `name`, `current_price`, `current_stock` | PK, `sku` único, checks de precio y stock |
| `tb_buyer_orders` | `id` identity, `seller_id`, `subtotal`, `fulfillment_status` | PK, FK `seller_id` → `tb_users(id)`, checks de subtotal y estado |
| `tb_logs` | `id` identity, `table_name`, `operation`, `db_user`, `description` | PK |

Los `id` son `GENERATED BY DEFAULT AS IDENTITY`; las secuencias quedaron en `11`, `11`, `11` y `4` con `is_called=false`.

---

## 8. Registros por tabla

| Tabla | Registros |
|---|---:|
| `tb_users` | 10 |
| `tb_products` | 10 |
| `tb_buyer_orders` | 10 |
| `tb_logs` | 3 |
| **Total** | **33** |

La base anterior tenía 0 registros en sus 7 tablas, por lo que la sustitución no descartó datos de negocio.

---

## 9. Validación de usuarios y permisos

### Rol PostgreSQL

| Atributo | Valor |
|---|---|
| Rol | `equipo240537` |
| Superusuario | Sí |
| Login | Sí |
| Crear bases | Sí |
| Crear roles | Sí |
| Propietario de las 4 tablas | Sí |

Privilegios comprobados con `has_table_privilege`:

| Tabla | SELECT | INSERT | UPDATE | DELETE |
|---|---|---|---|---|
| `tb_buyer_orders` | Sí | Sí | Sí | Sí |
| `tb_logs` | Sí | Sí | Sí | Sí |
| `tb_products` | Sí | Sí | Sí | Sí |
| `tb_users` | Sí | Sí | Sí | Sí |

También se verificó `CONNECT` y `CREATE` sobre la base `ecommerce`.

### Cuentas de pgAdmin

| Cuenta | Tipo | Rol en pgAdmin |
|---|---|---|
| `marco.ramirez@xicode.com` | Usuario interno de pgAdmin | Administrator |
| `xicode.equipo@xicode.com` | Usuario interno de pgAdmin | Administrator |
| `pgadmin4@pgadmin.org` | Cuenta inicial preexistente | Administrator |

Las cuentas de pgAdmin **no** son roles de PostgreSQL. Cada una tiene su fila de servidor:

| user_id | Servidor | Grupo |
|---:|---|---|
| 1 | `PostgreSQL - Xicode` | `Servers` |
| 2 | `PostgreSQL - Xicode` | `Servers` |
| 3 | `PostgreSQL - Xicode` | `Servers` |

La conexión real desde el contenedor de pgAdmin a PostgreSQL se validó con una consulta vía `psycopg` (`PGADMIN_TO_POSTGRES_OK`) y devolvió los conteos esperados.

---

## 10. Resultados de las consultas ejecutadas

### Conteos

```text
      tabla      | registros
-----------------+-----------
 tb_buyer_orders |        10
 tb_logs         |         3
 tb_products     |        10
 tb_users        |        10
```

### `tb_users` (sin la columna `password`; valores `hash1...hash10` son marcadores)

```text
 id |             email             |    nick    | status
----+-------------------------------+------------+--------
  1 | yazmin@utxicotepec.edu.mx     | Yazmin     | t
  2 | jorge@utxicotepec.edu.mx      | Jorge      | t
  3 | cristopher@utxicotepec.edu.mx | Cristopher | t
  4 | uriel@utxicotepec.edu.mx      | Uriel      | t
  5 | yhostin@utxicotepec.edu.mx    | Yhostin    | t
  6 | natalia@utxicotepec.edu.mx    | Natalia    | t
  7 | carlos@utxicotepec.edu.mx     | Carlos     | t
  8 | maria@utxicotepec.edu.mx      | Maria      | t
  9 | jose@utxicotepec.edu.mx       | Jose       | t
 10 | ana@utxicotepec.edu.mx        | Ana        | t
(10 rows)
```

### `tb_products`

```text
 id |   sku    |          name           | current_price | current_stock
----+----------+-------------------------+---------------+---------------
  1 | PROD-001 | Teclado Mecanico RGB    |        899.00 |            50
  2 | PROD-002 | Mouse Inalambrico       |        399.00 |           100
  3 | PROD-003 | Monitor 24 pulgadas     |       3500.00 |            20
  4 | PROD-004 | Laptop HP Victus        |      15999.00 |            10
  5 | PROD-005 | Audifonos Sony WH-1000X |       6999.00 |            15
  6 | PROD-006 | Silla Ergonomica        |       4500.00 |             8
  7 | PROD-007 | Freidora de Aire        |       1899.00 |            25
  8 | PROD-008 | Taladro DeWalt          |       2999.00 |            12
  9 | PROD-009 | Bufanda Ejecutivo       |        199.00 |           200
 10 | PROD-010 | Zapatos Formal          |        899.00 |            60
(10 rows)
```

### `tb_buyer_orders`

```text
 id | seller_id | subtotal | fulfillment_status
----+-----------+----------+--------------------
  1 |         1 |   899.00 | Delivered
  2 |         2 |   399.00 | Sent
  3 |         3 |  3500.00 | Preparing
  4 |         4 | 15999.00 | Pending
  5 |         5 |  6999.00 | Delivered
  6 |         6 |  4500.00 | Sent
  7 |         7 |  1899.00 | Preparing
  8 |         8 |  2999.00 | Pending
  9 |         9 |   199.00 | Delivered
 10 |        10 |   899.00 | Canceled
(10 rows)
```

### `tb_logs`

```text
 id |   table_name    | operation | db_user |   description
----+-----------------+-----------+---------+-----------------
  1 | tb_users        | Create    | admin   | Usuario creado
  2 | tb_products     | Create    | admin   | Producto creado
  3 | tb_buyer_orders | Create    | admin   | Orden creada
(3 rows)
```

### Integridad y consistencia

| Comprobación | Resultado |
|---|---:|
| Correos duplicados | 0 |
| SKUs duplicados | 0 |
| Órdenes con `seller_id` inexistente | 0 |
| Estados de cumplimiento inválidos | 0 |
| Productos con precio/stock negativo | 0 |
| Restricciones registradas | 11 (PK, UNIQUE, FK y CHECK) |
| Secuencias | `11`, `11`, `11`, `4` (`is_called=false`) |
| Identidades | 4 columnas `id` con `BY DEFAULT` |

La salida completa está en `/home/ubuntu/backups_pg_ecommerce_20261203_055709/final_validation.txt` y el volcado legible en `data_dump.txt`.

---

## 11. Recuperación de la base anterior

Hay dos opciones. Ambas requieren respaldar antes la base actual y cerrar conexiones activas.

### Opción A: restaurar el dump en una base nueva

```bash
docker exec -T natalia-nosql-postgres-1 \
  sh -c 'createdb -U "$POSTGRES_USER" ecommerce_restaurada'

docker exec -T natalia-nosql-postgres-1 \
  sh -c 'pg_restore -U "$POSTGRES_USER" -d ecommerce_restaurada' \
  < /home/ubuntu/backups_pg_ecommerce_20261203_055709/ecommerce_pre.dump
```

Después, revisar conteos y cambiar la aplicación a `ecommerce_restaurada` si se desea.

### Opción B: volver a la base renombrada

```bash
# Cerrar conexiones a la base actual
docker exec -T natalia-nosql-postgres-1 \
  sh -c 'psql -U "$POSTGRES_USER" -d postgres -c "SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = '\''ecommerce'\'' AND pid <> pg_backend_pid();"'

# Renombrar la base actual y recuperar la anterior
docker exec -T natalia-nosql-postgres-1 \
  sh -c 'psql -U "$POSTGRES_USER" -d postgres -c "ALTER DATABASE ecommerce RENAME TO ecommerce_actual;"'

docker exec -T natalia-nosql-postgres-1 \
  sh -c 'psql -U "$POSTGRES_USER" -d postgres -c "ALTER DATABASE ecommerce_backup_20261203_055806 RENAME TO ecommerce;"'
```

Validar después con `\dt` y conteos. La base antigua estaba vacía (0 registros), pero el respaldo conserva su estructura y permite auditoría.

---

## 12. Estado final de los demás servicios y contenedores

| Servicio | Comprobación | Estado |
|---|---|---|
| PostgreSQL | Contenedor activo, base `ecommerce` con 4 tablas/33 registros | OK |
| pgAdmin | Login nativo, 3 cuentas, servidor `PostgreSQL - Xicode` | OK |
| GraphQL | `POST https://xicode.site/graphql` | 200 |
| Mongodb | Contenedor activo | OK |
| Mongo Express | Anónimo en `/express/` | 401 (protegido) |
| Nginx/HTTPS | Certificado `CN=xicode.site` vigente | OK |
| Persistencia | Reinicio de PostgreSQL y pgAdmin sin pérdida | OK |

No se modificaron MongoDB, Mongo Express, GraphQL, los certificados, el dominio ni los volúmenes de datos. Los cambios se limitaron a PostgreSQL, pgAdmin, `init.sql`, `servers.json` y documentación.

---

## 13. URL final de acceso a pgAdmin

- **pgAdmin:** `https://xicode.site/pgadmin/browser/`
- **Login:** `https://xicode.site/pgadmin/login`
- **Servidor en el árbol:** `PostgreSQL - Xicode`
- **Base de datos:** `ecommerce`
- **Host desde pgAdmin:** `postgres`
- **Puerto:** `5432`

Al abrir el servidor por primera vez, pgAdmin solicita la contraseña del rol PostgreSQL; se puede marcar la opción de guardarla en la sesión. Las cuentas de acceso a pgAdmin son independientes de ese rol.
