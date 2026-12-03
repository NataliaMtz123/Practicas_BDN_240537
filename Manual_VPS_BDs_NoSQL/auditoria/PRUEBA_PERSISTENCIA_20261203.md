# Prueba de persistencia del proyecto `natalia-nosql`

**Fecha:** 3 de diciembre de 2026 (UTC). **Reinicio autorizado:** solo los cinco servicios de este Compose; no se reinició el host ni otro proyecto.

## Captura anterior al reinicio

Antes de reiniciar se validó `/home/ubuntu/final-240537-20261203T113000Z/`: los 12 archivos del `SHA256SUMS` coincidieron, `gzip -t db_test.archive.gz` pasó y `pg_restore --list` pudo leer el dump. El respaldo incluye base de datos, roles, configuración y código. No se restauró ni alteró ningún dato.

Los cinco contenedores estaban `Up` y cada uno tenía las etiquetas Compose `project=natalia-nosql` y su servicio correspondiente:

| Servicio | Contenedor | Estado previo |
|---|---|---|
| PostgreSQL | `natalia-nosql-postgres-1` | Up |
| pgAdmin | `natalia-nosql-pgadmin-1` | Up |
| MongoDB | `natalia-nosql-mongodb-1` | Up |
| Mongo Express | `natalia-nosql-mongo-express-1` | Up |
| GraphQL | `natalia-nosql-graphql-1` | Up |

Compose declaró los mismos cinco servicios y `config -q` pasó. Los tres volúmenes persistentes previos fueron `natalia-nosql_mongodb_data`, `natalia-nosql_pgadmin_data` y `natalia-nosql_postgres_data`.

| Componente | Estado previo |
|---|---|
| Tablas PostgreSQL | `tb_buyer_orders` 10; `tb_logs` 3; `tb_products` 10; `tb_users` 10 (4 tablas, 33 filas) |
| MongoDB | `col_users_adress` 10; `col_products_reviews` 10; `col_shipment_tracking` 10; `col_logs` 373 |
| Catálogo `db_test` | Cuatro colecciones nativas, cinco vistas y `system.views` (10 elementos) |
| Vistas | `vw_logs_denied` 66; `vw_public_reviews` 10; `vw_seller_reviews` 0; `vw_shipments_in_transit` 3; `vw_user_addresses` 10 |
| Validadores | Cuatro observados como `strict`/`error` |
| Índices | Direcciones 3; reseñas 4; seguimientos 6; auditoría 2, incluyendo `_id` |
| Definiciones de vistas | Las cinco definiciones `viewOn`/pipeline fueron leídas antes del reinicio |
| Consistencia | Última auditoría de producción: 60 relaciones válidas de 60, cero inválidas, no verificables o incompatibles |
| Roles | Snapshot de usuarios y roles incluido en el backup validado; matriz de permisos en [MATRIZ_PRIVILEGIOS.md](MATRIZ_PRIVILEGIOS.md). El archivo de roles/credenciales permanece privado |
| GraphQL | Cuatro consultas principales, nueve mutaciones; compatibilidad `sendingTracking`; grants/roles y controles ya probados. El contenedor declaró presentes las variables de grants de aplicación |

Enlaces previos: pgAdmin 302 (redirección a login), Mongo Express 401 sin credenciales; POST de reseñas en GraphQL principal y `sendingTracking` en compatibilidad devolvieron 200 con diez documentos. `docker compose config -q` pasó.

## Reinicio autorizado

**Comando ejecutado:** `sudo docker compose -f /home/natalia.martinez/Manual_VPS_BDs_NoSQL/docker-compose.yml --project-directory /home/natalia.martinez/Manual_VPS_BDs_NoSQL -p natalia-nosql restart postgres pgadmin mongodb mongo-express graphql`. Inicio registrado en `2026-12-03T11:40:34Z`; corte de validación y respaldo final: `2026-12-03T11:54:09Z`.

El comando reinició los cinco servicios por nombre; no ejecutó `down`, no eliminó ni recreó volúmenes, no reinició el VPS y no tocó otros proyectos. El reinicio individual de Mongo Express para aplicar el permiso correctivo de catálogo también quedó dentro del mismo proyecto autorizado.

## Comparación posterior

