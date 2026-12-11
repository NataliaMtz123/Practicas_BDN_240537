# API Híbrida E-Commerce — Unidad 3

![Banner E-Commerce U3](docs/assets/banners/banner-ecommerce-u3.svg)

[![Node.js](https://img.shields.io/badge/Node.js-20.19%2B-339933?logo=node.js&logoColor=white)](https://nodejs.org/)
[![Express](https://img.shields.io/badge/Express-4.x-000000?logo=express&logoColor=white)](https://expressjs.com/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-4169E1?logo=postgresql&logoColor=white)](https://www.postgresql.org/)
[![MongoDB](https://img.shields.io/badge/MongoDB-7.0-47A248?logo=mongodb&logoColor=white)](https://www.mongodb.com/)
[![Sequelize](https://img.shields.io/badge/Sequelize-6-52B0E7?logo=sequelize&logoColor=white)](https://sequelize.org/)
[![Mongoose](https://img.shields.io/badge/Mongoose-9-880000?logo=mongoose&logoColor=white)](https://mongoosejs.com/)
[![JWT](https://img.shields.io/badge/JWT-HS256-000000?logo=jsonwebtokens&logoColor=white)](https://jwt.io/)
[![GraphQL](https://img.shields.io/badge/GraphQL-16-E10098?logo=graphql&logoColor=white)](https://graphql.org/)
[![Swagger](https://img.shields.io/badge/OpenAPI-3.0.3-85EA2D?logo=swagger&logoColor=black)](https://swagger.io/specification/)
[![Docker](https://img.shields.io/badge/Docker-Compose-2496ED?logo=docker&logoColor=white)](https://docs.docker.com/compose/)
[![Zod](https://img.shields.io/badge/Zod-3-3E67B1)](https://zod.dev/)

> **Proyecto académico de continuidad (Unidad 3).** Nuestro equipo implementó y documentó una API híbrida E-Commerce (REST + GraphQL) sobre PostgreSQL 16 y MongoDB 7, conservando la infraestructura de la Unidad 2 y evolucionando el modelo original `Base_Final.sql` (25 tablas) hacia `ecommerce_u3`.

---

## Información académica

| Campo | Detalle |
|---|---|
| Universidad | Universidad Tecnológica de Xicotepec de Juárez (UTXJ) |
| Programa educativo | Ingeniería en Tecnologías de la Información e Innovación Digital |
| Asignatura | Optativa I: Bases de Datos en la Nube |
| Unidad | Unidad 3 — API Híbrida E-Commerce |
| Grupo | 7A-IDGDS |
| Docente | M.T.I. Marco A. Ramírez Hernández |
| Integrantes del equipo | Yazmin Ariana Esquivel Márquez (240235)<br>Cristopher Joseph Escamilla Vargas (240687)<br>Jorge Olaf García Quiroga (240508)<br>Uriel Leonardo González Hernández (240463)<br>Ingrid Natalia Martínez Carrasco (240537)<br>Yhostin Manuel Ramírez González (240071) |
| Título del proyecto | Manual técnico de implementación, integración y administración de una API híbrida SQL–NoSQL para E-Commerce en un VPS |
| Subtítulo | Unidad 3 \| API REST — PostgreSQL — MongoDB — GraphQL — JWT — Swagger |
| Repositorio | `Practicas_BDN_240537` (GitHub verificó público el 2026-12-11; la conexión tiene push pero no admin/maintain para cambiar visibilidad) |
| Rama de trabajo | `Manual_VPS_API_Hibrida` |

---

## URLs de prueba

| Servicio | URL |
|---|---|
| Interfaz de usuario Swagger (Autorizar con JWT Bearer) | [https://xicode.site/api240537/docs/](https://xicode.site/api240537/docs/) |
| Contrato OpenAPI | [https://xicode.site/api240537/openapi.json](https://xicode.site/api240537/openapi.json) · Copia verificable en `docs/openapi.yaml` |
| API REST | [https://xicode.site/api240537/api/v1/](https://xicode.site/api240537/api/v1/) |
| GraphQL U2 (Apollo Sandbox) | [https://xicode.site/graphql/](https://xicode.site/graphql/) |
| GraphQL U3 (Apollo Sandbox) | [https://xicode.site/api240537/graphql](https://xicode.site/api240537/graphql) |
| PostgreSQL (pgAdmin) | [https://xicode.site/pgadmin/](https://xicode.site/pgadmin/) |
| Mongo Express | [https://xicode.site/express/](https://xicode.site/express/) |
| MongoDB U2 | [https://xicode.site/express/db/db_test/](https://xicode.site/express/db/db_test/) |
| MongoDB U3 | [https://xicode.site/express/db/db_test_u3/](https://xicode.site/express/db/db_test_u3/) |
| Salud de los servicios | [https://xicode.site/api240537/health](https://xicode.site/api240537/health) |
| Disponibilidad de los servicios | [https://xicode.site/api240537/ready](https://xicode.site/api240537/ready) |
| Diccionario de datos | `docs/diccionarios/index.html` (abrir en el navegador) |

Enlaces complementarios de prueba: [Documentación](https://xicode.site/api240537/) · [Productos](https://xicode.site/api240537/api/v1/products?limit=1) · [OpenAPI YAML](docs/openapi.yaml) · [Enlace SSLIP compatible de GraphQL U2](https://graphql240537.148-113-247-81.sslip.io/graphql).

## Cuentas académicas de prueba

| Usuario | Correo electrónico | Rol | Contraseña |
|---|---|---|---|
| u3_superadmin | superadmin@xicode.com | superadmin | Almacén privado |
| u3_admin | admin@xicode.com | admin | Almacén privado |
| u3_seller1 | seller1@xicode.com | seller | Almacén privado |
| u3_seller2 | seller2@xicode.com | seller | Almacén privado |
| u3_buyer1 | buyer1@xicode.com | buyer | Almacén privado |
| u3_buyer2 | buyer2@xicode.com | buyer | Almacén privado |
| u3_support | support@xicode.com | support | Almacén privado |
| u3_common | common@xicode.com | common | Almacén privado |
| Visitante | No requiere correo | not_registered | No requiere contraseña |

Los correos son identificadores académicos de autenticación. En Swagger, selecciona el servidor `https://xicode.site/api240537` y ejecuta `POST /api/v1/auth/login` con `identifier` y la contraseña del almacén privado.

```json
{
  "identifier": "buyer1@xicode.com",
  "password": "<CONTRASEÑA_DEL_ALMACÉN_PRIVADO>"
}
```

Pega el valor de `token` en **Authorize** de Swagger. En **Headers** de Apollo Sandbox U3, usa `Authorization: Bearer <JWT>`. Para probar el rol visitante, deja el encabezado vacío.

## Índice navegable

1. [Descripción del proyecto](#1-descripción-del-proyecto)
2. [Planteamiento y justificación](#2-planteamiento-y-justificación)
3. [Objetivo general](#3-objetivo-general)
4. [Objetivos específicos](#4-objetivos-específicos)
5. [Alcance y reglas de negocio](#5-alcance-y-reglas-de-negocio)
6. [Arquitectura tecnológica](#6-arquitectura-tecnológica)
7. [Tecnologías implementadas](#7-tecnologías-implementadas)
8. [Modelo relacional SQL](#8-modelo-relacional-sql)
9. [Schemas NoSQL](#9-schemas-nosql)
10. [Integración híbrida SQL–NoSQL](#10-integración-híbrida-sqlnosql)
11. [Roles y privilegios](#11-roles-y-privilegios)
12. [Autenticación JWT](#12-autenticación-jwt)
13. [Catálogo de endpoints REST](#13-catálogo-de-endpoints-rest)
14. [Swagger UI y OpenAPI](#14-swagger-ui-y-openapi)
15. [GraphQL](#15-graphql)
16. [Simulación masiva](#16-simulación-masiva)
17. [Auditoría y trazabilidad](#17-auditoría-y-trazabilidad)
18. [Organización de carpetas](#18-organización-de-carpetas)
19. [Instalación y configuración](#19-instalación-y-configuración)
20. [Ejecución local y migraciones](#20-ejecución-local-y-migraciones)
21. [Despliegue con Docker Compose](#21-despliegue-con-docker-compose)
22. [URLs y servicios](#22-urls-y-servicios)
23. [Pruebas y verificación](#23-pruebas-y-verificación)
24. [Evidencias](#24-evidencias)
25. [Control de versiones](#25-control-de-versiones)
26. [Estado actual](#26-estado-actual)
27. [Conclusiones](#27-conclusiones)

[? Volver al Índice](#Índice-navegable)

---

## 1. Descripción del proyecto

Nuestro equipo construyó una **API híbrida E-Commerce** que integra datos relacionales y documentales para gestionar identidades, catálogo, pedidos, pagos, envíos, cancelaciones, devoluciones, reembolsos, reseñas, domicilios y seguimiento. La solución conserva la infraestructura de la Unidad 2 (PostgreSQL, MongoDB, pgAdmin, Mongo Express y GraphQL) y agrega servicios propios de la Unidad 3: API REST, migraciones reproducibles, auditoría correlacionada, simulación masiva y documentación técnica.

La base oficial es `Backups/Base_Final.sql` (MySQL 8.0.44, 25 tablas, 231,447 registros originales). Se adapta a PostgreSQL 16 en una base dedicada `ecommerce_u3` sin modificar el respaldo original ni la base `ecommerce` de la Unidad 2. MongoDB conserva `db_test` en la Unidad 2 y utiliza una copia independiente para la Unidad 3.

## 2. Planteamiento y justificación

El E-Commerce requiere consistencia transaccional (usuarios, pedidos, pagos, inventario) y flexibilidad documental (domicilios, reseñas, tracking, logs). Una arquitectura híbrida SQL–NoSQL permite conservar integridad referencial donde es crítica y agilidad de esquema donde la información evoluciona. La Unidad 3 consolida esta integración en una API segura, documentada y desplegable en VPS.

## 3. Objetivo general

Implementar, documentar y dejar verificable una API híbrida segura que cubra las fases A–J de la guía de la Unidad 3, integrando PostgreSQL 16, MongoDB 7, JWT, RBAC, control de propiedad, GraphQL, Swagger, simulación masiva y auditoría correlacionada, con artefactos técnicos y reporte académico.

## 4. Objetivos específicos

- **Adaptar** `Base_Final.sql` a PostgreSQL 16 preservando las 25 tablas originales, 231,447 registros, restricciones, Índices, vistas, triggers y procedimientos.
- **Implementar** una API REST modular en Node.js/Express con validación Zod, Sequelize y Mongoose/MongoDB.
- **Aplicar** autenticación JWT HS256, 7 roles y control de propiedad sobre recursos.
- **Exponer** CRUD SQL y NoSQL, vistas/consultas especializadas e integración híbrida con manejo de fallos parciales.
- **Conservar** y fortalecer GraphQL para consultas MongoDB con revalidación de identidad y auditoría.
- **Registrar** auditoría automática en `tb_logs` y `col_logs` con `request_id` correlacionado y redacción de secretos.
- **Simular** datos masivos coherentes y parametrizables, protegidos por rol `superadmin`.
- **Documentar** con OpenAPI/Swagger, Archify, diccionarios, matrices, evidencias y reporte PDF.

## 5. Alcance y reglas de negocio

**Incluye:** migraciones SQL, API REST, GraphQL conservado, autenticación/autorización, CRUD híbrido, simulación, auditoría, OpenAPI, Docker Compose, scripts operativos, documentación técnica, matrices, guía de evidencias y reporte PDF.

**No incluye:** frontend comercial, modificación de `Base_Final.sql`, eliminación de datos de unidades anteriores, exposición pública de BD, reescritura de historial Git sin autorización, despliegue remoto sin respaldo/autorización.

Reglas clave:
- Identidad pública: `email` único; contraseña nunca en texto plano ni en logs.
- Contraseñas legacy MD5: solo para migración controlada (`legacy_password_md5`) y actualización a bcrypt en flujo autorizado.
- JWT firmado con secreto de entorno; incluye `sub`, `role`, `token_version`, `iat`, `exp`, `iss`, `aud`.
- RBAC por rol + control de propiedad (buyer/seller/common sobre recursos propios).
- Integridad híbrida: antes de escribir en MongoDB se valida existencia/estado de referencias SQL.
- Escritura híbrida `POST /orders`: transacción SQL + outbox en `tb_u3_hybrid_operations`; si MongoDB falla responde **202 Accepted** con estado `PENDING` y permite reconciliación.
- Domicilios/reseñas/seguimiento: baja lógica (`status=false`) para trazabilidad.
- Simulación masiva: solo `superadmin`, parámetros limitados, lotes controlados, job trazable en `tb_u3_simulation_jobs`.
- Auditoría obligatoria: CRUD, login, accesos denegados y fallos; sin secretos.

[? Volver al Índice](#Índice-navegable)

## 6. Arquitectura tecnológica

![Arquitectura tecnológica](docs/assets/diagramas/arquitectura-tecnologica.svg)

La arquitectura conserva la red Docker de la Unidad 2 (`natalia-nosql_nosql_net`) y agrega servicios de la Unidad 3:
- **Cliente externo** (Swagger UI, Bruno, curl, evaluador) → HTTPS.
- **Nginx/Proxy HTTPS** (dominio institucional, TLS 443) → enruta a API REST y GraphQL.
- **API REST U3 (Express, puerto 3000)** → JWT/RBAC, validación Zod, Sequelize, Mongoose, auditoría, simulación.
- **GraphQL U3 (GraphQL HTTP, puerto 4000)** → consultas/mutaciones MongoDB, revalidación de actor en PostgreSQL, fail-closed en protegidos.
- **PostgreSQL 16 (`u3-postgres`)** → `ecommerce_u3` (25 tablas originales + 3 técnicas).
- **MongoDB 7 (`mongodb`)** → `db_test_u3` para U3; la base `db_test` y sus cuatro colecciones/cinco vistas permanecen en U2.
- **pgAdmin 9** y **Mongo Express** (accesos administrativos restringidos).
- **Volúmenes persistentes** separados: `ecommerce-u3_postgres_data` y volúmenes existentes de U2.

Artefactos: [Arquitectura Archify JSON](docs/archify/arquitectura-u3.json) — [HTML](docs/archify/arquitectura-u3.html) · [Índice docs](docs/README.md) · [Matriz de cumplimiento](docs/matrices/Matriz_Cumplimiento_U3.md).

## 7. Tecnologías implementadas

| Tecnología | Uso real en el proyecto |
|---|---|
| Node.js 20.19+ / npm | Runtime y scripts (`api/`, `graphql/`, `scripts/`, `tests/`) |
| Express 4 | API REST, middlewares, rutas y Swagger UI |
| Sequelize 6 + `pg` | ORM/acceso PostgreSQL 16 para entidades SQL |
| Mongoose 9.13.3 + MongoDB driver 7.9.1 | Acceso a MongoDB 7 (colecciones/vistas U2) |
| Zod | Validación de payloads y parámetros |
| JWT (`jsonwebtoken`) + bcrypt | Autenticación, hash seguro, expiración, `token_version` |
| GraphQL HTTP + `graphql` | Endpoint `/graphql` y consultas/mutaciones MongoDB |
| OpenAPI 3.0.3 + swagger-ui-express | Contrato `/openapi.json` y UI `/docs` |
| Docker / Docker Compose | Orquestación de servicios y red `natalia-nosql_nosql_net` |
| Archify v3.2 | Diagramas/artefactos visuales (arquitectura exportada) |
| Node.js test runner | Suite local actual (162 pruebas aprobadas en 11 suites); no sustituye los 53 casos académicos contra VPS/Swagger |

## 8. Modelo relacional SQL

![Modelo relacional](docs/assets/diagramas/modelo-relacional.svg)

- **25 tablas originales** preservadas del E-Commerce (usuarios, personas, catálogo, pedidos, pagos, envíos, cancelaciones, devoluciones, reembolsos, logs, etc.).
- **3 tablas técnicas U3:** `tb_u3_schema_migrations`, `tb_u3_hybrid_operations`, `tb_u3_simulation_jobs`.
- **231,447 registros originales** verificados tabla por tabla tras importar y restaurar el respaldo nativo en PostgreSQL 16.

Documentación: [ERD temáticos Archify](docs/archify/README.md) · [Matriz de 39 relaciones y cardinalidades](docs/matrices/Matriz_Relaciones_SQL.md) · [Adaptación Base_Final](docs/modelo-relacional/Adaptacion_Base_Final.md) · [Equivalencia SQL](docs/modelo-relacional/Equivalencia_Objetos_SQL.md) · [Backups README](Backups/README.md) · [Diccionario SQL](docs/diccionarios/Diccionario_SQL.md). [Referencias históricas U2 por documento](docs/evidencias/validacion-u3/referencias-historicas-u2-20261209.json).

## 9. Schemas NoSQL

| Colección | Propósito | Referencia SQL |
|---|---|---|
| `col_users_adress` | Domicilios de usuario (embebidos/componentes) | `user_id` → `tb_users.id` |
| `col_products_reviews` | Reseñas/comentarios de productos | `user_id` → `tb_users.id`, `product_id` → `tb_products.id` |
| `col_shipment_tracking` | Seguimiento de envíos y eventos | `order_id` → `tb_orders.id`, `seller_user_id` → vendedor SQL |
| `col_logs` | Bitácora NoSQL/API/GraphQL | `request_id` correlacionado con SQL |

Vistas conservadas: `vw_user_addresses`, `vw_public_reviews`, `vw_seller_reviews`, `vw_shipments_in_transit`, `vw_logs_denied`.

Documentación: [Schemas NoSQL](docs/schemas/Schemas_NoSQL.md) · [Diccionario NoSQL](docs/diccionarios/Diccionario_NoSQL.md) — [MongoDB scripts](mongodb/).

## 10. Integración híbrida SQL–NoSQL

![Integración híbrida](docs/assets/diagramas/integracion-hibrida.svg)

- **Perfil híbrido:** `GET /api/v1/users/{id}/profile` combina usuario SQL + domicilios Mongo.
- **Detalle producto:** `GET /api/v1/products/{id}/detail` combina producto/categoría SQL + reseñas Mongo.
- **Detalle pedido:** `GET /api/v1/orders/{id}/detail` combina pedido SQL + tracking Mongo.
- **Escritura híbrida:** `POST /api/v1/orders` usa transacción SQL + outbox (`tb_u3_hybrid_operations`) + `Idempotency-Key`. Si falla MongoDB responde 202/PENDING y se reconcilia con `POST /api/v1/hybrid/operations/{id}/reconcile`.

## 11. Roles y privilegios

![Roles y privilegios](docs/assets/diagramas/roles-privilegios.svg)

| Rol | Auth | Acceso principal |
|---|---|---|
| `not_registered` | No | Catálogo público, health, docs |
| `common` | JWT | Perfil propio y lecturas permitidas |
| `buyer` | JWT | Perfil propio, domicilios, carrito, compras, reseñas y tracking propio |
| `seller` | JWT | Gestión de productos/envíos propios |
| `support` | JWT | Lectura operativa y auditoría (sin escrituras de negocio) |
| `admin` | JWT | Gestión operativa, usuarios, catálogos y consultas |
| `superadmin` | JWT | Control total, simulación masiva, reconciliación y configuración sensible |

Detalle: [Matriz de roles y permisos](docs/matrices/Matriz_Roles_Permisos.md).

## 12. Autenticación JWT

![Flujo JWT](docs/assets/diagramas/flujo-jwt.svg)

- Login: `POST /api/v1/auth/login` (bcrypt en producción; transición de MD5 deshabilitada).
- Claims: `sub`, `role`, `token_version`, `iat`, `exp`, `iss`, `aud`.
- Errores seguros: 401/403/423 según caso; sin revelar secretos.
- Control de propiedad en recursos de usuario/orden/producto.

## 13. Catálogo de endpoints REST

Base en Compose: `http://127.0.0.1:3002/api/v1`. Base pública verificada: `https://xicode.site/api240537/api/v1`.

| Dominio | Endpoints (ejemplos) | Acceso |
|---|---|---|
| Auth | `/auth/login`, `/auth/me` | Público / JWT |
| Usuarios | `/users`, `/users/{id}`, `/users/{id}/profile` | Admin/self según caso |
| Productos/Categorías | `/products*`, `/products/{id}/detail`, `/products/{id}/reviews*`, `/categories*` | Público lectura / Seller-Admin escritura |
| Carrito/Pedidos | `/cart*`, `/orders*` | Buyer/Admin/self |
| Pagos/Envíos/Postventa | `/payments*`, `/shipments*`, `/cancellations*`, `/returns*`, `/refunds*` | Roles operativos |
| Híbrido/Simulación | `/hybrid/operations*`, `/simulation/*` | Admin/Superadmin |
| Auditoría | `/logs/sql`, `/logs/nosql`, `/logs/requests/{requestId}` | Support/Admin/Superadmin |
| Recursos | `/resources/{resource}`, `/resources/users/{userId}/payment-methods*` | Según recurso |

Referencia completa: `docs/openapi.json` (82 rutas, 124 operaciones y 61 schemas; generado desde `api/src/docs/openapi.js`).

## 14. Swagger UI y OpenAPI

- **Swagger UI:** `/docs`
- **OpenAPI JSON:** `/openapi.json`
- **OpenAPI YAML:** `/openapi.yaml`
- Especificación: OpenAPI 3.0.3, 82 rutas, 124 operaciones, 61 schemas y 22 etiquetas, Bearer JWT (`bearerAuth`).

![Despliegue](docs/assets/diagramas/despliegue-docker.svg)

## 15. GraphQL

- Endpoint: `/graphql` (Apollo Sandbox en entorno de desarrollo).
- Consultas/mutaciones sobre colecciones MongoDB conservadas (U2) con revalidación de actor en PostgreSQL y auditoría en `col_logs`.
- Regla de seguridad: operaciones protegidas fallan cerrado si no se puede verificar identidad/estado/rol en PostgreSQL.

## 16. Simulación masiva

![Simulación masiva](docs/assets/diagramas/simulacion-masiva.svg)

- Endpoints: `/api/v1/simulation/users|products|orders|full` y consulta de jobs.
- Solo `superadmin` (JWT + RBAC). Límite por request y lotes (`SIMULATION_BATCH_SIZE`).
- Registra jobs en `tb_u3_simulation_jobs` con conteos, duración y estado.

## 17. Auditoría y trazabilidad

![Auditoría correlacionada](docs/assets/diagramas/auditoria-correlacionada.svg)

- SQL: `tb_logs` (triggers/funciones/auditoría de aplicación).
- NoSQL: `col_logs` (API/GraphQL/híbrido/simulación).
- Correlación por `request_id` / `requestId` y consulta `GET /api/v1/logs/requests/{requestId}`.
- Sin secretos/JWT/passwords en logs.

## 18. Organización de carpetas

```text
API/
├── README.md
├── ESTADO_IMPLEMENTACION.md        # acceso al seguimiento canónico en docs/
├── Reporte_Unidad3_Equipo.pdf
├── Reporte_Unidad3_Equipo.docx
├── docker-compose.yml           # Punto de entrada Compose v2.20+
├── docker-compose.u3.yml        # Manifiesto compatible con scripts actuales
├── Dockerfile.migrations
├── .env.example
├── Backups/                      # Base_Final.sql local/sensible (no versionar)
├── api/                          # REST Express + Sequelize/Mongoose + Swagger
├── graphql/                      # GraphQL conservado
├── mongodb/                      # Roles/validadores/Índices/vistas/validación
├── sql/                          # migrations/ + roles/
├── scripts/                      # migracion/despliegue/respaldos/verificacion/instalacion
├── docs/                         # documentación y seguimiento canónico
│   ├── ESTADO_IMPLEMENTACION.md
│   ├── evidencias/               # índice y registros depurados
│   ├── diccionarios/index.html   # buscador de tablas y colecciones
│   ├── openapi.json
│   └── openapi.yaml
├── docs/assets/                  # banners, identidad visual y diagramas
├── docs/referencias/ejemplo-api/ # 36 imágenes de referencia (no evidencia)
├── tests/                        # unitarias/contrato/runtime/casos
```

El código Compose conserva el nombre `docker-compose.u3.yml` para compatibilidad con los scripts y el proyecto persistente desplegado. La guía de operación está en [docs/operacion/Operacion_VPS.md](docs/operacion/Operacion_VPS.md).

El punto de entrada de raíz incluye el manifiesto de despliegue existente y conserva los nombres del proyecto, red y volumen. Requiere Docker Compose v2.20 o posterior. Los entrypoints de raíz y `deploy/` validaron con `docker compose config --quiet` en el VPS (Compose v5.6.0); ambos resolvieron los mismos tres servicios. En esta computadora no hay Docker local, por lo que la validación fue remota y no se usaron los wrappers para iniciar servicios.


## 19. Instalación y configuración

Desde `API/`, instala Node.js 22, npm y Python 3.11 o posterior. Usa Docker Compose, PostgreSQL 16 y MongoDB 7 para la ejecución con motores.

- Ubuntu: `bash scripts/instalacion/install_local.sh`.
- Windows PowerShell: `& ./scripts/instalacion/install_local.ps1`.
- Completa `.env` desde `.env.example` con secretos aleatorios e independientes. Usa credenciales de aplicación para REST y GraphQL. Documenta la administración de la base en un canal privado.

## 20. Conversión y verificación local

Coloca una copia autorizada del respaldo original en `Backups/Base_Final.sql` y comprueba su SHA-256. Se conserva fuera del índice Git, al igual que los dos SQL con datos generados.

```text
python scripts/migracion/convert_mysql_dump.py --keep-full
python -m unittest discover -s tests -p test_convert_mysql_dump.py -v
npm test
```

Si faltan los archivos privados, los controles históricos fallan y se deben ejecutar después de recuperar la copia. En PowerShell, `npm.cmd test` permite ejecutar las pruebas cuando la política de ejecución deshabilita `npm.ps1`.

## 21. Despliegue con Docker Compose

El proyecto comparte la red `natalia-nosql_nosql_net`. El puerto del host para PostgreSQL, REST y GraphQL es 55432, 3002 y 4001, respectivamente. Todos escuchan en loopback. Comprueba primero los respaldos de U2, los nombres de servicio y la existencia del volumen U3.

En un volumen nuevo, ejecuta solo PostgreSQL, aplica las seis migraciones mediante el runner e importa el SQL de datos verificado una sola vez. Comprueba conteos, FK y secuencias mediante [verify_pg_history.sql](scripts/verificacion/verify_pg_history.sql). Aplica [los privilegios SQL](sql/roles/010_db_roles.sql) y crea logins separados para REST y GraphQL. Si el volumen ya existe, inspecciona antes de repetir cualquier carga.

Restaura el archivo MongoDB en el espacio de nombres dedicado `db_test_u3` con `mongorestore` y aplica los scripts `01` a `04` y luego `00` con una cuenta administrativa temporal. Las cuentas permanentes y los flujos SQL–NoSQL operan sobre ese espacio U3. Consulta la [matriz de referencias](docs/matrices/Matriz_Referencias_SQL_NoSQL.md).

Para reprocesar auditor?a JSONL pendiente con motores disponibles: `docker compose -f docker-compose.u3.yml exec -T u3-api npm run audit:replay`. Revisa su salida no sensible y la consulta correlacionada antes de dar por conciliados los eventos.

Tras preparar las dos bases, inicia las aplicaciones con `bash scripts/despliegue/deploy_u3.sh` o `& ./scripts/despliegue/deploy_u3.ps1`. Si `/ready` falla, revisa primero los DNS internos y las credenciales específicas del servicio. El fragmento activo de `xicode.site` está documentado en [deploy/nginx/xicode-api240537.locations.conf](deploy/nginx/xicode-api240537.locations.conf); el virtual host conserva su sitio principal y el host SSLIP continúa disponible.

<a id="22-urls-y-servicios"></a>



El 11 de diciembre de 2026 se comprobó desde el VPS la resolución DNS de `xicode.site`, HTTPS con validación TLS normal y las respuestas bajo `/api240537`. La raíz redirige a Swagger; el sitio raíz del dominio no se reemplazó. Chrome headless cargó y renderizó la interfaz pública; [la captura de Swagger UI](docs/evidencias/validacion-u3/swagger-ui-xicode-site-20261211.png) documenta la portada y el servidor configurado. No se ejecutó Try it out ni se usó una sesión autenticada desde navegador.

Comprobación actual desde el VPS: Swagger, OpenAPI, CSS, Health y Ready devolvieron HTTP 200; la raíz devolvió 308 hacia Swagger; GraphQL devolvió `data.mensaje`; el host SSLIP anterior conservó `/ready` HTTP 200. La comprobación de interfaz desde un navegador externo sigue pendiente.

Apollo Sandbox abre desde el enlace de cada unidad. Envía las operaciones al endpoint de esa unidad en `xicode.site`. Las lecturas públicas permiten probar sin credenciales. Para operaciones protegidas usa el encabezado `Authorization: Bearer <token>` en **Headers**. U2 usa su token de acceso existente y U3 usa el JWT emitido por REST. Los ejemplos y la evidencia de GQL-01 y GQL-02 están en la [guía de demostración](docs/GUIA_DEMOSTRACION_DOCENTE.md#graphql-en-xicodesite).

### Acceso administrativo

- **pgAdmin.** El [explorador](https://xicode.site/pgadmin/browser/) usa una cuenta de pgAdmin para PostgreSQL U2 `ecommerce` y U3 `ecommerce_u3`.
- **Mongo Express.** Autenticación HTTP Basic en Nginx y acceso de solo lectura a `db_test` y `db_test_u3`.

pgAdmin redirige al formulario de inicio de sesión. Mongo Express pide autenticación HTTP antes de servir la interfaz y los recursos estáticos. Los puertos de administración y de bases de datos del proyecto escuchan en la interfaz local del VPS. Consulta el [estado de la incidencia](docs/ESTADO_IMPLEMENTACION.md#incidencia-de-acceso-administrativo).

## 23. Pruebas y verificación

Consulta la [matriz de los casos académicos](docs/matrices/Matriz_Casos_Prueba.md), la [matriz de cumplimiento](docs/matrices/Matriz_Cumplimiento_U3.md) y [los registros de ejecución](docs/evidencias/validacion-u3/). Los resultados unitarios y los resultados HTTP contra motores reales se registran por separado.

## 24. Evidencias

- Índice: [docs/evidencias/INDICE_EVIDENCIAS.md](docs/evidencias/INDICE_EVIDENCIAS.md)
- [Captura de la interfaz Swagger UI](docs/evidencias/validacion-u3/swagger-ui-xicode-site-20261211.png) (render de navegador; no acredita Try it out).
- [Diccionario de datos HTML](docs/diccionarios/index.html) con búsqueda de 28 tablas SQL y cuatro colecciones MongoDB.
- [OpenAPI YAML](docs/openapi.yaml), exportado desde la misma fuente que [OpenAPI JSON](docs/openapi.json).
- [Guía oficial de práctica](docs/referencias/Guia_Practica_Unidad_3_API_Hibrida_ECommerce_UTXJ.pdf).
- Guia de demostracion docente y tabla manual de los 53 casos: [docs/GUIA_DEMOSTRACION_DOCENTE.md](docs/GUIA_DEMOSTRACION_DOCENTE.md)
- Guía de capturas pendientes: [docs/evidencias/GUIA_CAPTURAS_PENDIENTES.md](docs/evidencias/GUIA_CAPTURAS_PENDIENTES.md)
- Carpetas 01–13 preparadas para arquitectura, modelado, auth, CRUD SQL/NoSQL, híbrido, GraphQL, simulación, auditoría, Swagger, despliegue, pruebas y control de versiones.

## 25. Control de versiones y entrega


- [Reporte académico Word editable](Reporte_Unidad3_Equipo.docx)
- [Reporte académico PDF](Reporte_Unidad3_Equipo.pdf)
- [Fuente editable del reporte](docs/reporte/Reporte_Unidad3_Equipo.html)
- [Seguimiento reproducible](docs/ESTADO_IMPLEMENTACION.md)
- [Índice HTML consultable del diccionario](docs/diccionarios/index.html), [Diccionario SQL](docs/diccionarios/Diccionario_SQL.md) y [Diccionario MongoDB](docs/diccionarios/Diccionario_NoSQL.md)
- [Archify](docs/archify/README.md)
- [Conciliacion historica SQL-NoSQL](docs/evidencias/validacion-u3/referencias-historicas-u2-20261209.json)
- [Replay SQL en VPS](docs/evidencias/validacion-u3/replay-auditoria-vps-20261209.json)
- [Auditoria de dependencias](docs/evidencias/validacion-u3/dependencias-vps-20261209.json)
