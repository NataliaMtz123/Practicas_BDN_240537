# Propuesta agrupada y resultado de ejecución en producción

**Fecha de auditoría:** 3 de diciembre de 2026 (UTC).  
**Estado:** autorizada por la estudiante y ejecutada el 3 de diciembre de 2026. Se conserva debajo el registro de hallazgos previos y el plan aprobado para trazabilidad.
**Alcance:** únicamente el proyecto Compose `natalia-nosql` de `xicode.site`.

Las cifras de las tablas de hallazgos y el plan de cambios representan el corte inicial anterior al despliegue, no el estado actual. Los resultados posteriores están en [la sección de ejecución](#8-resultado-real-de-ejecución) y [la auditoría final](AUDITORIA_FINAL.md).

## 1. Hallazgos comprobados

| Área | Estado observado en el VPS |
|---|---|
| PostgreSQL `ecommerce` | Cuatro tablas públicas: `tb_buyer_orders`, `tb_logs`, `tb_products`, `tb_users`; conteos 10, 3, 10 y 10 (33 en total). |
| MongoDB `db_test` | Diez elementos exactos: cuatro colecciones nativas, cinco vistas y `system.views`. |
| Colecciones funcionales (línea base) | `col_users_adress` 10; `col_products_reviews` 3; `col_shipment_tracking` 7; `col_logs` 59 en la última lectura inicial. |
| Referencias | Los 10 domicilios apuntan a usuarios 1–10. Las tres reseñas usan usuarios 2, 6 y 10 y productos 1, 5 y 9; `verified_purchase` es `false`. Los siete seguimientos apuntan a órdenes 1, 2, 3, 5, 6, 7 y 9, y sus vendedores coinciden con `tb_buyer_orders.seller_id`. |
| Órdenes sin seguimiento | Las órdenes 4 y 8 están pendientes y la 10 está cancelada. No se creará un envío para la orden cancelada. |
| Vistas | Las cinco existen y responden: `vw_logs_denied` 8; `vw_public_reviews` 3; `vw_seller_reviews` 0; `vw_shipments_in_transit` 2; `vw_user_addresses` 10. |
| JSON Schema | Los cuatro validadores examinados son estrictos (`strict/error`). `validate` aprobó los documentos presentes en las cuatro colecciones; un documento incompleto fue rechazado con error 121 y no quedó almacenado. |
| Auditoría | `col_logs` tiene 59 eventos al cierre de la inspección: ETL (20 pendientes, 20 éxitos y 6 lecturas) y GraphQL (8 denegaciones y 5 accesos autorizados). Los 59 carecen de `source_ip`; 13 no incluyen `previous_data` ni `new_data`. Las consultas públicas de reseñas y seguimiento no generan eventos. |
| Roles MongoDB | Autorización habilitada. `app_web` y `app_movil` tienen roles de lectura acotados; `bdn_etl_runner` puede leer/insertar/actualizar las tres colecciones de datos e insertar en logs; `bdn_graphql_auditor` solo inserta en logs. No están implementados como identidades de aplicación los siete roles comerciales requeridos. |
| GraphQL | La introspección del endpoint principal devuelve las cuatro consultas solicitadas y `mutationType: null`. Reseñas, filtro, paginación, seguimiento de compatibilidad y rechazo anónimo de domicilios respondieron. |
| Backups | Los dos archivos existentes pasaron `gzip -t` y la suma SHA-256 disponible coincidió. Restauré cada archivo en una base temporal distinta: ambos recuperaron 44 documentos; el archivo de `organizacion-dbtest` incluyó además seis colecciones nativas vacías y nueve vistas, para 16 elementos. Las bases temporales se eliminaron; no se modificaron los archivos de respaldo ni `db_test`. |
| Compose y recursos | Docker 29.9.1, Compose v5.6.0, Ubuntu 24.04.5, 4 CPU, 7.6 GiB RAM, 72 GB de disco; el proyecto tiene cinco contenedores y tres volúmenes persistentes. Los cinco contenedores estaban activos. |
| Enlaces | `/graphql` y `/graphql?version=1` entregan Apollo Sandbox con `Accept: text/html` (200). pgAdmin redirige al inicio de sesión (302); Mongo Express exige autenticación (401). |
| Red | MongoDB, PostgreSQL, pgAdmin, Mongo Express y GraphQL del proyecto están publicados en loopback. La autenticación MongoDB está habilitada. Nginx pasa `nginx -t` con una advertencia de opciones TLS duplicadas. UFW permite algunos puertos generales y Docker muestra puertos públicos de otros proyectos; no se tocaron. |
| Auditoría nativa MongoDB | MongoDB 7.0.48 funciona como instancia independiente (sin replica set); `buildInfo.modules` está vacío y no hay opciones `auditLog` activas. No se ha acreditado auditoría global de lecturas/escrituras directas por mongosh o Mongo Express. |
| Archivos desplegados | El árbol de producción no es un checkout Git. Los hashes desplegados de GraphQL `server.js`, `public-schema.js` e `04_indexes.js` difieren de los archivos locales. `02_collections_schemas.js` y `05_views.js` sí coinciden. La imagen activa se construyó el 3 de diciembre a las 08:59 UTC. El despliegue debe partir de una copia protegida del código activo y fusionar los cambios, no reemplazarlo en bloque. |
| Repositorio y rúbrica | La rama local y el remoto son `Manual_VPS_BDs_NoSQL`, el remoto es `Practicas_BDN_240537` y Git estaba limpio. No se encontró `Lista_Verificacion_Unidad_2_NoSQL.pdf` en el repositorio ni en sus carpetas relacionadas. Existe un PDF versionado distinto, `Reporte_Unidad2_Equipo.pdf`; no se generó ni modificó ningún PDF. Los puntos y requisitos numéricos de este plan se toman provisionalmente del prompt hasta cotejarlos con la lista oficial. |

## 2. Trabajo aprobado y ejecutado

### A. Conjunto documental y ETL

1. Ampliar el ETL existente para conservar los 10 domicilios y llegar a 10 reseñas y 10 seguimientos; no crear tablas PostgreSQL.
2. Mantener las tres reseñas existentes (productos 9, 1 y 5) y agregar siete reseñas con identificadores existentes de usuarios y productos, claves deterministas, contenido variado, fechas BSON válidas y `verified_purchase: false`.
3. Crear seguimientos documentales para las órdenes pendientes 4 y 8 con estado `pending`, y un segundo paquete claramente marcado como demostración para la orden 2, que ya está `Sent`. Los datos de transporte se identificarán como simulados; no se inventará una orden o un identificador PostgreSQL de envío. La orden 10 cancelada no recibirá seguimiento.
4. Antes de cada inserción, verificar que el identificador documental no exista y que la referencia SQL siga vigente. Preservar documentos originales y ediciones ajenas al ETL. Emitir manifiesto de producción sin información personal y repetir la carga para demostrar idempotencia.
5. Corregir `scripts/etl_postgresql_mongodb.py` para que el manifiesto distinga campos obtenidos de las cuatro tablas de campos documentales de demostración. Mantener `--dry-run`, `--apply` y `--verify`.

### B. Roles y GraphQL

1. Incorporar autenticación y autorización de aplicación para `superadmin`, `admin`, `seller`, `buyer`, `support`, `common` y `not_registered`. Aplicar propiedad de recurso y validación de referencias a nivel GraphQL. El permiso Bearer vigente para lectura del usuario 6 conservará su alcance de solo lectura.
2. Agregar mutaciones mínimas de CREATE, UPDATE y DELETE para domicilios, reseñas y seguimiento, con autenticación, control de rol y titularidad, validación de entradas y JSON Schema, errores tipados y comprobación contra PostgreSQL antes de escribir referencias.
3. Conceder privilegios MongoDB de escritura solo a una cuenta de servicio nueva y limitada a las tres colecciones de negocio. Conservar las cuentas y contraseñas existentes. La cuenta de auditoría mantendrá solo inserción en `col_logs`; ninguna cuenta de aplicación recibirá actualización o borrado de logs.
4. Instrumentar CREATE, READ, UPDATE, DELETE y denegaciones. Registrar identidad/rol verificados, colección, ID documental, IP obtenida de la conexión proxy confiable, estado y datos previos/posteriores saneados. No registrar tokens, contraseñas ni el contenido del domicilio. Registrar las lecturas públicas como `anonymous`/`not_registered` si se confirma esa cobertura en los indicadores.
5. Mantener exactamente las cuatro consultas principales en Root → Query, `ExampleQuery`, Apollo Sandbox y el endpoint de seguimiento `?version=1`. El endpoint principal publicará Root → Mutation.
6. Ejecutar pruebas reales con documentos temporales vinculados a referencias SQL existentes: crear, leer, actualizar y eliminar; probar token ausente, titular incorrecto, rol insuficiente y referencia SQL inexistente; verificar el estado posterior y los eventos de auditoría. Restaurar el conteo base al terminar y conservar los eventos reales.

### C. Entregables locales y documentación

1. Completar los seis scripts MongoDB reproducibles. `mongodb/01_users_roles.js` y `mongodb/03_seed_data.js` ya están incorporados junto con los cuatro scripts existentes.
2. Actualizar ETL, matriz de privilegios, consistencia SQL–NoSQL, manifiesto, catálogo GraphQL, README y guía de evidencias para describir solo resultados realmente observados.
3. Actualizar después de las pruebas la matriz binaria de 56 indicadores con la puntuación provisional del prompt. La puntuación oficial requiere la lista de verificación ausente.
4. No crear ni sustituir `Reporte_Unidad2_Equipo.pdf` durante esta fase.

## 3. Archivos y datos afectados

**Archivos locales previstos:** `scripts/etl_postgresql_mongodb.py`, `graphql/src/server.js`, `graphql/src/public-schema.js`, `mongodb/01_users_roles.js`, `mongodb/02_collections_schemas.js`, `mongodb/03_seed_data.js`, `mongodb/04_indexes.js`, `mongodb/05_views.js`, `mongodb/06_tests_crud.js`, `mongodb/07_roles_etl.js`, `graphql/consultas.md`, `graphql/mutaciones.md`, `auditoria/CONSISTENCIA_SQL_NOSQL.md`, `auditoria/MANIFIESTO_EXTRACCION.json`, `auditoria/MATRIZ_PRIVILEGIOS.md`, matriz de cumplimiento, README y guía de evidencias. Se ajustarán a los nombres que ya existan para evitar duplicados.

**Datos de producción previstos:** siete reseñas nuevas; tres documentos de seguimiento (órdenes 4 y 8, más paquete simulado de la orden 2); eventos de auditoría generados por ETL y pruebas; una cuenta y rol técnico de escritura de GraphQL, si la inspección final confirma que no existen. Ninguna tabla, columna, colección o vista nueva. No se cambiarán filas PostgreSQL, cuentas personales ni contraseñas existentes.

## 4. Respaldos y validación previa

Antes de escribir, crear en un directorio privado nuevo (permisos `700`; archivos `600`) respaldos fechados de PostgreSQL, MongoDB y metadatos de roles/usuarios, Compose, `.env`, configuración efectiva de GraphQL e imagen activa. Los respaldos se verificarán sin publicar secretos ni incorporarlos a Git. No se sobrescribirá ningún archivo existente.

Repetir inmediatamente antes del cambio: cuatro tablas/33 filas, catálogo MongoDB de diez elementos, conteos funcionales, referencias y vendedor/orden, validez de schemas e índices, hashes de los archivos activos y estado del proyecto. Abortar si cualquiera difiere del inventario sin explicar.

Validar primero el plan ETL en modo seco. Aplicar datos mediante IDs deterministas; verificar contadores 10/10/10, referencias, no duplicados, documentos BSON y manifiesto. Repetir `--verify` y confirmar que la segunda pasada no cambia documentos.

## 5. Impacto y reversión

- PostgreSQL será de solo lectura durante la extracción; no se ejecutará DDL ni DML en esa base.
- Las escrituras se limitarán a las colecciones y logs indicados en `db_test`.
- Solo se recreará el contenedor `graphql` de `natalia-nosql` con Compose `up -d --no-deps graphql`. Se espera una interrupción breve de la API durante el reemplazo; PostgreSQL, MongoDB, pgAdmin, Mongo Express, Nginx y los demás proyectos no se reiniciarán. No se reiniciará el VPS.
- Si fallan las validaciones, revertir el código/configuración de GraphQL desde la copia protegida y recrear únicamente ese servicio. Revertir las asignaciones de la cuenta técnica nueva y retirar solo los documentos de demostración con IDs creados por esta ejecución, contrastados con el manifiesto. No eliminar documentos previos ni eventos de auditoría.
- Si la infraestructura muestra diferencias, errores de permisos, archivos divergentes no conciliados o el ETL planea cambios sobre documentos existentes, detener el cambio y conservar el estado para revisión.

## 6. Actividades que seguirán separadas

- La conexión `mongosh` desde Windows mediante túnel SSH requiere un cliente instalado en Windows y una prueba desde esa computadora; la inspección actual no se presentará como esa prueba.
- No se reiniciará el VPS para comprobar persistencia sin una autorización específica posterior. La persistencia de volúmenes y políticas `unless-stopped` está observada; la prueba de reinicio aún no está hecha.
- La auditoría integral del motor para operaciones directas de mongosh/Mongo Express no está activa. Se documentará su cobertura real; un cambio de edición, replica set o infraestructura requiere propuesta y autorización separadas.
- Los puertos públicos de otros proyectos, las reglas UFW generales y la advertencia TLS de Nginx quedan fuera de este cambio para no afectar servicios ajenos.
- El PDF de la rúbrica oficial debe localizarse o proporcionarse para confirmar encabezados y puntuación oficial.

## 7. Autorización recibida

El bloque de autorización recibido cubrió: respaldos nuevos; ampliación idempotente de MongoDB a 10 reseñas y 10 seguimientos con las referencias y marcas de demostración descritas; alta del rol/cuenta técnica de GraphQL de privilegios mínimos si faltaba; despliegue de las mutaciones y auditoría; pruebas CRUD autorizadas y denegadas con datos temporales; recreación exclusiva del contenedor GraphQL; y reversión limitada a los documentos/roles nuevos si una validación fallaba. Una segunda autorización separada cubrió el reinicio posterior de los cinco servicios Compose para la prueba de persistencia.

La autorización de producción se recibió en un solo bloque el 3 de diciembre de 2026. Después se recibió una autorización final específica para reiniciar los cinco servicios del proyecto `natalia-nosql`; el VPS, Nginx/UFW y otros proyectos siguieron excluidos. Tampoco se modificaron datos PostgreSQL, contraseñas ni respaldos previos, y no se publicó Git.

## 8. Resultado real de ejecución

- Backups completos generados antes, después de los cambios y después de la prueba de persistencia. El más reciente es `/home/ubuntu/final-240537-20261203T115400Z/`; checksums verificados, archivo MongoDB válido y dump PostgreSQL legible.
- Se conciliaron y respaldaron las fuentes GraphQL activas antes de desplegar. Se recreó solo `natalia-nosql-graphql-1`; los demás cuatro contenedores no se reiniciaron.
- ETL aplicado dos veces: siete reseñas y tres seguimientos nuevos en la primera pasada; cero cambios en la segunda. Estado final: 10/10/10 documentos, catálogo exacto de diez elementos, sin seguimiento de orden cancelada.
- Consistencia producción: 60 referencias obligatorias, 60 válidas, ninguna huérfana, no verificable o incompatible.
- Roles funcionales y roles nativos se ajustaron con privilegios mínimos, sin cambiar contraseñas preexistentes. La identidad PostgreSQL de referencia solo tiene los permisos de columna requeridos.
- Introspección GraphQL confirma cuatro queries principales y nueve mutaciones. Pasaron las pruebas de operaciones permitidas/denegadas y CRUD temporal. Los documentos temporales se retiraron y se conservaron los eventos reales.
- Tras el reinicio, el corte final registró 427 eventos en `col_logs` (355 GraphQL); cinco IP verificables de proxy confiable y 350 IP nulas. No se reescribió el historial. La auditoría integral de acceso directo a MongoDB sigue siendo una limitación documentada.
- Ambos POST de GraphQL respondieron 200 y devolvieron datos; pgAdmin devolvió 302 a autenticación y Mongo Express 401 sin autenticación. `docker compose config -q` pasó.
- La prueba autorizada reinició los cinco servicios, conservó los tres volúmenes y confirmó tablas, filas, colecciones, vistas, validadores, índices, roles, GraphQL y 60/60 referencias SQL–NoSQL. Mongo Express requirió añadir `listCollections` al rol técnico de catálogo; la cuenta sigue sin leer documentos privados.
- Pendiente: prueba `mongosh` desde Windows, capturas reales y localizar la rúbrica oficial. No se publicó Git ni se generó el PDF.
