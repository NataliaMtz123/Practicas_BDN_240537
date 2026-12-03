# Auditoría técnica de la arquitectura híbrida

## Resultado

La inconsistencia se origina en la separación entre el conjunto relacional de demostración y el conjunto histórico de MongoDB. `ecommerce` conserva las 33 filas de demostración. `ecommerce_backup_20261203_055806` contiene siete tablas relacionales con **cero filas**. Los volcados adicionales revisados tienen cobertura parcial por ID. Ninguno permite demostrar una identidad relacional válida para las 169 referencias observadas. Las referencias se cuentan por documento y campo, incluidas apariciones repetidas, no por ID distinto.

### Repositorio y despliegue

- Rama `Manual_VPS_BDs_NoSQL`, HEAD `8645cec`. La referencia remota de seguimiento disponible localmente coincide con HEAD. El árbol tiene cambios de trabajos anteriores. La auditoría se hizo sin integrar ramas.
- VPS `vps-242973b7`, Ubuntu 24.04.5 LTS, 53 GiB libres al inicio. Nginx pasó `nginx -t` con un aviso preexistente relativo a opciones IPv6 de TLS. El certificado de `xicode.site` observado vence el 3 de marzo de 2027.
- Los cinco contenedores ya pertenecen a `natalia-nosql`, comparten `natalia-nosql_nosql_net` y tienen `unless-stopped`. Los puertos 5432, 5050, 27017, 8081 y 4000 están publicados en loopback. Los volúmenes persistentes son `natalia-nosql_postgres_data`, `natalia-nosql_pgadmin_data` y `natalia-nosql_mongodb_data`. UFW está activo. Los proyectos vecinos quedan fuera de esta auditoría de datos.
- El Compose y ambos módulos JavaScript de GraphQL coincidieron byte a byte entre Windows y el VPS. `docker compose config --quiet` validó la configuración efectiva. El proyecto usa un formulario nativo en pgAdmin, Basic Auth en Nginx para Mongo Express y permisos Bearer para domicilios de GraphQL.

### PostgreSQL y pgAdmin

PostgreSQL 16.16 confirmó los conteos 10, 10, 10 y 3 de `tb_users`, `tb_products`, `tb_buyer_orders` y `tb_logs`. Hay claves primarias, secuencias de identidad y una FK validada de `tb_buyer_orders.seller_id` a `tb_users.id`. No se hallaron disparadores de usuario. Los tres logs son filas de demostración. El respaldo anterior tiene `users`, `products`, `orders`, `order_items`, `shipments`, `addresses` y `product_reviews` con PK y FK presentes, todas las tablas vacías.

`equipo240537` es el único rol PostgreSQL observado y tiene `SUPERUSER`. Las dos cuentas de pgAdmin solicitadas están activas, desbloqueadas, tienen rol `Administrator` y un registro `PostgreSQL - Xicode` hacia `postgres:5432/ecommerce` con ese rol. La ruta HTML redirigió al formulario. El inicio de sesión individual con ambas contraseñas queda para comprobación manual. Los usuarios de demostración de `tb_users` y el alcance Bearer de GraphQL son identidades distintas.

### MongoDB

MongoDB 7.0.48 corre en modo standalone. Las tres colecciones contienen 20, 11 y 13 documentos. Se comprobaron **44 de 44** contra los validadores efectivos mediante el predicado del servidor. Los tres validadores están en modo `strict/error`. Se repitió la exportación de referencias y se comparó byte a byte. Es una comprobación de la proyección auditada, no un hash de todos los campos de los documentos.

| Vista | Colección base | Resultado |
|---|---|---:|
| `bdn240537_active_addresses` | `user_addresses` | 20 |
| `bdn240537_active_reviews` | `product_reviews` | 11 |
| `bdn240537_review_summary` | `product_reviews` | 11 grupos |
| `bdn240537_shipment_summary` | `sending_tracking` | 1 grupo |
| `bdn240537_tracking_by_order` | `sending_tracking` | 10 grupos |

Los pipelines vigentes filtran por borrado lógico. Las direcciones activas también excluyen `status: false`. Las otras vistas agrupan por producto, estado de envío u orden. Se confirmaron índices compuestos de titular y tipo de dirección, producto y borrado lógico de reseñas, vendedor y estado de envío, y usuario y orden. Son únicos `(user_id, order_id, product_id)` de reseñas y `postgres_shipment_id` de seguimiento. Tres `explain("executionStats")` con `hint` examinaron 2, 1 y 1 claves respectivamente.

Se verificaron `admin_nosql` y otra cuenta administrativa ya existente con `root` en `admin`; `app_web` y `app_movil` tienen `readWrite` en `db_test`; `usuario_consulta` tiene `rol_consulta` con `find`; `evaluador_lectura` tiene `read` y permisos específicos para `system.views`. No se hallaron `col_logs` ni los tres nombres funcionales solicitados por la rúbrica. Los siete roles funcionales siguen pendientes.

### GraphQL, proxy y pruebas

Nginx dirige `/graphql` al contenedor `natalia-nosql-graphql-1` por el puerto 4000. El esquema principal conserva `allReviews`, `reviewsByProduct`, `reviewsPaginated` y `userAddresses`. La prueba HTTPS obtuvo 11 reseñas, una del producto 1, cinco elementos en la segunda página y ocho domicilios del usuario autorizado. Se verificaron rechazos sin token y con un token de alcance distinto, validación de argumentos, página vacía y el esquema heredado de 13 consultas en `/graphql?version=1`. Apollo se sirve con `ExampleQuery`. El estado del navegador y la etiqueta visible del botón se comprueban de forma manual.

En la API heredada, `sendingTracking`, `activeAddresses`, `activeReviews`, `reviewSummary`, `shipmentSummary` y `trackingByOrder` devolvieron respectivamente 13, 20, 11, 11, 1 y 10 elementos. La cuenta de MongoDB de GraphQL tiene `readWrite` acotado a `db_test`, aunque los esquemas HTTP actuales publican solo lecturas. Se propone una cuenta de solo lectura para el esquema público en un cambio autorizado posterior.

| Ruta | Resultado HTTP |
|---|---|
| [pgAdmin](https://xicode.site/pgadmin/browser/) | 302 al login |
| [Mongo Express](https://xicode.site/express/db/db_test/) | 401 con desafío Basic Auth |
| [GraphQL](https://xicode.site/graphql) | 200 para la página y para operaciones JSON válidas |

El 401 prueba la protección de la ruta. La navegación autenticada queda en la guía. Desde Windows ejecuté `mongosh` por un túnel SSH temporal con la cuenta existente de GraphQL. El `ping` devolvió 1 y las tres colecciones devolvieron 20, 11 y 13. El puerto remoto 27017 permaneció en loopback. No se ejecutaron mutaciones, cambios de roles, cambios en validadores ni escrituras de auditoría.

## Artefactos y siguientes verificaciones

- [Comparación de respaldos](COMPARACION_RESPALDOS.md), con resultados detallados por referencia en el directorio privado e ignorado `auditoria/privado/`.
- [Plan de integración, privilegios y recuperación](PLAN_MIGRACION.md).
- [Matriz provisional de cumplimiento](MATRIZ_RUBRICA.md).
- [Guía de capturas](../evidencias/GUIA_CAPTURAS.md).
