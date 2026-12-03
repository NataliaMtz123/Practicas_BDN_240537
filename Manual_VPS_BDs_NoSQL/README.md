# Manual VPS: bases de datos SQL y NoSQL

Proyecto académico de la Universidad Tecnológica de Xicotepec de Juárez para la asignatura Optativa I. Bases de Datos en la Nube, Unidad 2. El escenario de aplicación es un E-Commerce y la arquitectura combina PostgreSQL con MongoDB.

## Datos académicos

- Programa: Ingeniería en Tecnologías de la Información e Innovación Digital.
- Grupo: 7A-IDGDS.
- Docente: M.T.I. Marco A. Ramírez Hernández.
- Estudiante responsable: Ingrid Natalia Martínez Carrasco, matrícula 240537.
- Equipo: Uriel Leonardo González Hernández; Jorge Olaf García Quiroga; Yazmin Ariana Esquivel Márquez; Ingrid Natalia Martínez Carrasco; Yhostin Manuel Ramírez González; Cristopher Joseph Escamilla Vargas.
- Repositorio: `Practicas_BDN_240537`, rama `Manual_VPS_BDs_NoSQL`.

## Arquitectura y servicios

El proyecto `natalia-nosql` de Docker Compose integra PostgreSQL, pgAdmin, MongoDB, Mongo Express y GraphQL. Nginx publica interfaces mediante HTTPS en `xicode.site`. Los puertos de PostgreSQL, MongoDB y GraphQL se enlazan a `127.0.0.1` en el VPS.

| Servicio | Dirección |
|---|---|
| pgAdmin | <https://xicode.site/pgadmin/browser/> |
| Mongo Express | <https://xicode.site/express/db/db_test/> |
| GraphQL / Apollo Sandbox | <https://xicode.site/graphql> |
| GraphQL de compatibilidad y seguimiento | <https://xicode.site/graphql?version=1> |

Mongo Express y pgAdmin solicitan autenticación. Mongo Express autentica en Nginx con Basic Auth y usa una única identidad fija de MongoDB para las solicitudes; las credenciales HTTP no se mapean a usuarios MongoDB distintos. El catálogo de Mongo Express funciona, pero la versión estable 1.0.2 redirige al abrir vistas por un error al pedir estadísticas de una vista. La cuenta `evaluador_lectura` permanece limitada. La corrección probada en aislamiento y la cuenta de evaluación dedicada están pendientes de aprobación de despliegue; véase [incidente](auditoria/INCIDENTE_MONGO_EXPRESS_20261203.md) y [propuesta](auditoria/PROPUESTA_MONGO_EXPRESS_LECTURA_EVALUACION.md). GraphQL responde por HTTPS; las consultas de reseñas y seguimiento son públicas y la consulta de domicilios requiere Bearer.

## Datos y consistencia

### PostgreSQL `ecommerce`

La base conserva exactamente cuatro tablas públicas y 33 filas:

| Tabla | Filas |
|---|---:|
| `tb_users` | 10 |
| `tb_products` | 10 |
| `tb_buyer_orders` | 10 |
| `tb_logs` | 3 |

El usuario técnico de referencias SQL de GraphQL tiene permisos de lectura por columna para IDs, SKU, vendedor y estado de orden. No tiene permiso para leer la fila completa de `tb_users`.

### MongoDB `db_test`

El catálogo operativo contiene cuatro colecciones nativas, cinco vistas y la colección interna `system.views`:

- Colecciones: `col_logs`, `col_products_reviews`, `col_shipment_tracking`, `col_users_adress`.
- Vistas: `vw_logs_denied`, `vw_public_reviews`, `vw_seller_reviews`, `vw_shipments_in_transit`, `vw_user_addresses`.
- Conteos funcionales verificados: 10 domicilios, 10 reseñas y 10 seguimientos.

Los identificadores de usuario, producto y orden se cotejan con PostgreSQL. Domicilios, comentarios, calificaciones y detalles de transporte son datos documentales de demostración. Todas las reseñas tienen `verified_purchase: false`; no se atribuyen a compras que la estructura SQL no demuestra. La orden 10 está cancelada y no tiene seguimiento.

El inventario y los resultados por documento están en [auditoría SQL–NoSQL](auditoria/CONSISTENCIA_SQL_NOSQL.md), [manifiesto de carga](auditoria/MANIFIESTO_EXTRACCION.json), [resultado idempotente](auditoria/MANIFIESTO_IDEMPOTENCIA_PRODUCCION.json) y [reporte de consistencia](auditoria/MANIFIESTO_CONSISTENCIA_PRODUCCION.json).

## Tecnologías

Ubuntu Server 24.04.5 LTS; Docker Engine y Compose; PostgreSQL 16; pgAdmin 9; MongoDB 7.0.48; Mongo Express 1.0.2; Node.js 22; Express; GraphQL 16 y `graphql-http`; Apollo Sandbox; Nginx y TLS.

## Instalación y despliegue

Requisitos: Docker Engine/Compose y Git. Copiar `.env.example` a `.env`, establecer secretos distintos para cada servicio y no compartir el `.env` real. Para ETL instalar las dependencias enumeradas en [`scripts/requirements-etl.txt`](scripts/requirements-etl.txt).

```bash
cp .env.example .env
docker compose config -q
docker compose up -d
docker compose ps
```

En producción, la extracción de referencias usa `scripts/etl_postgresql_mongodb.py` y se ejecuta con `ETL_POSTGRES_DSN` y `ETL_MONGO_URI` suministrados fuera del repositorio:

