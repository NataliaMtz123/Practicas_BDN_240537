# API Híbrida E-Commerce — Unidad 3

![Banner E-Commerce U3](assets/banners/banner-ecommerce-u3.svg)

[![Node.js](https://img.shields.io/badge/Node.js-20%2B-339933?logo=node.js&logoColor=white)](https://nodejs.org/)
[![Express](https://img.shields.io/badge/Express-4.x-000000?logo=express&logoColor=white)](https://expressjs.com/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-4169E1?logo=postgresql&logoColor=white)](https://www.postgresql.org/)
[![MongoDB](https://img.shields.io/badge/MongoDB-7.0-47A248?logo=mongodb&logoColor=white)](https://www.mongodb.com/)
[![Sequelize](https://img.shields.io/badge/Sequelize-6-52B0E7?logo=sequelize&logoColor=white)](https://sequelize.org/)
[![Mongoose](https://img.shields.io/badge/Mongoose-8-880000?logo=mongoose&logoColor=white)](https://mongoosejs.com/)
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
| Repositorio | `Practicas_BDN_240537` (privado) |
| Rama de trabajo | `Manual_VPS_API_Hibrida` |
| Fecha de actualización | 2026-12-07 |

---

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

La base oficial es `Backups/Base_Final.sql` (MySQL 8.0.44, 25 tablas, 231,425 registros originales). Se adapta a PostgreSQL 16 en una base dedicada `ecommerce_u3` sin modificar el respaldo original ni la base `ecommerce` de la Unidad 2. MongoDB conserva la base `db_test` y las colecciones/vistas de la Unidad 2.

## 2. Planteamiento y justificación

El E-Commerce requiere consistencia transaccional (usuarios, pedidos, pagos, inventario) y flexibilidad documental (domicilios, reseñas, tracking, logs). Una arquitectura híbrida SQL–NoSQL permite conservar integridad referencial donde es crítica y agilidad de esquema donde la información evoluciona. La Unidad 3 consolida esta integración en una API segura, documentada y desplegable en VPS.

## 3. Objetivo general

Implementar, documentar y dejar verificable una API híbrida segura que cubra las fases A–J de la guía de la Unidad 3, integrando PostgreSQL 16, MongoDB 7, JWT, RBAC, control de propiedad, GraphQL, Swagger, simulación masiva y auditoría correlacionada, con artefactos técnicos y reporte académico.

## 4. Objetivos específicos

- **Adaptar** `Base_Final.sql` a PostgreSQL 16 preservando las 25 tablas originales, 231,425 registros, restricciones, Índices, vistas, triggers y procedimientos.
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

![Arquitectura tecnológica](assets/diagramas/arquitectura-tecnologica.svg)

La arquitectura conserva la red Docker de la Unidad 2 (`natalia-nosql_nosql_net`) y agrega servicios de la Unidad 3:
- **Cliente externo** (Swagger UI, Bruno, curl, evaluador) → HTTPS.
- **Nginx/Proxy HTTPS** (dominio institucional, TLS 443) → enruta a API REST y GraphQL.
- **API REST U3 (Express, puerto 3000)** → JWT/RBAC, validación Zod, Sequelize, Mongoose, auditoría, simulación.
- **GraphQL U3 (GraphQL HTTP, puerto 4000)** → consultas/mutaciones MongoDB, revalidación de actor en PostgreSQL, fail-closed en protegidos.
- **PostgreSQL 16 (`u3-postgres`)** → `ecommerce_u3` (25 tablas originales + 3 técnicas).
- **MongoDB 7 (`mongodb`)** → `db_test` (4 colecciones + 5 vistas, conservado U2).
- **pgAdmin 9** y **Mongo Express** (accesos administrativos restringidos).
- **Volúmenes persistentes** separados: `ecommerce-u3_postgres_data` y volúmenes existentes de U2.

Artefactos: [Arquitectura Archify JSON](docs/archify/arquitectura-u3.json) — [HTML](docs/archify/arquitectura-u3.html) · [Índice docs](docs/README.md) · [Matriz de cumplimiento](docs/matrices/Matriz_Cumplimiento_Unidad3.md).

## 7. Tecnologías implementadas

| Tecnología | Uso real en el proyecto |
|---|---|
| Node.js 20+ / npm | Runtime y scripts (`api/`, `graphql/`, `scripts/`, `tests/`) |
| Express 4 | API REST, middlewares, rutas y Swagger UI |
| Sequelize 6 + `pg` | ORM/acceso PostgreSQL 16 para entidades SQL |
| Mongoose 8 + MongoDB driver | Acceso a MongoDB 7 (colecciones/vistas U2) |
| Zod | Validación de payloads y parámetros |
| JWT (`jsonwebtoken`) + bcrypt | Autenticación, hash seguro, expiración, `token_version` |
| GraphQL HTTP + `graphql` | Endpoint `/graphql` y consultas/mutaciones MongoDB |
| OpenAPI 3.0.3 + swagger-ui-express | Contrato `/openapi.json` y UI `/docs` |
| Docker / Docker Compose | Orquestación de servicios y red `natalia-nosql_nosql_net` |
| Archify v3.2 | Diagramas/artefactos visuales (arquitectura exportada) |
| Jest | Pruebas unitarias/contrato (144 pruebas locales reportadas) |

## 8. Modelo relacional SQL

![Modelo relacional](assets/diagramas/modelo-relacional.svg)

- **25 tablas originales** preservadas del E-Commerce (usuarios, personas, catálogo, pedidos, pagos, envíos, cancelaciones, devoluciones, reembolsos, logs, etc.).
- **3 tablas técnicas U3:** `tb_u3_schema_migrations`, `tb_u3_hybrid_operations`, `tb_u3_simulation_jobs`.
- **231,425 registros originales** reportados en manifiesto de conversión; validación real en PG16 pendiente de ejecución en entorno con motor.

Documentación: [Adaptación Base_Final](docs/modelo-relacional/Adaptacion_Base_Final.md) · [Equivalencia SQL](docs/modelo-relacional/Equivalencia_Objetos_SQL.md) · [Backups README](Backups/README.md) · [Diccionario SQL](docs/diccionarios/Diccionario_SQL.md).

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

![Integración híbrida](assets/diagramas/integracion-hibrida.svg)

- **Perfil híbrido:** `GET /api/v1/users/{id}/profile` combina usuario SQL + domicilios Mongo.
- **Detalle producto:** `GET /api/v1/products/{id}/detail` combina producto/categoría SQL + reseñas Mongo.
- **Detalle pedido:** `GET /api/v1/orders/{id}/detail` combina pedido SQL + tracking Mongo.
- **Escritura híbrida:** `POST /api/v1/orders` usa transacción SQL + outbox (`tb_u3_hybrid_operations`) + `Idempotency-Key`. Si falla MongoDB responde 202/PENDING y se reconcilia con `POST /api/v1/hybrid/operations/{requestId}/reconcile`.

## 11. Roles y privilegios

![Roles y privilegios](assets/diagramas/roles-privilegios.svg)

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

![Flujo JWT](assets/diagramas/flujo-jwt.svg)

- Login: `POST /api/v1/auth/login` (bcrypt; migración controlada de hash legacy).
- Claims: `sub`, `role`, `token_version`, `iat`, `exp`, `iss`, `aud`.
- Errores seguros: 401/403/423 según caso; sin revelar secretos.
- Control de propiedad en recursos de usuario/orden/producto.

## 13. Catálogo de endpoints REST

Base local: `http://localhost:3000/api/v1` (VPS/HTTPS: pendiente de verificación real).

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

Referencia completa: `docs/openapi.json` (71 rutas, 52 schemas).

## 14. Swagger UI y OpenAPI

- **Swagger UI:** `/docs`
- **OpenAPI JSON:** `/openapi.json`
- **OpenAPI YAML:** `/openapi.yaml`
- Especificación: OpenAPI 3.0.3, 71 rutas, 52 schemas, Bearer JWT (`bearerAuth`).

![Despliegue](assets/diagramas/despliegue-docker.svg)

## 15. GraphQL

- Endpoint: `/graphql` (Apollo Sandbox en entorno de desarrollo).
- Consultas/mutaciones sobre colecciones MongoDB conservadas (U2) con revalidación de actor en PostgreSQL y auditoría en `col_logs`.
- Regla de seguridad: operaciones protegidas fallan cerrado si no se puede verificar identidad/estado/rol en PostgreSQL.

## 16. Simulación masiva

![Simulación masiva](assets/diagramas/simulacion-masiva.svg)

- Endpoints: `/api/v1/simulation/users|products|orders|full` y consulta de jobs.
- Solo `superadmin` (JWT + RBAC). Límite por request y lotes (`SIMULATION_BATCH_SIZE`).
- Registra jobs en `tb_u3_simulation_jobs` con conteos, duración y estado.

## 17. Auditoría y trazabilidad

![Auditoría correlacionada](assets/diagramas/auditoria-correlacionada.svg)

- SQL: `tb_logs` (triggers/funciones/auditoría de aplicación).
- NoSQL: `col_logs` (API/GraphQL/híbrido/simulación).
- Correlación por `request_id` / `requestId` y consulta `GET /api/v1/logs/requests/{requestId}`.
- Sin secretos/JWT/passwords en logs.

## 18. Organización de carpetas

```text
API/
├── README.md
├── ESTADO_IMPLEMENTACION.md
├── Reporte_Unidad3_Equipo.pdf
├── docker-compose.u3.yml
├── Dockerfile.migrations
├── .env.example
├── Backups/                      # Base_Final.sql local/sensible (no versionar)
├── api/                          # REST Express + Sequelize/Mongoose + Swagger
├── graphql/                      # GraphQL conservado
├── mongodb/                      # Roles/validadores/Índices/vistas/validación
├── sql/                          # migrations/ + roles/
├── scripts/                      # migracion/despliegue/respaldos/verificacion/instalacion
├── docs/                         # openapi, archify, diccionarios, schemas, matrices, pruebas
├── assets/                       # banners, branding, diagramas
├── evidencias/                   # 01..13 con Índices
├── referencias/ejemplo-api/      # 36 imagenes de referencia (no evidencia)
├── tests/                        # unitarias/contrato/runtime/casos
```

## 19. Instalación y configuración

```bash
# desde API/
npm install
cp .env.example .env
# Completar secretos/credenciales locales (no commitear .env)
```

Requisitos: Node.js 20+, npm. Para ejecución real completa: Docker/Compose + PostgreSQL 16 + MongoDB 7 (o stack U3). 

## 20. Ejecución local y migraciones

```bash
# Migraciones SQL (requiere PostgreSQL accesible)
npm run db:migrate
npm run db:migrate:status

# Validadores/Índices/vistas Mongo (requiere Mongo accesible)
npm run mongo:schema

# API REST
npm run api:dev

# GraphQL
npm run graphql:dev
```

## 21. Despliegue con Docker Compose

Usar `docker-compose.u3.yml` en la red `natalia-nosql_nosql_net` (infra U2 existente). **No ejecutar `docker compose down -v`.**

```bash
# Ejemplo (VPS/host autorizado)
docker compose -f docker-compose.u3.yml --env-file .env up -d --build
docker compose -f docker-compose.u3.yml --profile tools run --rm u3-migrate
docker compose -f docker-compose.u3.yml --profile tools run --rm u3-mongo-schema
```

Scripts de apoyo: [`scripts/despliegue/`](scripts/despliegue/), [`scripts/respaldos/`](scripts/respaldos/), [`scripts/verificacion/`](scripts/verificacion/).

## 22. URLs y servicios

| Servicio | URL local (referencia) | Estado |
|---|---|---|
| API REST | `http://localhost:3000` | Código listo; ejecución real depende de entorno |
| Swagger UI | `http://localhost:3000/docs` | Contrato local disponible |
| OpenAPI JSON | `http://localhost:3000/openapi.json` | Disponible en repo (`docs/openapi.json`) |
| GraphQL | `http://localhost:4000/graphql` | Código listo; ejecución real depende de entorno |
| Swagger/HTTPS VPS | `https://<dominio>/docs` | **Pendiente de despliegue/verificación real** |

No se publican URLs remotas como verificadas porque no hubo ejecución remota en esta sesión.

## 23. Pruebas y verificación

| Métrica | Valor |
|---|---|
| Pruebas automatizadas (reporte usuario) | **144 aprobadas / 0 fallidas / 144 total** |
| Evidencia | `tests/.artifacts/unit-results.json` (2026-12-07) |
| Duración reportada | 3561 ms |
| OpenAPI | 71 rutas / 52 schemas |

Ejecución local de referencia:
```bash
npm test
```

Estado de casos académicos PDF (53): ver [Matriz de casos de prueba](docs/matrices/Matriz_Casos_Prueba.md). Las 144 pruebas locales no sustituyen la verificación integral en motores reales/VPS.

## 24. Evidencias

- Índice: [evidencias/INDICE_EVIDENCIAS.md](evidencias/INDICE_EVIDENCIAS.md)
- Guía de capturas pendientes: [evidencias/GUIA_CAPTURAS_PENDIENTES.md](evidencias/GUIA_CAPTURAS_PENDIENTES.md)
- Carpetas 01–13 preparadas para arquitectura, modelado, auth, CRUD SQL/NoSQL, híbrido, GraphQL, simulación, auditoría, Swagger, despliegue, pruebas y control de versiones.

## 25. Control de versiones

- Rama: `Manual_VPS_API_Hibrida`
- No se realiz? merge/push.
- No se us? `git add .` global.
- Regla de seguridad: no commitear `.env`, secretos, JWT, contraseñas, hashes ni respaldos sensibles.
- `Backups/Base_Final.sql` es local/sensible y ya está en `.gitignore`; además aparece rastreado históricamente por Git y requiere retiro seguro del Índice (`git rm --cached`) con autorización/entorno adecuado, sin borrar el archivo local.

## 26. Estado actual

| Componente | Estado |
|---|---|
| Migraciones/artefactos SQL | Implementado localmente; restauración real en PG16 pendiente |
| API REST + OpenAPI/Swagger | Implementado; contrato disponible |
| JWT/RBAC/roles | Implementado; pruebas runtime pendientes |
| CRUD SQL/NoSQL + híbrido | Implementado; pruebas con motores reales pendientes |
| GraphQL seguro | Implementado; prueba real/VPS pendiente |
| Simulación/auditoría | Implementado; ejecución real pendiente |
| Archify arquitectura | Exportada (HTML + recibos) |
| Archify ERD final | Candidato JSON creado; exportación final pendiente de ajuste de layout |
| Reporte PDF | Generado localmente; requiere actualización con evidencias remotas finales |
| Despliegue VPS/HTTPS | Pendiente (requiere autorización y acceso) |

## 27. Conclusiones

Nuestro equipo dej? una base técnica y documental sólida para la Unidad 3: migraciones PostgreSQL derivadas de `Base_Final.sql`, API REST modular, GraphQL conservado con controles de seguridad, auditoría correlacionada, simulación masiva, contrato OpenAPI y documentación técnica. La validación integral final depende de ejecutar pruebas reales con PostgreSQL/MongoDB y del despliegue autorizado en VPS con evidencia HTTPS.