| Componente | Antes | Después | Resultado |
|---|---:|---:|---|
| PostgreSQL tablas | 4 (`public.tb_buyer_orders`, `tb_logs`, `tb_products`, `tb_users`) | Las mismas 4 | Sin cambios |
| PostgreSQL filas | 10, 3, 10, 10 (33 total) | 10, 3, 10, 10 (33 total) | Persistencia confirmada |
| Domicilios MongoDB | 10 | 10 | Persistencia confirmada |
| Reseñas MongoDB | 10 | 10 | Persistencia confirmada |
| Seguimientos MongoDB | 10 | 10 | Persistencia confirmada |
| Auditoría MongoDB | 373 al inicio | 427 en el respaldo final | Conservada y aumentó por solicitudes GraphQL reales de las pruebas posteriores; no se eliminaron eventos |
| Catálogo MongoDB | 4 colecciones nativas + 5 vistas + `system.views` | El mismo catálogo de 10 elementos | Persistencia confirmada |
| Vistas | 66, 10, 0, 3, 10 resultados | 75, 10, 0, 3, 10 al final | Todas disponibles; las nueve nuevas denegaciones reflejan pruebas reales |
| Validadores | Cuatro `strict/error` | Cuatro `strict/error` | Persistencia confirmada |
| Índices funcionales/auditoría | 3, 4, 6 y 2 | Los mismos nombres y claves | Persistencia confirmada |
| Pipelines | Cinco `viewOn` y pipelines leídos antes del reinicio | Los cinco se leyeron después con mismo origen, etapas y proyecciones | Persistencia confirmada |
| Volúmenes | `natalia-nosql_mongodb_data`, `natalia-nosql_pgadmin_data`, `natalia-nosql_postgres_data` | Los mismos tres nombres | No fueron recreados |
| Contenedores | Cinco `Up`, con etiquetas del proyecto `natalia-nosql` | Los cinco `Up`; etiquetas y servicios siguen iguales | Persistencia confirmada |

La auditoría repetida desde el contenedor GraphQL comparó las cuatro tablas y las referencias documentales: 60 evaluaciones, 60 válidas, cero inválidas. La salida real fue `result: success`.

### Roles y corrección descubierta

Tras el primer arranque, Mongo Express entró en reinicio porque `evaluador_lectura` podía leer las vistas públicas y `system.views`, pero no tenía la acción MongoDB `listCollections` que su interfaz usa para mostrar el catálogo. Se añadió esa acción a `rol_lectura_system_views` sobre el catálogo de `db_test`; no se concedió lectura de documentos de negocio. Se sincronizó y ejecutó de forma idempotente `mongodb/01_users_roles.js`. La prueba real del cliente de Mongo Express enumeró 10 elementos y recibió `Unauthorized` al intentar leer `col_users_adress`. Mongo Express quedó estable `Up`; los otros roles conservaron las restricciones y las pruebas GraphQL posteriores al reinicio aprobaron consultas, nueve mutaciones en introspección, CRUD temporal y denegaciones.

Los privilegios nativos y usuarios se conservaron; las asignaciones completas se cotejaron con el snapshot privado del respaldo. El permiso añadido no modifica cuentas ni contraseñas.

### Enlaces y resultados funcionales posteriores

| Enlace | Resultado posterior |
|---|---|
| pgAdmin | HTTP 302 a autenticación |
| Mongo Express | HTTP 401 sin credenciales; backend interno enumeró el catálogo con cuenta limitada |
| GraphQL principal | HTTP 200; `allReviews` devolvió diez reseñas |
| GraphQL `?version=1` | HTTP 200; `sendingTracking` devolvió diez seguimientos |

La batería posterior volvió a probar `userAddresses` autenticado, cinco páginas de reseñas, mutaciones CRUD temporales y accesos denegados (`UNAUTHENTICATED`, `FORBIDDEN`, `BAD_USER_INPUT`). Los documentos temporales se eliminaron. Las seis identidades de aplicación con grants, incluido seller, buyer, admin, superadmin, support y common, conservaron sus permisos probados. `not_registered` sigue siendo acceso sin token.

El respaldo final posterior al reinicio y la corrección de rol está en `/home/ubuntu/final-240537-20261203T115400Z/`; todos sus checksums pasaron, el archivo MongoDB pasó `gzip -t` y el dump PostgreSQL pasó `pg_restore --list`. Se conservó intacto el respaldo anterior usado para la prevalidación.