```bash
python scripts/etl_postgresql_mongodb.py --environment-label isolated --manifest /ruta/privada/etl-dry.json
python scripts/etl_postgresql_mongodb.py --apply --environment-label isolated --manifest /ruta/privada/etl-apply.json
python scripts/etl_postgresql_mongodb.py --apply --environment-label isolated --manifest /ruta/privada/etl-repeat.json
python scripts/etl_postgresql_mongodb.py --verify --environment-label isolated --manifest /ruta/privada/etl-verify.json
```

El ETL es idempotente, comprueba referencias antes de escribir, conserva documentos ajenos y distingue campos SQL de atributos documentales académicos.

## MongoDB: esquemas, índices, vistas y roles

Los scripts reproducibles son `mongodb/01_users_roles.js` a `mongodb/06_tests_crud.js`. Los validadores de las tres colecciones funcionales son estrictos (`strict/error`); en producción se verificó el rechazo de documentos incompletos. Los índices y las vistas existentes se mantienen, y las consultas de referencia usan índices confirmados por `explain("executionStats")`.

Los siete roles de negocio (`superadmin`, `admin`, `seller`, `buyer`, `support`, `common`, `not_registered`) se aplican en GraphQL mediante grants Bearer con hash y vencimiento. No son roles nativos de MongoDB. Los roles nativos limitan cuentas de aplicación por colección y acción. `usuario_consulta` solo lee las vistas públicas. `evaluador_lectura` también puede listar el catálogo para Mongo Express y consultar metadatos de vistas; no puede leer domicilios ni logs. No se cambiaron contraseñas. Véase [matriz de privilegios](auditoria/MATRIZ_PRIVILEGIOS.md).

## GraphQL y autenticación

El endpoint principal mantiene cuatro consultas en `Root → Query`: `allReviews`, `reviewsByProduct(productId)`, `reviewsPaginated(page, limit)` y `userAddresses(userId)`. Apollo Sandbox inicia con `ExampleQuery`. El endpoint `?version=1` conserva `sendingTracking` y compatibilidad. `Root → Mutation` ofrece CREATE, UPDATE y DELETE para domicilio, reseña y seguimiento.

Las operaciones de escritura validan formato, referencias SQL, rol y propiedad. El token anterior de lectura para usuario 6 conserva su alcance de solo lectura. Los tokens temporales de prueba y los valores reales de credenciales se guardan fuera de Git, dentro de `auditoria/privado/`; no copiar esa carpeta al entregar el repositorio. El catálogo, ejemplos completos, encabezados y resultados comprobados están en [`graphql/consultas.md`](graphql/consultas.md).

## Auditoría y límites

`col_logs` registra eventos reales de ETL y GraphQL, incluidos accesos públicos, operaciones CRUD y denegaciones. GraphQL usa un usuario de escritura limitado a las tres colecciones funcionales y otra cuenta con inserción exclusiva en `col_logs`. Nginx sustituye `X-Real-IP` con `$remote_addr`; el API solo acepta ese encabezado cuando la conexión proviene de la puerta de enlace de proxy configurada. Si la IP no puede verificarse, se almacena `null`.

MongoDB Community 7.0.48 está desplegado como instancia independiente sin auditoría nativa integral. Lecturas/escrituras directas de mongosh y acciones de Mongo Express no generan automáticamente eventos en `col_logs`; solo se auditan los flujos instrumentados de GraphQL, ETL y scripts autorizados. No se activó replica set ni se cambió la edición.

## Acceso remoto seguro

MongoDB escucha en `127.0.0.1:27017`; no está publicado directamente a Internet. La guía para conectar desde Windows mediante túnel SSH, con ingreso interactivo de contraseña, está en [guía de evidencias](evidencias/GUIA_EVIDENCIAS_FINALES.md). La prueba externa con `mongosh` todavía debe ejecutarse desde la computadora del estudiante.

## Respaldos, persistencia y recuperación

Respaldos recientes de PostgreSQL, MongoDB, usuarios/roles, Compose, `.env` y código activo de GraphQL quedaron en un directorio privado del VPS con permisos restrictivos y sumas SHA-256 verificadas. Los respaldos históricos de 44 documentos se mantienen separados del catálogo operativo. Consultar [plan de recuperación](docs/PLAN_RECUPERACION.md).

La persistencia se comprobó reiniciando exclusivamente los cinco servicios Compose `natalia-nosql` (sin reiniciar el VPS ni otros proyectos). Antes y después permanecieron los mismos tres volúmenes, cuatro tablas/33 filas SQL, 30 documentos funcionales, roles, validadores, índices y cinco pipelines de vista. Véase el [informe comparativo de persistencia](auditoria/PRUEBA_PERSISTENCIA_20261203.md).

## Evidencias y estado de evaluación

La rúbrica oficial independiente `Lista_Verificacion_Unidad_2_NoSQL.pdf` no se encontró. La [matriz provisional de 56 indicadores](auditoria/MATRIZ_CUMPLIMIENTO_56_INDICADORES.md) se basa en la distribución facilitada en las instrucciones y no es una calificación oficial. La [guía final de evidencias](evidencias/GUIA_EVIDENCIAS_FINALES.md) identifica las capturas pendientes y la prueba externa mongosh que debe realizarse desde Windows.

## Estructura principal

```text
Manual_VPS_BDs_NoSQL/
├── README.md
├── docker-compose.yml
├── .env.example
├── graphql/                 # API, dependencias y catálogo GraphQL
├── mongodb/                 # seis scripts reproducibles y documentación
├── postgresql/               # scripts históricos; no se ejecutan en producción
├── scripts/                  # ETL y auditoría de consistencia
├── auditoria/                # manifiestos y matrices
├── evidencias/               # instrucciones para capturas reales
└── docs/                     # arquitectura, datos, seguridad y recuperación
```
