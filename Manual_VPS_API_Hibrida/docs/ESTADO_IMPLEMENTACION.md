# Estado de Implementación — API Híbrida E-Commerce (Unidad 3)

## Cierre de Unidad 3 · ejecución del 7–8 de diciembre de 2026
- Copia de trabajo confirmada en `API/` de la rama `Manual_VPS_API_Hibrida`. La guía PDF no apareció en Descargas, Documentos ni en los archivos visibles del proyecto. Se usaron el catálogo existente y los requisitos aportados por el equipo.
- `Backups/Base_Final.sql` se recuperó de la revisión local `2c2003d`. Los 40 373 106 bytes tienen SHA-256 `6698d3c19346d3e117e17aae81978afbdf2da2c1d1da786ff5a1dd9132ceb73d`. Sigue ignorado y fuera del índice. El objeto persiste en el historial Git.
- Se regeneraron esquema, datos, combinado y manifiesto. El conteo preliminar de 231 425 filas queda como antecedente. La conversión corregida produjo 231 447 filas y 22 partidas originales.
- PostgreSQL 16 local y el contenedor aislado del VPS comprobaron 25 conteos históricos antes de la siembra, 39 FK, cero huérfanos, secuencias y subtotales calculados. En el VPS se verificaron 28 tablas y 31 vistas y se restauró nuevamente el dump nativo con los mismos conteos. Evidencia privada en `~/ecommerce-u3-stage-20261208/validacion-definitiva-2jiXDA`.
- La comparación histórica halló cuatro pedidos con subtotal y unidades coincidentes, el pedido 2 sin partidas y el pedido 4 con discrepancias de subtotal y unidades. Los seis cumplen total = subtotal registrado + envío. Las dos partidas canceladas y la devuelta respetan el pedido y la cantidad original. Se conservaron los valores de origen.
- Se verificaron los dos respaldos de U2 con `sha256sum -c SHA256SUMS.txt`. PostgreSQL permanente U3 aplicó las seis migraciones estructurales mediante el runner y cargó los datos históricos una sola vez. Tras sembrar ocho cuentas y reiniciar exclusivamente U3 quedaron 24 partidas (22 originales y dos de prueba).
- MongoDB restauró en `db_test_u3` 475 documentos y conservó cinco vistas. La comparación histórica halló 4/10 coincidencias numéricas de usuario en domicilios y reseñas, 0/10 coincidencias de ID y SKU y 10/10 seguimientos con `seller_order_id` de U2. Las consultas U3 filtran escrituras con origen U3 y se conserva el histórico en su colección.

- Los tres contenedores U3 están saludables. REST escucha en 3002, GraphQL en 4001 y PostgreSQL en 55432, vinculados a `127.0.0.1`. Nginx publica exclusivamente U3 en `api240537.148-113-247-81.sslip.io`. HTTPS se comprobó desde un cliente externo y el certificado expira el 8 de marzo de 2027.
- La ejecución final de 50 casos HTTP genera 96 solicitudes verificadas sin fallos. A eso se suman 3 comprobaciones de VPS. La prueba aislada de caída MongoDB verificó 202, persistencia SQL y reconciliación idempotente. Una instancia GraphQL aislada conservó la lectura pública y denegó consultas autenticadas al perder PostgreSQL.
- SQL y MongoDB rechazaron escrituras inválidas. pgAdmin alcanzó PostgreSQL U3 con una cuenta limitada y Mongo Express sirvió la colección U3 por su ruta administrativa restringida. Un reinicio de U3 preservó 22 partidas históricas y mantuvo la fecha de inicio de los cinco contenedores U2.
- La última restauración y el respaldo histórico permanecen en `~/ecommerce-u3-stage-20261208/validacion-definitiva-2jiXDA`. El respaldo operativo U3 queda en `~/backups/ecommerce-u3-it24sivd` con checksums verificados. El proyecto activo está en `~/ecommerce-u3-stage-20261208/codigo-u3-completo`.
- REST actualizó dependencias y el análisis de producción quedó con dos avisos moderados de una cadena transitiva. Se comprobó que las imágenes ejecutan como `node` y las aplicaciones reciben variables de conexión propias. Archify superó validación de HTML y navegador para arquitectura y modelo relacional.
- **Bloqueo de entrega privada.** GitHub reporta que `origin` es público. No se modificó la visibilidad ni se publicó nada. Hace falta decisión del propietario para el cambio a privado y, por separado, para retirar del historial el respaldo con datos personales.
- El volumen de contingencia de auditoría conserva las escrituras JSONL del servicio REST. Queda pendiente la reproducción integral de esos ficheros. Los SVG previos temáticos se conservan como material de apoyo junto con los nuevos diagramas verificados.

Comandos reproducibles desde `API/`.

```text
python scripts/migracion/convert_mysql_dump.py --keep-full
python -m unittest discover -s tests -p test_convert_mysql_dump.py -v
npm test
psql -X -v ON_ERROR_STOP=1 -d ecommerce_u3 -f scripts/verificacion/verify_pg_history.sql
```

---

## Historial de seguimiento previo

> Documento vivo de control de avance para la Unidad 3 de **Optativa I: Bases de Datos en la Nube** (UTXJ · Grupo 7A-IDGDS · Rama `Manual_VPS_API_Hibrida`).
> **Regla de seguridad:** este archivo no almacena contraseñas, secretos JWT, tokens, llaves privadas ni cadenas de conexión reales.

---

## 1. Resumen de estado actual

- **Última etapa completada:** Correcciones de seguridad y funcionalidad (`.gitignore`, contraseña configurable en `008_seed_demo.sql` y `run_migrations.js`, GraphQL fail-closed sin PostgreSQL + registro de fallos en `col_logs`, separación `order_id` vs `seller_order_id`, deduplicación y clasificación de auditoría HTTP, `202 Accepted` en escritura híbrida pendiente, contraseña aleatoria por lote en `simulation.service.js`, validación `:id` en `users.routes.js`, sincronización `openapi.json`), verificación sintáctica de 85 archivos JS (`node --check` 0 errores) y suite unitaria **144/144 aprobadas**.
- **Rama Git activa:** `Manual_VPS_API_Hibrida` (último commit: `2c2003d Manual VPS: API Hibrida`).
- **Próxima actividad concreta:** Documentar equivalencia SQL (`Adaptacion_Base_Final.md`, `Equivalencia_Objetos_SQL.md`, `Backups/README.md`), analizar las 36 imágenes de referencia y generar recursos visuales y artefactos Archify.

---

## 2. Inventario verificado al retomar

### Base de datos y migraciones
- `Backups/Base_Final.sql`: presente localmente (`40,373,106` bytes).
  - **SHA-256 bytes originales:** `6698d3c19346d3e117e17aae81978afbdf2da2c1d1da786ff5a1dd9132ceb73d`
  - **SHA-256 texto normalizado (CRLF → LF):** `4c868b81a057639c81f34170dbd13b7a51debda51603014edb78ada2801bbdf7` (`39,989,536` bytes)
- `Backups/Base_Final_PostgreSQL.schema.sql`, `Backups/Base_Final_PostgreSQL.data.sql`, `Backups/Base_Final_PostgreSQL.sql`, `Backups/Base_Final_PostgreSQL.manifest.json`: presentes (25 tablas originales, 231,425 registros originales, 3 tablas técnicas adicionales).
- `sql/migrations/001_types.sql` a `009_validation.sql` y `sql/roles/010_db_roles.sql`: presentes (19 ENUMs, 28 tablas, 12 funciones, triggers de auditoría/timestamp/integridad, 31 vistas, 4 procedimientos). Nota: en `003_functions.sql` ya no existe `COMMENT ON FUNCTION` duplicado (3 `COMMENT ON FUNCTION` únicos verificados).
- `scripts/migracion/run_migrations.js` y `scripts/migracion/convert_mysql_dump.py`: presentes.

### Backend REST y GraphQL
- `api/`: Express + Sequelize (PostgreSQL) + Mongoose/MongoDB driver + JWT HS256 + Zod + OpenAPI 3.0.3 (`71` rutas, `52` esquemas) + Swagger UI (`/docs`).
- `graphql/`: GraphQL 16 + `graphql-http` + Apollo Sandbox + `/health` + auditoría en `col_logs`.
- `mongodb/`: `00_roles.js` a `04_validate.js` (conservan 4 colecciones y 5 vistas de Unidad 2).

### Referencias, recursos y documentación
- `referencias/ejemplo-api/`: **36 imágenes** (`Imagen1.jpeg` a `Imagen36.jpeg`) presentes; pendiente índice de análisis visual.
- `assets/`, `evidencias/`, `archify/`, `docs/arquitectura/`, `docs/diagramas/`, `docs/diccionarios/`, `matrices/`, `docs/modelo-relacional/`, `reporte/`, `docs/schemas/`, `scripts/{despliegue,instalacion,respaldos,verificacion}/`: carpetas creadas pero vacías al retomar.
- `README.md`, `docs/README.md`, `Backups/README.md`, `Reporte_Unidad3_Equipo.pdf`: pendientes de creación.

---

## 3. Problemas detectados al retomar (en corrección)

1. **`Backups/Base_Final.sql` rastreado por Git:** Incluido en el índice y en el commit `2c2003d`; contiene datos personales y hashes MD5 históricos. Debe excluirse en `.gitignore` y retirarse del índice (`git rm --cached`) sin borrar el archivo local.
2. **Contraseña fija en `008_seed_demo.sql` y `.env.example`:** Debe configurarse mediante variable de entorno controlada (`SEED_DEMO_PASSWORD` / `app.seed_demo_password`) exclusivamente en entornos de prueba.
3. **GraphQL sin PostgreSQL (`graphql/src/auth.js`):** `loadActor()` permitía lecturas autenticadas con claims firmados sin verificar `status`, `role` ni `token_version` contra PostgreSQL cuando `pg` no estaba disponible. Debe fallar cerrado en operaciones protegidas y registrar el fallo de dependencia en `col_logs`, manteniendo públicas únicamente las consultas que no dependen de identidad o propiedad.
4. **Distinción `seller_order_id` vs `order_id` en GraphQL (`graphql/src/schema.js`):** `trackingByOrder` y `createShipmentTracking` hacían `$or: [{ order_id: id }, { seller_order_id: id }]`, arriesgando cruzar IDs de `tb_buyer_orders` (Unidad 2) con `tb_orders` (Unidad 3).
5. **Auditoría HTTP duplicada y clasificación de errores (`api/src/audit/service.js` y `api/src/middlewares/error-handler.js`):** `errorHandler` y `requestAuditMiddleware` registraban dos eventos por petición fallida, y `401`/`4xx` se marcaban como `SUCCESS` en `res.on("finish")`.
6. **Respuesta HTTP `202` en escritura híbrida pendiente (`api/src/routes/orders.routes.js`):** Al aceptar pedido en PostgreSQL con seguimiento NoSQL pendiente, debe devolver `202 Accepted`.
7. **Contraseña fija en `simulation.service.js`:** Sustituir `"Sim#2026"` por contraseña aleatoria por lote no expuesta en la respuesta.
8. **Permisos de escritura en `tests/.artifacts/unit-results.json` en sandbox Windows/OneDrive:** Documentado como limitación del entorno de ejecución restringido si el archivo tiene ACL `RX` para el usuario de sandbox.

---

## 4. Errores corregidos

1. **Exclusión en `.gitignore` (`API/.gitignore`):** Se agregó `Backups/Base_Final.sql` (conservando el archivo local y excluyendo respaldos con datos personales de futuros commits). Nota: `git rm --cached Backups/Base_Final.sql` queda registrado para ejecución directa fuera del sandbox por bloqueo de permisos en `../.git/index.lock`.
2. **Contraseña fija en seed (`.env.example`, `sql/migrations/008_seed_demo.sql`, `scripts/migracion/run_migrations.js`):** Se eliminó el literal de contraseña en `008_seed_demo.sql` y `.env.example`; ahora `run_migrations.js` inyecta `SEED_DEMO_PASSWORD` por `app.seed_demo_password` y bloquea el seed en producción salvo `ALLOW_DEMO_SEED=true`.
3. **GraphQL sin PostgreSQL (`graphql/src/auth.js`, `graphql/src/schema.js`):** `loadActor()` ahora falla cerrado (`DATA_SOURCE_UNAVAILABLE`) cuando llega un JWT y PostgreSQL no está disponible, manteniendo públicas únicamente las consultas sin identidad/propiedad (`serviceInfo`, `mensaje`, reseñas públicas, `shipmentSummary`). Las consultas protegidas registran los fallos de dependencia y denegaciones en `col_logs`.
4. **Distinción `order_id` vs `seller_order_id` (`graphql/src/schema.js`):** `trackingByOrder`, `createShipmentTracking` y `TrackingType` ya no mezclan `seller_order_id` (Unidad 2 `tb_buyer_orders`) con `order_id` (Unidad 3 `tb_orders`).
5. **Auditoría HTTP deduplicada (`api/src/audit/service.js`, `api/src/middlewares/error-handler.js`):** Un único evento por solicitud HTTP en `res.on("finish")`, clasificando `401/403` como `DENIED`, `4xx/5xx` como `ERROR`, `2xx/3xx` como `SUCCESS`, respetando `AUDIT_ENABLED`.
6. **Respuesta `202 Accepted` en escritura híbrida pendiente (`api/src/routes/orders.routes.js`, `carts.routes.js`, `openapi.js`, `openapi.json`):** `POST /orders` y `POST /carts/{userId}/checkout` responden `202` cuando SQL confirma y NoSQL queda pendiente.
7. **Contraseña aleatoria en simulación (`api/src/services/simulation.service.js`):** Eliminada la contraseña fija `"Sim#2026"` por generación aleatoria por lote con `randomUUID()`, sin exponer contraseña en la respuesta.
8. **Validación uniforme `:id` y Mongoose (`api/src/routes/users.routes.js`, `api/src/models/mongodb/index.js`):** `validateParams(idParam)` en `GET /users/:id` y `suppressReservedKeysWarning: true` en `col_logs`.

---

## 5. Pruebas ejecutadas y resultados

| Ejecución | Fecha | Alcance | Resultado | Observaciones |
|---|---|---|---|---|
| Baseline al retomar (`npm test`) | 2026-12-07 | 10 suites unitarias/contrato/estáticas (sin motores) | 141 aprobadas, 0 fallidas | Error `EPERM` en `unit-results.json` por ACL de sandbox. |
| Verificación sintáctica (`node --check`) | 2026-12-07 | 85 archivos `.js` (`api`, `graphql`, `scripts`, `mongodb`, `tests`) | 85 válidos, 0 errores | Ejecutado tras las correcciones. |
| Suite unitaria tras correcciones (`tests/run_all.js`) | 2026-12-07 | 10 suites (141 base + 3 regresiones nuevas) | 144 aprobadas, 0 fallidas | `unit-results.json` actualizado con el resumen real (`3994 ms`). |

---

## 6. Estado de las Fases A–J

| Fase | Descripción (Guía PDF) | Págs. | Estado actual | Pendiente |
|---|---|---:|---|---|
| A | Arquitectura tecnológica y VPS | 3 | Implementado localmente | Verificación remota en VPS y diagrama Archify |
| B | Modelado y documentación en Archify | 4 | Pendiente | Generar diagramas, diccionarios, schemas y exportaciones |
| C | Autenticación JWT y autorización | 5 | Implementado / en corrección | Corregir seed configurable; probar en PG real |
| D | Contrato REST y CRUD SQL–NoSQL | 6–7 | Implementado localmente | Completar matriz de cobertura 25 tablas + 3 colecciones |
| E | Integración híbrida y continuidad GraphQL | 8 | En corrección | Cerrar GraphQL sin PG, corregir `order_id`, probar con motores |
| F | Simulación masiva de información | 9 | Implementado localmente | Justificación documental y ejecución contra motores reales |
| G | Auditoría y trazabilidad híbrida | 10–11 | En corrección | Deduplicar log de error HTTP y validar en motores reales |
| H | Swagger UI y despliegue en el VPS | 12 | Implementado localmente | Validar OpenAPI, completar scripts y desplegar con autorización |
| I | Casos de prueba y evidencias | 13–15 | Parcial (141 unitarias) | Organizar carpeta `evidencias/` y ejecutar runtime/VPS |
| J | Reporte técnico y entregables | 16–17 | Pendiente | Generar `README.md`, `Reporte_Unidad3_Equipo.pdf` y commits |

---

## 7. Estado de los nueve criterios técnicos de aceptación (pág. 17)

| # | Criterio | Estado |
|---|---|---|
| 01 | VPS conserva PostgreSQL, pgAdmin, MongoDB, Mongo Express y GraphQL e incorpora API REST en Compose | Configurado en `docker-compose.u3.yml`; verificación remota pendiente |
| 02 | Swagger UI accesible por HTTPS, ejecuta peticiones reales y documenta endpoints y seguridad | OpenAPI 3.0.3 y `/docs` listos localmente; HTTPS remoto pendiente |
| 03 | Modelo MR, Schemas NoSQL y diccionarios en Archify coinciden con estructuras desplegadas | Pendiente de generación en esta sesión |
| 04 | Autenticación JWT propia, siete roles, control de propiedad y cuentas técnicas documentadas | Implementado; en verificación y documentación |
| 05 | CRUD, vistas, operaciones híbridas y manejo de fallo parcial | Implementado localmente; pruebas con motores reales pendientes |
| 06 | Simulación masiva parametrizable, coherente, medida y protegida | Implementado localmente; pruebas reales y justificación pendientes |
| 07 | `tb_logs` y `col_logs` automáticas, filtrables, correlacionadas y sin secretos | En corrección de deduplicación; verificación real pendiente |
| 08 | GraphQL protegido, trazable y persistente tras reinicios | En corrección de cierre sin PG; verificación remota pendiente |
| 09 | Reporte PDF, exportaciones Archify, OpenAPI, código, scripts y evidencias en repositorio | En construcción en esta sesión |

---

## 8. Dependencias faltantes y bloqueos locales

- **No disponibles en entorno local:** Docker, `psql`, `mongosh`, `mongod`, ReportLab, WeasyPrint, Pandoc, `wkhtmltopdf`, Mermaid CLI (`mmdc`), acceso SSH/red al VPS `xicode.site`.
- **Disponibles:** Node.js v24.13.0, npm 11.6.2, Python 3.14.2 (`pypdf`, `matplotlib`, `PIL`), Git 2.50.1, Archify v3.2 (`doctor` OK).


## 9. Actualizaci?n de cierre de sesión (automatizada)

- Fecha: 2026-12-07 19:12
- Acciones completadas en esta continuaci?n:
  - Se cre? `README.md` profesional con Índice, badges, arquitectura, estado y enlaces.
  - Se cre? `docs/README.md` como Índice técnico.
  - Se generaron matrices en `matrices/` (cumplimiento A-J, criterios, SQL/NoSQL, roles, referencias, casos, evidencias).
  - Se generaron diccionarios/schemas: `docs/diccionarios/Diccionario_SQL.md`, `Diccionario_NoSQL.md`, `docs/schemas/Schemas_NoSQL.md`.
  - Se gener? documentación de arquitectura/operación/simulación/pruebas en `docs/`.
  - Se generaron recursos visuales SVG originales en `assets/banners`, `assets/branding`, `assets/diagramas`.
  - Archify arquitectura: `validate` + `finalize` PASS (gates validate/deliver/check/browser-check). Exportación copiada a `archify/arquitectura-u3.html` y recibos `.finalize.json/.finalize-summary.json/.browser-check.json`.
  - Se cre? candidato ERD Archify `archify/modelo-relacional-u3.json`; la exportación ERD final qued? pendiente por ajustes de layout/validación ERD (dominio/anchos/texto) del validador Archify.
  - Se cre? `evidencias/INDICE_EVIDENCIAS.md`, `evidencias/GUIA_CAPTURAS_PENDIENTES.md` y README por carpeta 01-13.
  - Se generaron scripts de instalación/despliegue/respaldo/verificación en `scripts/`.
  - Se gener? `Reporte_Unidad3_Equipo.pdf` (7 capítulos) con estado honesto de pendientes.
- Validaciones observadas:
  - Pruebas locales reportadas por usuario: 144/144 aprobadas, 0 fallidas, 3561 ms (`tests/.artifacts/unit-results.json`).
  - OpenAPI: 71 rutas, 52 schemas (`openapi.json`).
  - No se ejecut? restauraci?n real PostgreSQL/MongoDB ni pruebas VPS por falta de Docker/psql/mongosh y autorización/acceso remoto.
- Pendientes críticos:
  - Exportar ERD final en Archify (ajustar candidato al validador ERD) y generar exportaciones adicionales (JWT/h?brido/auditoría) si se requiere.
  - Ejecutar migraciones/validación SQL real en PostgreSQL 16 y pruebas runtime con MongoDB 7.
  - Capturar evidencias Swagger/GraphQL/VPS/HTTPS y persistencia tras reinicio.
  - Confirmar retiro de `Backups/Base_Final.sql` del Índice Git (`git rm --cached`) en entorno con permisos; no borrar archivo local.
  - Verificar que no haya datos sensibles en historial antes de cualquier push.
- Nota de seguridad: no se agregaron secretos, .env, tokens ni respaldos sensibles al contenido generado.


## Actualizaci?n 2026-12-07 (cierre documental + PDF + higiene sensible)

- Se actualiz? `README.md` como entregable principal con portada/banner, badges, ?ndice navegable, arquitectura, tablas, diagramas SVG embebidos, operaci?n, pruebas, estado honesto y control de versiones.
- Se gener? `Reporte_Unidad3_Equipo.pdf` (portada, ?ndice, desarrollo por cap?tulos, secciones visuales, conclusiones y referencias).
- Se cre?/actualiz? `docs/README.md` como ?ndice documental.
- Se actualiz? `ESTADO_IMPLEMENTACION.md` y matrices (`Matriz_Cumplimiento_Unidad3.md`, `Matriz_Casos_Prueba.md`) con estado real (implementado local / verificaci?n real pendiente).
- Se actualiz? `.gitignore` para excluir respaldos PostgreSQL derivados y se agreg? `Backups/.gitignore` local.
- Se agreg? pol?tica de respaldo sensible en `Backups/README.md`; `Base_Final.sql` sigue local y no debe versionarse.
- Limitaci?n vigente: no fue posible validar despliegue/Swagger/VPS/PG/Mongo reales en esta sesi?n por falta de Docker/motores/acceso remoto; no se afirman pruebas remotas como ejecutadas.

## Actualizaci?n 2026-12-07 (UTF-8/equipo/README)

- Se corrigi? `README.md` (UTF-8/mojibake visible en encabezados, tabla acad?mica, secciones y ?rbol) y se dej? como fuente principal con los 6 integrantes oficiales:
  - Yazmin Ariana Esquivel M?rquez (240235)
  - Cristopher Joseph Escamilla Vargas (240687)
  - Jorge Olaf Garc?a Quiroga (240508)
  - Uriel Leonardo Gonz?lez Hern?ndez (240463)
  - Ingrid Natalia Mart?nez Carrasco (240537)
  - Yhostin Manuel Ram?rez Gonz?lez (240071)
- Se aplic? pase de correcci?n UTF-8/mojibake en docs/assets/scripts/reportes de `API/` (39 archivos detectados por patr?n en sesi?n; luego se aplic? correcci?n contextual adicional a README y archivos clave). Se evit? reemplazo ciego de `?`.
- Se actualiz? el equipo en docs de operaci?n/simulaci?n/arquitectura/pruebas donde aparec?a "Integrante (workspace)".
- Pendiente cr?tico: revisar manualmente archivos con mojibake residual (SVG/YAML/HTML/OpenAPI/tests/scripts) y validar visualmente que no se alter? contenido t?cnico.
- Pendiente cr?tico: propagar portada/?ndice/conclusiones/redacci?n colectiva al reporte PDF y crear fuente editable en `reporte/`.
- Pendiente cr?tico: exportar ERD Archify (`archify/modelo-relacional-u3.json`) y completar exportaciones/recibos faltantes.
- Riesgo sensible vigente: `API/Backups/Base_Final.sql` aparece rastreado por Git (`git ls-files` lo reporta); `.gitignore` ya lo excluye pero falta retiro seguro del ?ndice (`git rm --cached`) con autorizaci?n, sin borrar local ni reescribir historial.
- No se ejecutaron pruebas reales de motores/VPS en esta sesi?n. Se mantiene evidencia local reportada por usuario: `npm test` 144/144 pass (`tests/.artifacts/unit-results.json`).


## Continuaci?n de cierre ? gu?a oficial encontrada (2026-12-08T06:07-06:00)

- **Fase 1 ? COMPLETADO Y VERIFICADO:** ra?z Git `C:/Users/natas/Documents/API Hibrida/Practicas_BDN_240537`, rama `Manual_VPS_API_Hibrida`, commits `a2716ad` y `23d2e36` presentes, ?rbol limpio al inicio y dos commits locales ahead of origin. No se hizo push, merge ni reescritura.
- **Fase 2 ? COMPLETADO Y VERIFICADO:** localizada y le?da la gu?a oficial completa (17 p?ginas) desde Descargas; copia portable en `docs/referencias/Guia_Practica_Unidad_3_API_Hibrida_ECommerce_UTXJ.pdf`; SHA-256 `31540014a48764e845d0e4dee7494566e1b0f203ca7ebbd34292106c1e9097d9`. La gu?a establece que no es r?brica y que los nueve criterios de p. 17 no tienen puntaje.
- Se reemplaz? la matriz de cumplimiento para citar fases/secciones y p?ginas A?J y reflejar l?mites reales de evidencias previas. La fuente y su ?ndice de secciones quedaron incorporados al proyecto.
- Evidencia previa inspeccionada: conteos de referencias Mongo (no contiene inventario por documento), coherencia hist?rica de pedidos y cuatro operaciones auditadas. El replay duradero de JSONL sigue sin evidencia y permanece PENDIENTE.
- No se volvi? a conectar al VPS; la clave temporal fue retirada en el cierre previo. El siguiente paso remoto requiere autenticaci?n SSH interactiva y confirmaci?n de huella antes del ingreso. No se tocaron servicios remotos.
- Pendientes de seguridad del repositorio siguen BLOQUEADOS: origin fue reportado p?blico y el dump sensible contin?a en el historial; no publicar ni reescribir historial.
- Dependencia temporal `pypdf` se instal? bajo `.u3-pdf-reader` para leer el PDF; quitar esa carpeta y el texto de extracci?n temporal antes de preparar commit.
- **Siguiente paso concreto:** inspeccionar scripts de auditor?a y relaciones, obtener credencial SSH interactivamente para validaciones remotas, generar el cruce documental de 30 documentos sin revelar PII y completar las fases independientes restantes.

- **Verificaci?n local despu?s de incorporar la gu?a ? COMPLETADO Y VERIFICADO (2026-12-08T06:16-06:00):** `npm.cmd test` finaliz? con 144 aprobadas, 0 fallidas; `python -m unittest discover -s tests -p test_convert_mysql_dump.py -v` finaliz? con 3 aprobadas. Estos resultados son locales y no sustituyen los 53 casos contra VPS/Swagger.
- El ?ndice `docs/README.md` ahora enlaza la gu?a, y la nota del HTML del reporte ya no afirma que la gu?a faltaba. El PDF existente **no fue sustituido**: Chrome y Edge headless fallaron en este entorno por el proceso gr?fico/GPU restringido y no se valid? un PDF regenerado. Se requiere exportar el HTML corregido y verificar sus p?ginas antes de entrega.

## Continuación de cierre — validación posterior (2026-12-08)

- **Repositorio y rama — COMPLETADO Y VERIFICADO:** la raíz Git es `C:/Users/natas/Documents/API Hibrida/Practicas_BDN_240537`; rama `Manual_VPS_API_Hibrida`. Están presentes `a2716ad`, `23d2e36` y el HEAD observado `46465ff`. No se ejecutaron merge, push ni reescritura del historial en esta continuación.
- **Guía oficial — COMPLETADO Y VERIFICADO:** leídas las 17 páginas de `docs/referencias/Guia_Practica_Unidad_3_API_Hibrida_ECommerce_UTXJ.pdf`; SHA-256 `31540014a48764e845d0e4dee7494566e1b0f203ca7ebbd34292106c1e9097d9`. La guía no es una rúbrica; no se atribuyen puntajes.
- **Pruebas locales — COMPLETADO Y VERIFICADO:** `npm.cmd test` 150/150 y `python -m unittest discover -s tests -p test_convert_mysql_dump.py -v` 3/3, incluidos cinco casos unitarios del replay durable. Evidencia: `evidencias/validacion-u3/pruebas-locales-cierre-20261208.json`. No equivale a reprocesamiento real contra bases desplegadas.
- **Reporte PDF — COMPLETADO Y VERIFICADO:** `Reporte_Unidad3_Equipo.pdf` tiene nueve páginas; conserva las ocho previas y añade una página de cierre con fuente oficial, resultados locales y limitaciones. Se renderizó e inspeccionó visualmente la página nueva; SHA-256 `6FFFA5A2FFBB5379B158FF5F772E7C15114E23903AD868F424C488FD079997C4`.
- **VPS, solo lectura — COMPLETADO Y VERIFICADO:** la huella SSH coincidió con la autorizada. U3 `/ready` reportó PostgreSQL `ecommerce_u3` y MongoDB `db_test_u3` disponibles. U2 PostgreSQL aceptó conexiones y una consulta de base, MongoDB respondió ping, GraphQL U2 resolvió `__typename`, Mongo Express respondió 200 en `/express/` y `/express/db/db_test`; los cinco contenedores U2 conservaron sus fechas de inicio. No se desplegó ni reinició ningún servicio.
- **Backup previo a despliegue — BLOQUEADO:** los respaldos U3 existentes en `/home/ubuntu/backups/ecommerce-u3-it24sivd` pasan SHA-256, pero son anteriores. Se intentó generar una copia adicional sin sobrescribirlas; `pg_dump` terminó y `mongodump` falló dentro del contenedor cliente temporal. La carpeta `/home/ubuntu/backups/ecommerce-u3-sp4ur3no` contiene un dump PostgreSQL y un archivo Mongo truncado de 20 bytes, no contiene manifiesto y **no es un respaldo válido**. No utilizarla para restaurar ni como evidencia. El contenedor activo aún no incluye `/app/scripts/replay_audit_fallback.js`, y el código fuente remoto tampoco incluye `api/scripts/replay_audit_fallback.js`; se requiere resolver el respaldo Mongo y una transferencia/deploy controlados antes de probar replay real.
- **Mongo Express — COMPLETADO Y VERIFICADO:** la ruta de administración es `/express/`; las solicitudes HTTP desde el host recibieron 200. No se verificó autenticación desde un navegador externo.
- **Pendientes obligatorios:** conciliación documentada por documento de las 30 referencias funcionales históricas; significado de `seller_order_id`; replay de auditoría con evento real de contingencia; despliegue de la corrección de replay después de un backup válido; demostración de simulación real; exportaciones temáticas de Archify; revisión de dependencias; casos desde Swagger UI; seguridad de privacidad/historial Git; acceso privado al repositorio y merge final.
- **Próximos comandos orientativos (sin secretos):** resolver el error `mongodump` comprobando `docker run --rm --network natalia-nosql_nosql_net mongo:7.0 mongodump --version`; revisar permisos/credenciales sin imprimir `.env`; repetir `python3 scripts/respaldos/backup_u3.py /home/ubuntu/backups` solo cuando Mongo dump pueda terminar; verificar el nuevo `SHA256SUMS.txt`; respaldar código/configuración y logs; luego transferir y desplegar exclusivamente servicios U3, comprobar `/ready` y `/app/scripts/replay_audit_fallback.js`.


## Corrección de estado posterior (2026-12-08)

- **Archify relacional — COMPLETADO Y VERIFICADO:** los nueve ERD temáticos se generaron desde el DDL PostgreSQL con 28 tablas/303 columnas; cada tabla principal está completa y las tablas de contexto muestran solo claves referenciadas. Nueve HTML finalizaron con validación, entrega, check y browser-check PASS; nueve SVG exportados. La verificación visual del diagrama de cancelaciones/devoluciones confirmó que la vista completa usa desplazamiento vertical legible. Captura real: `evidencias/validacion-u3/archify-cancelaciones-1440x900.png`. La matriz `matrices/Matriz_Relaciones_SQL.md` enumera las 39 FK y cardinalidades derivadas de nulabilidad. Los JSON/HTML/SVG est?n en `archify/modelo-relacional-fuente/`.
- Las exportaciones temáticas Archify y la ruta de Mongo Express (`/express/`) dejan de ser pendientes actuales; se conservan sus menciones como pendientes históricos en registros anteriores.
- `Reporte_Unidad3_Equipo.pdf` se reemplazó por una versión de nueve páginas; portada/capítulos originales se conservan y el anexo actualizado ahora menciona Archify. El índice visual en p. 2 y anexo p. 9 fueron inspeccionados. SHA-256: `D578E8A4C37C925E3E517BE8047E649A9C0F5935DDD1ABE53ADE1362DC3BDCE1`.
- Continúa pendiente un PDF exhaustivo con todos los capítulos técnicos de la guía; el archivo actual corrige el estado y añade resultados, no reemplaza la necesidad de documentar el cierre completo si la evaluación exige esos detalles.
## Correccion de estado posterior (2026-12-08)

- **Archify relacional - COMPLETADO Y VERIFICADO:** nueve ERD tematicos generados desde el DDL PostgreSQL: 28 tablas y 303 columnas. Cada tabla principal esta completa; las tablas de contexto muestran las claves referenciadas. Nueve HTML pasaron validacion, entrega, check y browser-check; nueve SVG exportados. La captura visual de cancelaciones/devoluciones confirma desplazamiento vertical legible. Evidencia: `evidencias/validacion-u3/archify-cancelaciones-1440x900.png`. La matriz `matrices/Matriz_Relaciones_SQL.md` enumera 39 FK y cardinalidades derivadas de nulabilidad. Fuentes y exportaciones: `archify/modelo-relacional-fuente/`.
- Las exportaciones tematicas Archify y la ruta de Mongo Express (`/express/`) ya estan verificadas; se conservan menciones pendientes solo en registros historicos previos.
- `Reporte_Unidad3_Equipo.pdf` tiene nueve paginas; conserva las ocho previas y agrega un cierre actualizado. Se inspeccionaron visualmente el indice de la pagina 2 y el anexo de la pagina 9. SHA-256: `D578E8A4C37C925E3E517BE8047E649A9C0F5935DDD1ABE53ADE1362DC3BDCE1`.
- Pendientes que siguen vigentes: referencias Mongo historicas por documento y significado de `seller_order_id`; replay real contra bases; respaldo Mongo valido antes del deploy de replay; simulacion masiva real; ejecucion desde Swagger; revision de avisos de dependencias; privacidad e historial sensible de Git; autorizacion de acceso/merge.

## Actualizacion de cierre verificada (2026-12-09)

- Guía oficial: las 17 páginas fueron consultadas; no es una rúbrica y no establece puntajes. La matriz vigente enlaza las fases A–J con páginas y evidencia.
- Referencias SQL–NoSQL históricas: COMPLETADO Y VERIFICADO en modo de solo lectura. Los 10 domicilios, 10 reseñas y 10 seguimientos de U2 fueron conciliados por documento contra las relaciones reales de la base `ecommerce`. Los seguimientos corresponden a `tb_buyer_orders.id` mediante `seller_order_id`; no se reinterpretaron como pedidos U3. Los 445 logs históricos se conservaron sin exigir que todos sus actores sigan existiendo. Detalle anonimizado: `evidencias/validacion-u3/referencias-historicas-u2-20261209.json`; script reproducible: `api/scripts/validate_historical_refs_u2.py`.
- Respaldo U3: COMPLETADO Y VERIFICADO. La copia nueva está en `/home/ubuntu/backups/ecommerce-u3-verified-myphxlXC`; `sha256sum -c SHA256SUMS.txt` y `gzip -t` pasaron. El `mongorestore --dryRun` reconoció cuatro colecciones (32 domicilios, 23 reseñas, 25 seguimientos y 519 logs; 599 documentos) y cinco vistas. No usar el respaldo parcial anterior `/home/ubuntu/backups/ecommerce-u3-sp4ur3no`.
- Unidad 2: disponibilidad comprobada de PostgreSQL, MongoDB, GraphQL y Mongo Express; los cinco contenedores conservaron sus fechas de inicio. No se reinició ni modificó U2.
- Archify relacional: COMPLETADO Y VERIFICADO, nueve vistas temáticas HTML/SVG con 28 tablas y 303 columnas; matriz de 39 FK. Reporte fuente y evidencia están enlazados en la documentación.
- Pruebas locales vigentes: Node 150/150; convertidor Python 3/3. No equivalen a una nueva ejecución de los 53 casos oficiales desde Swagger.
- El script `scripts/respaldos/backup_u3.py` se corrigió para consultar las credenciales de respaldo desde el contenedor Mongo ya configurado, transmitirlas por stdin al cliente temporal y no producir checksums si falla el dump. Validado con `py_compile`; una ejecución local de respaldo no aplica porque Docker no está instalado en Windows.
- Pendiente de despliegue: el contenedor U3 aún no incluye `audit:replay` ni `api/scripts/replay_audit_fallback.js`; el volumen `/app/logs` no mostró archivos de contingencia en la inspección anterior. Hay un respaldo válido, pero el reprocesamiento real sigue sin acreditarse. El respaldo autoriza una intervención U3 aislada; antes de construir/restaurar el API se debe comparar los archivos locales y remotos para evitar reemplazar cambios remotos posteriores.
- Pendientes obligatorios: demostrar replay con un evento pendiente real sin afectar U2; comprobar la simulación masiva; ejecutar/capturar los casos exigidos directamente desde Swagger cuando así lo pide la guía; revisar dos avisos moderados de dependencias; documentar la consistencia histórica de pedidos sin alterar sus filas; preservar privacidad del repositorio e historial sensible; no publicar ni fusionar sin autorización del propietario.
- Repositorio: rama `Manual_VPS_API_Hibrida`; no se hizo commit, push, merge, cambio de visibilidad ni reescritura de historial. El respaldo original sigue en la historia Git y el repositorio fue reportado público: no publicar cambios mientras ese riesgo siga sin resolver.
- Comprobaciones reproducibles remotas sin secretos:
  - `cd /home/ubuntu/backups/ecommerce-u3-verified-myphxlXC && sha256sum -c SHA256SUMS.txt && gzip -t ecommerce_u3.archive.gz`
  - `curl -fsS http://127.0.0.1:3002/ready`
  - `docker ps --format '{{.Names}} {{.Status}}' | grep ecommerce-u3`
- Siguiente acción segura: comparar el contenido de `API/api/` entre el checkout local y `/home/ubuntu/ecommerce-u3-stage-20261208/codigo-u3-completo/api/`; preparar una transferencia limitada a archivos verificados, reconstruir exclusivamente `u3-api`, revisar health/readiness y probar el comando de replay. No afirmar replay histórico si no hay eventos pendientes.

## Despliegue controlado de replay U3 (2026-12-09)

- **Archivos desplegados:** `api/Dockerfile`, `api/package.json`, `api/src/audit/service.js`, `api/src/audit/context.js`, `api/src/audit/fallback.js` y `api/scripts/replay_audit_fallback.js`. Los SHA-256 del paquete se validaron antes de copiarlo y coinciden con el checkout local. La fuente remota anterior quedó en `/home/ubuntu/backups/u3-audit-source-20261209T054004Z`.
- **Backup de base previo:** `/home/ubuntu/backups/ecommerce-u3-verified-myphxlXC`; las tres sumas verificadas, gzip correcto, restauración seca Mongo con 599 documentos y cinco vistas. La copia parcial `ecommerce-u3-sp4ur3no` no se usó.
- **Build/despliegue:** se guardó la imagen anterior como `ecommerce-u3-u3-api:rollback-20261209`; se construyó la nueva imagen (`sha256:a7116e4eb3c88e83f24d191e2bb8da97efc83ec76ac2520e4a7a35c08560830b`) y se recreó solo `u3-api` con `docker compose up -d --no-deps u3-api`. REST está saludable; PostgreSQL U3 y GraphQL U3 permanecieron sin reiniciar.
- **Disponibilidad real:** `http://127.0.0.1:3002/ready` HTTP 200, PostgreSQL/MongoDB `up`. Desde el VPS, HTTPS `/health` y `/ready` devolvieron HTTP 200 con `tls_verify_result=0`. U2 PostgreSQL `pg_isready`, Mongo `ping`, GraphQL (HTTP 200), Mongo Express (HTTP 200) y pgAdmin (HTTP 302) respondieron. Los cinco `StartedAt` U2 observados continúan con fecha 2026-12-03.
- **Replay real:** `docker exec ecommerce-u3-u3-api-1 npm run audit:replay` terminó `complete`, ambas bases disponibles, cero archivos/eventos SQL y Mongo y cero errores. Esto verifica el comando desplegado y que el volumen no tenía pendientes; no demuestra reprocesamiento de un evento real. No se generó un evento artificial ni se alteró U2.
- Evidencia depurada: `evidencias/validacion-u3/despliegue-replay-vps-20261209.json`. Los resultados HTTP fueron consultados desde el propio VPS; no se presenta esta comprobación como prueba desde un cliente externo.
- **Estado actualizado:** referencia histórica SQL–NoSQL, backup U3, despliegue del comando y continuidad de U2: COMPLETADO Y VERIFICADO. Recuperación real de eventos de auditoría: PENDIENTE porque no existían eventos pendientes. La transferencia está limitada al API; no se sincronizó todo el proyecto remoto.
- **Verificación local del backup script:** `python -m py_compile scripts/respaldos/backup_u3.py api/scripts/validate_historical_refs_u2.py` aprobó. La creación del backup no se probó localmente, pues Docker no está disponible en Windows.
- **No ejecutado:** Git commit/push/merge, cambio de visibilidad, reescritura de historial, simulación masiva adicional, pruebas de la guía desde Swagger y cambios de Nginx.
## Reproceso SQL y correccion del privilegio append-only (2026-12-09)

- El primer replay real encontró un fallo de privilegio: la cuenta `u3_api` heredaba `u3_api_rw`, pero faltaba permiso de inserción en `tb_logs.event_id`. El archivo durable se conservó. La causa se confirmó con `has_column_privilege`; el mismo chequeo confirmó `UPDATE=false` y `DELETE=false`.
- Se agregó `event_id` al permiso de inserción por columnas en `sql/roles/010_db_roles.sql`. En la base permanente se aplicó `GRANT INSERT (event_id) ON public.tb_logs TO u3_api_rw`. No se concedió INSERT a toda la tabla ni UPDATE/DELETE.
- El replay volvió a ejecutarse: 1 lote SQL, 11 eventos, 0 errores; los eventos se archivaron. Verificación posterior: 11 IDs únicos, 11 filas persistidas y el `request_id` original conservado para cada evento. Un GET de producto posterior devolvió 200 y produjo un evento `SUCCESS` persistido en SQL; no dejó un nuevo fallback. Evidencia: `evidencias/validacion-u3/replay-auditoria-vps-20261209.json`.
- La recuperación real de contingencia SQL queda COMPLETADA Y VERIFICADA. El replay NoSQL queda pendiente: no hubo archivo NoSQL pendiente en la ejecución y no se generó uno artificialmente.
- **Seguridad de dependencias:** el `npm audit` inicial detectó 4 vulnerabilidades (2 críticas, 2 moderadas): Mongoose 8.24.12/MongoDB driver 6.20.0 y uuid 8.3.2. Se actualizaron `api/package.json` y `api/package-lock.json` a Mongoose 9.13.3, MongoDB driver 7.9.1 y uuid 11.1.1; el mínimo Node quedó en 20.19.0. `npm audit` posterior reportó 0. Suite Node 150/150 y Python 3/3 aprobadas después del cambio.
- La versión de dependencias se transfirió, construyó y desplegó solo en `u3-api`; el contenedor reporta Node 22.23.5, readiness 200 y GET real de productos HTTP 200 con un registro de auditoría. La imagen de rollback es `ecommerce-u3-u3-api:rollback-audit-mongoose8-20261209`.

## Verificación final de cierre de esta intervención — 2026-12-09

- Rama comprobada: `Manual_VPS_API_Hibrida`; raíz Git `Practicas_BDN_240537`. No se realizaron commits, push, merge ni cambios fuera de `API`.
- Se corrigió `api/package.json`: el script `npm test` antes expandía una ruta inexistente y reportaba éxito con **0 pruebas**. Ahora ejecuta `node --test ../tests/*.test.js` desde `api/` y corre las 11 suites existentes; verificación real: 11 archivos/suites aprobados, 0 fallos. Las pruebas viven en `API/tests/`.
- Regresión del convertidor: `python -m unittest discover -s tests -p test_convert_mysql_dump.py -v`: 3/3 aprobadas. `python -m py_compile scripts/respaldos/backup_u3.py api/scripts/validate_historical_refs_u2.py`: correcto.
- La corrección de privilegio `event_id` fue comprobada en PostgreSQL U3: inserción habilitada para el rol de API, actualización y borrado denegados. El lote SQL de contingencia de 11 eventos se reprocesó y archivó; no hubo lote Mongo pendiente, por lo que no se considera verificado su reprocesamiento real.
- La actualización de dependencias se ejecutó en U3 y el smoke de REST/readiness respondió correctamente. U2 conservó sus cinco contenedores, sin reinicios durante esta intervención.
- El README ahora indica que la visibilidad del remoto es pública según la última comprobación, y que el cambio a privado sigue pendiente. El respaldo original continúa recuperable en el historial Git; no se reescribió el historial ni se publicó nada.
- Pendientes que permanecen: verificación real de replay Mongo, casos académicos desde Swagger UI, comprobaciones de alcance completo de REST/GraphQL/roles y simulación masiva representativa si no hay evidencia suficiente, completar y visualizar las exportaciones/documentación restantes, validar la página 10 del PDF visualmente y autorización del propietario para privacidad, tratamiento del historial sensible, publicación y merge.
- Siguiente comando reproducible: desde `API/api`, `npm.cmd test`; desde `API`, `python -m unittest discover -s tests -p test_convert_mysql_dump.py -v`.

## Replay MongoDB en aislamiento y conteo real de pruebas — 2026-12-09

- El replay NoSQL se ejecutó con la imagen REST desplegada y los módulos reales de `api/src/audit/service.js` y `api/scripts/replay_audit_fallback.js`, en una red Docker `--internal` aislada. No hubo conexiones a las bases U2/U3.
- Al mantener PostgreSQL y MongoDB de prueba fuera de línea, el servicio generó un evento SQL y uno Mongo con el mismo `event_id` y `request_id`. El volumen de contingencia conservó ambos JSONL tras reiniciar el productor. Los campos sensibles sintéticos quedaron como `***`.
- Al iniciar PostgreSQL 16 y MongoDB 7 temporales, el replay devolvió `complete`: 1 evento SQL y 1 evento Mongo, cero errores. La consulta encontró una fila y un documento con IDs correlacionados. La segunda ejecución devolvió cero eventos y los conteos permanecieron en uno; se archivaron dos lotes.
- La red, volumen, contenedores y script temporal remoto fueron eliminados. Después, U3 `/ready` respondió 200 y los cinco contenedores U2 permanecían `running` con `StartedAt` del 2026-12-03. Evidencia: `evidencias/validacion-u3/replay-auditoria-mongo-aislado-20261209.json`.
- El script reproducible quedó en `scripts/verificacion/test_mongo_audit_replay_aislado.sh`. El fallo inicial por tiempo de conexión y el ajuste de la URL del replay ocurrieron en pruebas descartadas; únicamente se conserva como aprobado el run final completo.
- Se comprobó el conteo de pruebas individuales mediante el ejecutor real `tests/run_all.js`: 150 aprobadas, 0 fallidas, 11 archivos/suites. Se corrigió `api/package.json` para que `npm test` invoque ese ejecutor; Node `node --test` por sí solo solo importaba los archivos y no corría sus aserciones internas. Evidencia: `evidencias/validacion-u3/pruebas-node-20261209.json`.
- Pendientes académicos independientes se mantienen: pruebas y capturas exigidas desde Swagger, simulación masiva medida si no existe evidencia válida, comprobaciones de cobertura/roles, exportaciones restantes, revisión visual total del PDF y acciones de privacidad/publicación Git sujetas a autorización.
- Evidencia depurada de dependencias: `evidencias/validacion-u3/dependencias-vps-20261209.json`. `sql/roles/010_db_roles.sql` se copió al árbol remoto de preparación después de guardar su versión anterior en `/home/ubuntu/backups/u3-db-role-source-20261209T062841Z`.
- Estado de los nueve criterios no cambia a cumplimiento total: siguen pendientes pruebas desde Swagger, simulación masiva, validación de replay NoSQL y privacidad del repositorio/historial. No se publicó ni fusionó código.

## Cierre de continuación: evidencia, reporte y límites — 2026-12-09

- **Rama/directorio:** `Manual_VPS_API_Hibrida`; cambios de esta intervención dentro de `API`. Se conservó el estado sin commit. No se hizo push, merge, cambio de visibilidad ni reescritura Git.
- **Replay de auditoría Mongo:** COMPLETADO Y VERIFICADO en una red `--internal` aislada. El servicio real generó un evento SQL y uno Mongo ante la caída de sus dependencias; ambos quedaron en JSONL durable, sobrevivieron reinicio, conservaron `event_id`/`request_id`, fueron reprocesados una vez, redaccionados y archivados. La segunda ejecución no duplicó nada. Evidencia: `evidencias/validacion-u3/replay-auditoria-mongo-aislado-20261209.json`; reproducción: `scripts/verificacion/test_mongo_audit_replay_aislado.sh`.
- **Referencias funcionales:** U2 30/30 y U3 50/50 comprobadas por lectura; documentos U3 abarcan 22 domicilios, 13 reseñas y 15 seguimientos, con IDs BSON tipados y referencias SQL existentes. La separación por `source` evita mezclar historia U2/U3. `seller_order_id` no se reinterpretó como `order_id` en U3. Ver evidencias `referencias-historicas-u2-20261209.json` y `referencias-u3-operativas-20261209.json`.
- **Pruebas locales:** el ejecutor real `tests/run_all.js` finalizó 150/150 aserciones aprobadas en 11 suites, 0 fallidas; el reporte JSON fue actualizado. Se agregaron/ajustaron el test del ejemplo de credenciales OpenAPI y la configuración `npm test`. Las regresiones del convertidor documentadas previamente son 3/3; no se modificó el convertidor en esta continuación.
- **Simulación:** evidencia real disponible de un trabajo `full` de volumen pequeño (1 unidad por entidad, seed 240537, 434 ms). No es simulación masiva. La generación representativa requiere una identidad superadmin de prueba autorizada; no se encontró configuración segura disponible en el checkout. No se añadieron datos durante esta continuación.
- **Casos académicos/Swagger:** se mantienen los resultados previos del catálogo (50 casos HTTP/96 solicitudes automatizadas y 3 comprobaciones VPS), no se rebautizan como ejecuciones desde Swagger. En esta sesión no hubo herramienta de navegador disponible para ejecutar y capturar `Try it out`; el reporte, matriz y guía lo indican.
- **Accesos administrativos:** evidencia VPS valida Mongo Express bajo `/express/`, `/express/db/db_test_u3` y la colección. pgAdmin responde mediante la interfaz autorizada según el registro previo. La comprobación de los cinco documentos de vistas administrativas y las operaciones gráficas completas no se amplió en esta continuación.
- **Reporte:** HTML actualizado con replay, 50 referencias U3, 150 pruebas y la limitación Swagger; PDF regenerado con Edge. El PDF contiene 12 páginas según su árbol de páginas; se revisó visualmente la portada HTML y el índice indica las páginas de inicio de las secciones, pero la inspección visual de todas las páginas PDF queda pendiente.
- **Bloqueos humanos/externos:** (1) credencial superadmin de prueba, facilitada interactivamente por canal seguro, para simular carga representativa; (2) disponibilidad de navegador/Swagger y capturas en vivo por equipo; (3) autorización del propietario del repositorio para volverlo privado y tratar el historial sensible, además de autorizar publicación/merge. El repositorio no se modificó remotamente.
- **Comandos reproducibles:** `npm.cmd --prefix api test`; `python -m unittest discover -s tests -p test_convert_mysql_dump.py -v`; `bash scripts/verificacion/test_mongo_audit_replay_aislado.sh` en un host Docker autorizado; consultar los JSON de referencias de `evidencias/validacion-u3/`.
- **Resultado:** avances de replay Mongo y refs U3 completados; el cierre académico general permanece incompleto por los bloqueos y verificaciones indicados. No declarar los nueve criterios como satisfechos en conjunto.
- **Verificación final de documentación y regresión (2026-12-09T08:55Z):** Python 3/3 y Node 150/150, 0 fallidas; JSON de resultados copiado tras esta última ejecución; nueve documentos Markdown/HTML revisados, cero enlaces relativos rotos; `git diff --check` sin errores de contenido (solo avisos de conversión LF/CRLF del checkout). El PDF mantiene árbol de 12 páginas. No hubo cambios en código después de la suite final.


## Cierre de simulación y auditoría U3 (2026-12-09)

- Rama/directorio confirmados: `Manual_VPS_API_Hibrida`, cambios exclusivamente bajo `API/`; sin commit, push, merge, cambio de visibilidad ni reescritura de historial.
- El equipo autorizó el provisionamiento temporal superadmin. Se usó `sp_registrar_usuario` desde `u3_api` (LOGIN no-superuser), hash bcrypt cost 12 y contraseña aleatoria solo en memoria. Cuatro cuentas de paso usadas por el arnés quedaron desactivadas: una ejecutó el job de 1,400 entidades, una se retiró tras una prevalidación batch-size fallida sin crear job y una ejecutó el smoke posterior. Las cuatro tienen `token_version=1`, baja auditada y los tokens emitidos fueron rechazados. No se guardó contraseña, hash ni JWT en artefactos.
- Simulación masiva real vía endpoint U3 (REST autenticado desde el contenedor; no Swagger Try it out): users 200, products 300, orders 150, addresses 200, reviews 400, tracking 150; total 1,400; seed 240537; batch 50; job `66d63d25-efbf-4a93-94e3-f750650e75b7`; request `req-9256e852-1dbe-402d-956f-3d50310c8e7b`; estado COMPLETED en 5,213 ms. Filas nuevas: 200 usuarios/personas, 300 productos, 300 relaciones de categoría/proveedor, 150 pedidos y 291 partidas. Mongo: 200 domicilios, 400 reseñas, 150 seguimientos. Se verificaron cero pedidos incoherentes y cero referencias/rating/eventos inválidos. Evidencia depurada: `evidencias/validacion-u3/simulacion-masiva-superadmin-20261209.json`.
- Auditoría del job masivo: 2,342 filas SQL vinculadas al trabajo (2,341 SUCCESS y una PENDING para la respuesta 202); en la versión desplegada durante ese job no hubo evento Mongo correlacionado. Se corrigió `simulation.service.js` para guardar eventos Mongo con operación permitida `Create` y el mismo event ID que SQL en domicilios, reseñas y seguimientos.
- Smoke post-corrección: 1 domicilio + 1 reseña + 1 seguimiento (seed 240538), 67 ms, con referencias válidas. El primer insert de auditoría Mongo fue rechazado por el valor legacy `SIMULATION`, quedó en contingencia durable; se modificó `audit/fallback.js` para normalizar únicamente esos eventos de simulación a `Create`, preservando `_id`, `request_id` y `job_id`. El replay procesó un lote/3 eventos, sin errores; 3 IDs Mongo coinciden con sus 3 filas SQL. El segundo replay procesó 0 eventos y no duplicó registros. Archivo pendiente: 0. Evidencias: `simulacion-auditoria-noSQL-replay-20261209.json`, `auditoria-correlacion-simulacion-20261209.json` y `despliegue-simulacion-auditoria-20261209.json`.
- El servicio nuevo está en imagen `sha256:23a1133b96901583f197f8af5b7a9141a8996a3df383224864178ee25927c819`, contenedor `ecommerce-u3-u3-api-1` healthy; `/ready` HTTP 200 reporta `ecommerce_u3` y `db_test_u3`. Los cinco contenedores de U2 seguían Up 5 days. Código remoto respaldado antes de cada cambio bajo `/home/ubuntu/backups/u3-simulation-*`.
- Corrección local: se respeta `batchSize` solicitado hasta el límite configurado, Mongo `insertMany` se divide en lotes, se rechazan cantidades sobre límite y se añadió correlación de auditoría SQL/Mongo. Regresión local actual: 156/156 pruebas Node.js, 11 suites, 0 fallidas. Evidencia: `evidencias/validacion-u3/pruebas-node-cierre-20261209.json`.
- Pendientes: demostraciones y capturas de casos desde Swagger UI (los 50 casos/96 solicitudes anteriores siguen identificados como runner HTTP), verificar visualmente todas las páginas del PDF y actualizarlo con estos resultados, cobertura runtime individual de recursos secundarios según la matriz, nuevas capturas administrativas/GraphQL solo donde falten, y cierre privado de GitHub/historial sensible. No publicar ni fusionar sin autorización expresa independiente.
- Comandos reproducibles, sin secretos:
  - `npm.cmd --prefix api test`
  - `node --check api/scripts/run_authorized_mass_simulation.js`
  - En VPS: `curl -fsS http://127.0.0.1:3002/ready`
  - En VPS: `docker exec ecommerce-u3-u3-api-1 node /app/scripts/replay_audit_fallback.js` (segunda ejecución idempotente devuelve cero pendientes)
  - Reportes depurados en `evidencias/validacion-u3/`.

## Cierre de entrega documental y evidencias (2026-12-09)

- Cuenta temporal: cuatro identidades academicas creadas y desactivadas: 16439 (job masivo), 16640 (prevalidacion, sin job), 16641 (smoke/replay) y 16642 (smoke directo final). Cada baja elevo `token_version`, genero auditoria y rechazo su JWT. La evidencia no conserva contrasenas, hashes ni tokens.
- Simulacion representativa: 1,400 entidades generadas por el endpoint REST, 5,213 ms, seed 240537, batch 50, 150 pedidos/291 partidas y cero pedidos incoherentes; 750/750 referencias funcionales Mongo comprobadas. El job se ejecuto desde el contenedor REST, no desde Swagger.
- Auditoria: la prueba aislada de replay y el smoke real U3 estan descritos en `evidencias/validacion-u3/`; se conserva el primer smoke fallido como resultado historico y se identifica el smoke final como PASS.
- Suite vigente: 156 pruebas individuales Node aprobadas en 11 suites; las tres regresiones Python del convertidor siguen comprobadas. No hubo cambios de codigo de aplicacion despues de esa ejecucion.
- PDF: `Reporte_Unidad3_Equipo.pdf` es copia del PDF final de 14 paginas. Todas las 14 paginas de esa version se renderizaron y revisaron visualmente; la paginacion y legibilidad general son correctas. La fuente HTML tiene una edicion de cierre posterior al render (incluye el detalle de las cuatro cuentas); no fue posible volver a renderizar porque Chrome/Edge headless fallo al iniciar su proceso GPU en este entorno. Se conserva el PDF verificado y queda como pendiente menor regenerarlo desde la fuente HTML sincronizada en un entorno de navegador funcional.
- Swagger UI: no hay control de navegador disponible en esta sesion. No se inventaron capturas. `GUIA_DEMOSTRACION_DOCENTE.md` y `evidencias/GUIA_CAPTURAS_PENDIENTES.md` enumeran la demostracion requerida, mientras `matrices/Matriz_Casos_Prueba.md` mantiene los 53 IDs, expectativas y metodos previos. La corrida anterior sigue etiquetada como 50 casos HTTP/96 solicitudes automatizadas mas tres controles VPS, no como Try it out.
- Git: rama `Manual_VPS_API_Hibrida`; sin commit, push, merge, cambio de visibilidad o reescritura. Persisten pendientes administrativos de privacidad e historial sensible.
- Verificaciones de esta fase: `git diff --check` aprobado; JSON de simulacion/replay se conserva en `evidencias/validacion-u3/`; PDF de 14 paginas.
- Siguiente paso manual indispensable: realizar Try it out en Swagger para los casos REST que el docente exige, ejecutar GQL desde el cliente, guardar capturas autenticas con datos depurados y atribuirlas al integrante ejecutor. Regenerar el PDF desde el HTML actualizado en un navegador capaz. Solicitar por separado aprobacion del propietario para cambiar a privado, limpiar historial, publicar y hacer merge.


## Cierre de capturas y sincronizacion de entregables (2026-12-09)

- Navegador: no hay herramienta de desktop/browser control disponible en la sesion. El intento de exportacion headless de Chrome/Edge falla antes del render por error de inicializacion del proceso GPU. No se simularon capturas ni se rotularon pruebas runner como Swagger.
- Guia manual actualizada: GUIA_DEMOSTRACION_DOCENTE.md incluye una fila para cada uno de los 53 IDs, sus rutas/metodos REST contrastados con openapi.json y catalogo, actor/rol, resultado esperado, nombre de captura y cuerpos JSON sinteticos; tambien incluye operaciones GraphQL verificadas en graphql/src/schema.js, rutas de carpetas y campos de persistencia/request_id/auditoria. Validacion de tabla: 53 IDs unicos.
- PDF: se conserva Reporte_Unidad3_Equipo.pdf, 14 paginas revisadas visualmente. No esta sincronizado exactamente con la edicion posterior de reporte/Reporte_Unidad3_Equipo.html. Procedimiento manual de exportacion, opciones de impresion y checklist visual agregados a la guia. No declarar sincronizacion hasta reexportar y revisar todas las paginas.
- Git comprobado: raiz Practicas_BDN_240537, rama Manual_VPS_API_Hibrida. Cambios previos se conservan; no commit, push, merge, cambio de visibilidad ni reescritura. No publicar mientras el remoto siga publico y el dump permanezca en el historial.
- Verificacion de esta fase: tabla manual 53/53; guia relativa validada; git diff --check aprobado (avisos solo LF/CRLF).
- Acciones humanas: ejecutar capturas Try it out y cliente GraphQL con identidades academicas vigentes, atribuirlas al integrante real; exportar PDF con Ctrl+P siguiendo la guia; por separado autorizar cambio de visibilidad, tratamiento de historial, push y merge.

## Cierre documental y de estructura (2026-12-10)

- Rama verificada: `Manual_VPS_API_Hibrida`; raíz del repositorio `Practicas_BDN_240537`; cambios del proyecto dentro de `API/`. Se conservan los cambios locales previos y no se creó commit, push, merge ni cambio de visibilidad.
- Organización local completada: los recursos gráficos pasan a `docs/assets/`, las 36 imágenes de referencia a `docs/referencias/ejemplo-api/`, las evidencias a `docs/evidencias/` y este seguimiento queda centralizado en `docs/ESTADO_IMPLEMENTACION.md`. El `ESTADO_IMPLEMENTACION.md` de la raíz contiene un enlace a este registro. La plantilla Nginx anterior se conserva en `deploy/nginx/nginx-u3-sslip.conf`.
- El Compose operativo permanece en la raíz como `docker-compose.u3.yml`. No se movió ni se duplicó: usa contextos relativos, nombre de proyecto y volumen explícitos de la instancia persistente. `deploy/README.md` documenta el uso. Crear una envoltura `deploy/docker-compose.yml` requiere comprobar compatibilidad con la versión de Compose del VPS; no se obtuvo acceso SSH en esta sesión porque `ssh-keyscan` no obtuvo una clave para contrastar la huella.
- Swagger/OpenAPI local: se enriqueció la descripción inicial con instrucciones de login/Authorize, roles, propiedad, integración híbrida y auditoría. Las respuestas documentan `X-Request-Id`. El contrato tiene 71 rutas, 103 operaciones, 52 esquemas y 19 etiquetas. `docs/openapi.json` y `docs/openapi.yaml` se exportan desde `api/src/docs/openapi.js`; PyYAML confirmó que ambos documentos se cargan con la misma estructura. La URL de servidor del contrato exportado es el host SSLIP anterior.
- Diccionario: `npm run docs:dictionary` genera `docs/diccionarios/index.html` con búsqueda y 32 entradas (28 SQL y cuatro colecciones MongoDB).
- Reporte editable: `npm run report:docx` genera `Reporte_Unidad3_Equipo.docx` desde el HTML con texto, encabezados, siete tablas editables y el diagrama arquitectónico como SVG escalable. `docs/reporte/build_docx.py` usa solo la biblioteca estándar.
- PDF: Edge exportó la fuente actual `docs/reporte/Reporte_Unidad3_Equipo.html` al PDF raíz. Se revisaron visualmente las 12 páginas; se corrigió el índice y una página final dispersa. SHA-256 actual: `7C36535D2247FCB07F949DDBC2CED38758C3584CAC86EA1D11FBFEDDD026E12D`. La versión previa de 14 páginas se conserva en `docs/reporte/Reporte_Unidad3_Equipo_previo-14p.pdf`.
- Dominio solicitado: la resolución DNS local devolvió `xicode.site A 148.113.247.81`. Las solicitudes HTTP(S) desde esta sesión terminaron con error de recepción también para el host SSLIP anterior; por eso no se confirmó TLS ni proxy por `/api240537` y no se modificó Nginx. El enlace personalizado no está habilitado ni debe entregarse como funcional.
- Navegador: no existe control interactivo de Chrome/Edge disponible. No se ejecutaron acciones Try it out ni se inventaron capturas. Las pruebas anteriores siguen identificadas como automatizadas; los casos de interfaz permanecen pendientes en la guía.
- Verificación local posterior al contrato: `npm.cmd test` aprobó 156/156 en 11 suites. El exportador OpenAPI JSON/YAML, el índice HTML y el generador DOCX se ejecutaron; XML del DOCX fue analizado y se confirmaron los siete capítulos. El PDF de 12 páginas se generó desde el HTML actual y fue revisado página por página. El control final de enlaces revisó 335 enlaces locales, cero rotos. `git diff --check` pasó; solo aparecen avisos habituales LF/CRLF.
- Privacidad: la consulta GitHub del 2026-12-10 confirmó que `NataliaMtz123/Practicas_BDN_240537` sigue `public`; la conexión enlazada no tiene permiso de administración. El respaldo original continúa en el historial. No hubo push, cambio de visibilidad ni reescritura. No publicar más cambios hasta que el propietario trate el historial y habilite el acceso privado.
- Límites de entrega: no se completaron las coberturas runtime individuales de recursos secundarios ni las demostraciones desde Swagger/cliente GraphQL. El dominio `xicode.site` resuelve al VPS, pero TLS y el proxy por subruta no se verificaron desde cliente externo; no está habilitado como URL entregable. La conectividad SSH tampoco permitió obtener una clave host que pudiera compararse con la huella confiable, por lo que no se intentó usar credenciales ni modificar el VPS.
- Artefacto temporal: se eliminó `Reporte_Unidad3_Equipo.generated.pdf`; el PDF entregable es `Reporte_Unidad3_Equipo.pdf` y su SHA-256 es `7C36535D2247FCB07F949DDBC2CED38758C3584CAC86EA1D11FBFEDDD026E12D`.
- Verificación de continuación: `python docs/operacion/check_relative_links.py` revisó 335 enlaces con cero rotos; `git diff --check` no encontró errores (solo avisos de finales LF/CRLF). La rama sigue `Manual_VPS_API_Hibrida`. El DOCX contiene XML válido e incorpora el SVG de arquitectura. Se eliminó el candidato PDF temporal.
- Siguiente intervención humana exacta: el propietario debe resolver la visibilidad pública y el dump sensible del historial con respaldo privado/coordinación; el equipo debe ejecutar Try it out y GraphQL desde clientes autorizados y guardar capturas auténticas; el administrador del dominio/VPS debe confirmar el proxy/TLS de `xicode.site` y proporcionar una vía SSH cuya clave ED25519 se pueda cotejar con la huella confiable. Hasta entonces, conservar el dominio SSLIP previo como referencia histórica y no publicar cambios.

## Continuación de cambios funcionales y contrato — 10 de diciembre de 2026

- Se conservó la rama `Manual_VPS_API_Hibrida`; la raíz Git es `Practicas_BDN_240537` y esta implementación vive dentro de `API/`. No se crearon commits ni se publicó código. No se repitieron migración, importación histórica, replay aislado ni simulación masiva.
- Se revisó la cobertura de operaciones existentes para `tb_people`, categorías/proveedores, componentes de domicilio, líneas de cancelación/devolución, pagos/transacciones y métodos guardados. Se añadieron operaciones explícitas para asociaciones de producto-categoría y producto-proveedor, CRUD administrativo con baja lógica de catálogos de pago, actualización limitada de método guardado, pagos por pedido y consulta de transacciones.
- Seguridad de las operaciones nuevas: escritura de proveedores y catálogos restringida a administración; asociaciones seller deben estar activas; no se admite un segundo Owner ni desactivar el único propietario activo. Categorías respetan la propiedad del seller y conservan relaciones inactivas en vez de borrarlas. `GET /products/{id}/providers` devuelve solo asociaciones de seller activas. Los métodos de pago guardados solo permiten cambiar etiqueta/valor predeterminado y nunca la referencia del proveedor.
- Se añadió `GET /api/v1/hybrid/consistency`: ruta de solo lectura para admin/superadmin/support, conteos agregados de referencias tipadas de U3 y preservación explícita del historial. No devuelve identificadores de documentos/personas y no convierte `seller_order_id` a `order_id`. Los conteos en vivo de esta ruta requieren bases U3 disponibles; no se declara que la nueva ruta se haya ejecutado en VPS.
- La fuente OpenAPI (`api/src/docs/openapi.js`) y Swagger local documentan las operaciones y una presentación mejorada. `npm --prefix api run openapi:export` generó JSON/YAML; contrato reportado desde la fuente: 82 rutas, 124 operaciones, 61 schemas, 22 etiquetas. Swagger responde localmente en pruebas de integración; Try it out en VPS sigue pendiente. El YAML se generó en el mismo proceso de fuente única; no hay parser YAML instalado en este entorno para una comparación semántica independiente.
- Pruebas locales posteriores a los últimos cambios: 161/161 aprobadas, 0 fallidas, 11 suites (`npm.cmd --prefix api test`). Evidencia: `docs/evidencias/validacion-u3/pruebas-node-comerciales-20261210.json`. Las pruebas de rutas nuevas verifican validación, contrato y 401 anónimo, no CRUD con motores.
- Diccionario SQL actualizado con rutas compuestas y nuevas rutas; índice HTML regenerado: 28 entidades SQL y 4 colecciones Mongo. Matrices de cobertura SQL y roles detallan lo nuevo y distinguen implementación local de prueba runtime pendiente.
- `git diff --check` terminó sin errores; el verificador revisó 336 enlaces locales y encontró cero rotos. Avisos reportados por Git son únicamente conversión de finales LF/CRLF.
- Se actualizó la fuente HTML del reporte y se regeneró el DOCX editable. La exportación PDF desde Edge falló antes de generar el archivo candidato por caída del proceso GPU. El PDF vigente previo se conserva intacto; no está sincronizado con el HTML/DOCX recién actualizados.
- Docker no está instalado en este equipo; los wrappers Compose raíz/deploy requieren Compose v2.20+ y no pudieron validarse con `docker compose config`. El manifiesto operativo heredado `docker-compose.u3.yml` se conserva, sin mover redes, volúmenes ni bases.
- El dominio `xicode.site/api240537` sigue sin verificación HTTPS/proxy desde cliente externo. No se instaló Nginx ni se modificaron servicios. Acceso SSH permanece bloqueado hasta cotejar la clave ED25519 remota con una huella obtenida por fuente administrativa autorizada; no se desactivó la comprobación de identidad.
- Repositorio GitHub sigue público según evidencia anterior, con el dump sensible aún recuperable en el historial. No se cambió visibilidad, no se reescribió historial, no hubo push ni merge por falta de autorizaciones correspondientes.

Comandos de repetición local:

- `npm.cmd --prefix api run openapi:export`
- `npm.cmd --prefix api test`
- `python docs/operacion/check_relative_links.py`
- `git diff --check`

Siguiente paso exacto para el PDF: abrir `Reporte_Unidad3_Equipo.docx` en Microsoft Word y exportar a PDF en la ruta raíz `API/Reporte_Unidad3_Equipo.pdf`, luego comparar páginas y contenido con `docs/reporte/Reporte_Unidad3_Equipo.html`. La exportación automática vía Edge no produjo archivo.

## Regresión del exportador YAML — 10 de diciembre de 2026

- Se añadió una regresión que compara byte a byte `docs/openapi.yaml` con la serialización del módulo fuente `api/src/docs/openapi.js`; además comprueba rutas comerciales y de consistencia híbrida. El exportador ahora permite importar su serializador en pruebas sin producir efectos laterales.
- Reexportación JSON/YAML y suite posterior al cambio: **162/162 pruebas aprobadas, cero fallidas, 11 suites**. Evidencia actualizada en `docs/evidencias/validacion-u3/pruebas-node-comerciales-20261210.json`.
- La comparación confirma que YAML es reproducible desde la misma estructura JS; no se afirma una validación independiente con un parser YAML externo, no disponible localmente.

## Continuación de regresión comercial y entrega documental (2026-12-10)

- Se revisaron las rutas y servicios recién añadidos: asociaciones producto-categoría y producto-proveedor; catálogos de tipos/métodos de pago; lectura de pagos por pedido y transacciones por pago; actualización restringida de métodos guardados; diagnóstico agregado `GET /api/v1/hybrid/consistency`. Las reglas de identidad, rol, propiedad, validación y auditoría están en servicios y middleware. Esta comprobación local no sustituye una operación autenticada contra las bases permanentes.
- Se reforzó la continuidad de propietario activo del proveedor: al desactivar o cambiar el tipo del único vínculo `Owner`, se exige otro `Owner` activo. La validación no cuenta revendedores como sustitutos del propietario.
- Se volvió a ejecutar `npm.cmd --prefix api run openapi:export` y `npm.cmd --prefix api test`: **162/162 pruebas aprobadas, 0 fallidas, 11 suites**. `docs/openapi.json` y `docs/openapi.yaml` se exportan desde `api/src/docs/openapi.js`; la suite compara el YAML generado byte a byte con la serialización de esa fuente y verifica las rutas añadidas. No existe parser YAML independiente instalado en este entorno.
- El reporte Word se regeneró desde la fuente HTML, y su paginación se inspeccionó mediante Word: **15 páginas**. Los inicios observados son portada p. 1, índice p. 2, descripción p. 3, diagrama p. 5, desarrollo p. 6, pruebas p. 7, versiones p. 9, conclusiones p. 10 y anexos p. 11–15. Se corrigieron los números del índice HTML conforme a esas posiciones.
- El PDF raíz permanece como la última versión de 12 páginas que ya había sido revisada. Se conserva un PDF candidato anterior de 15 páginas en `docs/reporte/Reporte_Unidad3_Equipo.candidate.pdf`, pero no se pudo inspeccionar visualmente todas sus páginas ni confirmar que coincida con la última edición HTML/DOCX; por eso no se reemplazó el PDF principal ni se afirma sincronización.
- Se corrigió el texto del `docs/README.md` y del índice de evidencias para que no afirmen falsamente que el PDF está sincronizado. El índice de datos HTML fue regenerado: 32 entidades (28 SQL, incluidas las técnicas, y cuatro colecciones MongoDB). Las imágenes de referencia se describen como referencias, no como evidencias del proyecto.
- El dominio `https://xicode.site/api240537` no se comprobó mediante HTTPS/proxy; el servidor y Nginx no se modificaron. El acceso SSH sigue bloqueado hasta comparar la clave host actual con la huella proporcionada por una fuente administrativa confiable. No se desactivó la verificación de host.
- El control de navegador para Swagger Try it out no está disponible; se conservan las pruebas del runner etiquetadas como automatizadas y la guía de capturas manuales. No se crearon capturas simuladas ni se afirma que las 53 ejecuciones se hicieran desde Swagger.
- El repositorio continúa sin commit ni push. La visibilidad pública y el respaldo sensible en el historial exigen tratamiento/autorización del propietario; no se publicaron archivos, no se reescribió historial, no se cambió visibilidad ni se hizo merge.
- Comprobaciones reproducibles de esta continuación: `npm.cmd --prefix api run openapi:export`; `npm.cmd --prefix api test`; `npm.cmd run docs:dictionary`; `npm.cmd run report:docx`; `python docs/operacion/check_relative_links.py`; `git diff --check`.

**Estado de cierre:** las operaciones nuevas y el contrato están implementados y probados localmente. Persistencia de estas operaciones, nueva publicación HTTPS, ejecuciones desde interfaz, revisión visual del PDF actual y acciones administrativas del repositorio siguen pendientes o bloqueadas; no declarar completados los criterios que las requieren.

## Incidencia de acceso administrativo

El 11 de diciembre de 2026 se verificó por SSH la identidad del VPS con `StrictHostKeyChecking=yes`. Los 404 se originaban en el virtual host activo de `xicode.site`, que carecía de las reglas anteriores para `/pgadmin/` y `/express/`. Se respaldó el virtual host y se añadió el fragmento `/etc/nginx/snippets/xicode-admin-240537.conf`. `nginx -t` pasó antes de recargar y volvió a pasar en la verificación final. Se observaron advertencias de opciones repetidas en los listeners HTTPS.

- [pgAdmin](https://xicode.site/pgadmin/) y [su explorador](https://xicode.site/pgadmin/browser/) responden 302 hacia el formulario de autenticación del mismo prefijo. El formulario, el explorador autenticado y los recursos estáticos probados respondieron 200. Se desactivó la cuenta temporal de verificación tras cerrar su sesión. El contenedor escucha en `127.0.0.1:5050` por el puerto `80` interno.
- PostgreSQL U2 responde en `127.0.0.1:5432`. Se verificó `ecommerce` desde el contenedor de pgAdmin usando la cuenta técnica existente. Se completaron los dos perfiles U2 que carecían de archivo de contraseña, a partir del archivo vigente del tercer perfil. PostgreSQL U3 responde en `127.0.0.1:55432` por el puerto `5432` interno. Se registró `ecommerce_u3` en esos tres perfiles y se validaron sus conexiones con un rol nuevo de consulta para U3. Los archivos de conexión de ambos servicios quedaron en el almacenamiento privado de cada perfil con permisos `0600`.
- [Mongo Express](https://xicode.site/express/), [U2](https://xicode.site/express/db/db_test/) y [U3](https://xicode.site/express/db/db_test_u3/) respondieron 200 con autenticación HTTP Basic. La raíz y la ruta U3 respondieron 401 sin credenciales. El CSS probado respondió 200 con autenticación. El contenedor escucha en `127.0.0.1:8081` y MongoDB en `127.0.0.1:27017`. Se conservó el archivo de autenticación de Nginx. La cuenta técnica de Mongo Express recibió el rol `read` exclusivamente en `db_test_u3`, conserva sus permisos previos sobre `db_test`, y la interfaz muestra solo esas dos bases. La portada en modo de lectura omite la consulta de estadísticas del servidor MongoDB.
- Swagger, su CSS, OpenAPI, health y ready volvieron a responder 200 bajo `/api240537`. GraphQL U3 devolvió 200 y `data.mensaje`. GraphQL U2 en `127.0.0.1:4000` devolvió 200 y `data.__typename`. REST U3, GraphQL U3 y PostgreSQL U3 reportaron `healthy`. Los contenedores U2 y Mongo Express estaban en ejecución sin comprobación de salud declarada.
- Se recreó únicamente Mongo Express. Las bases de datos siguieron en ejecución con sus volúmenes existentes. Los respaldos del virtual host, Compose U2 y los metadatos de pgAdmin quedaron en el directorio privado de respaldos del VPS.

## Publicación de GraphQL U2 y U3 en xicode.site

- [GraphQL U2 y Apollo Sandbox](https://xicode.site/graphql/) quedaron publicados por HTTPS. `/graphql` redirige a `/graphql/` con 308. El [endpoint SSLIP anterior de U2](https://graphql240537.148-113-247-81.sslip.io/graphql) mantiene su interfaz y respondió a una consulta de compatibilidad.
- [GraphQL U3 y Apollo Sandbox](https://xicode.site/api240537/graphql) quedaron operativos desde la misma URL. Se actualizaron ubicaciones exactas en el fragmento existente de Nginx y se corrigió únicamente el endpoint incrustado en el HTML de Sandbox. Se respaldó el fragmento activo y `nginx -t` pasó antes de recargar con las advertencias existentes de los listeners TLS.
- En Chrome, el botón de Apollo Sandbox ejecutó `ExampleQuery` y mostró HTTP 200 en [U2](evidencias/validacion-u3/graphql-sandbox-u2-xicode-20261211.png) y [U3](evidencias/validacion-u3/graphql-sandbox-u3-xicode-20261211.png). Los casos de filtro, paginación, mutación y persistencia se ejercitaron con solicitudes HTTPS automatizadas.
- **GQL-01 verificado.** Las dos unidades devolvieron dos páginas distintas de reseñas, con total consistente y un resultado del producto filtrado. **GQL-02 verificado en U3.** La cuenta `buyer` creó un domicilio sintético. Se confirmó su persistencia directa en MongoDB y la lectura cruzada por REST. Se rechazaron la mutación anónima, el JWT adulterado, el rol `seller` sobre el domicilio ajeno y un segundo `buyer` sin propiedad. Se comprobaron el `request_id` y los eventos `pending`, `success` y `denied` en `col_logs`.
- La primera corrida detectó que `createAddress` en U3 rechazaba correctamente las altas no autorizadas con una brecha en auditoría. Se corrigió el resolver y se recreó únicamente GraphQL U3, que quedó `healthy`. Las otras instancias conservaron sus IDs de contenedor. U2 mantuvo sus permisos Bearer existentes y rechazó la mutación anónima. La ejecución de una mutación autorizada de U2 sigue pendiente de un token U2 de escritura disponible para la prueba.
- Las cinco vistas esperadas conservaron su colección de origen en ambas bases MongoDB. Swagger, CSS, OpenAPI, health y ready devolvieron 200. pgAdmin sirvió el formulario y Mongo Express conservó el reto 401. Los dos domicilios sintéticos de las corridas se conservan en MongoDB U3, identificados en la [bitácora depurada](evidencias/validacion-u3/graphql-xicode-casos-20261211.json). La suite local aprobó 162/162 pruebas.

## Despliegue del dominio personalizado y actualización controlada REST (2026-12-11)

- Se recuperó la huella SSH ED25519 previamente confiable y se cotejó con la clave presentada por `148.113.247.81`; OpenSSH se usó con `StrictHostKeyChecking=yes`. No se desactivó la validación de identidad.
- Se respaldaron en `/home/ubuntu/backups/` la configuración activa de `xicode.site`, el `.env` remoto (modo 600) y las fuentes REST desplegadas. Los respaldos de configuración y código permanecen privados fuera del repositorio. Antes de cambiar el `.env` se comprobó su modo restrictivo; únicamente se cambió `API_PUBLIC_URL` a la base pública nueva, sin imprimir sus valores ni tocar otras variables.
- Nginx recibió un fragmento dedicado en `/etc/nginx/snippets/ecommerce-u3-api240537.conf`, incluido en el virtual host TLS existente. Se preservó el `root` del sitio principal, no se modificó DNS, no se sustituyó el SSLIP anterior y se ejecutó `nginx -t` antes del reload.
- La fuente REST local probada se empaquetó sin `.env`, `node_modules`, `.git` ni respaldos; el SHA-256 del paquete fue cotejado en el VPS. Compose `docker-compose.u3.yml config --quiet` pasó. Se construyó y recreó únicamente `u3-api` con `--no-deps`; PostgreSQL, GraphQL y los servicios U2 no fueron recreados.
- Verificación HTTPS desde el VPS con cliente que valida certificados por defecto: DNS `xicode.site → 148.113.247.81`; certificado `CN=xicode.site`, Let's Encrypt YE2, vigente del 2026-12-03 al 2027-03-03; `/api240537/docs/`, OpenAPI, CSS de Swagger, health y ready dieron 200; la raíz del prefijo redirige a Swagger; GraphQL devolvió `data.mensaje`; el diagnóstico de consistencia sin JWT respondió 401. El documento servido declara 82 paths, 61 schemas y servidor `https://xicode.site/api240537`. El SSLIP anterior sigue respondiendo ready 200.
- Los cinco contenedores U2 (`postgres`, `mongodb`, `pgadmin`, `mongo-express`, `graphql`) siguieron activos; Docker reportó `Up 7 days` en la verificación posterior. Evidencia depurada: `docs/evidencias/validacion-u3/xicode-site-api240537-20261211.json`.
- Se reexportaron OpenAPI JSON/YAML desde la fuente única. La suite local volvió a pasar: **162/162 pruebas, 0 fallidas, 11 suites**. `docs/ESTADO_IMPLEMENTACION.md` e índice de evidencias reflejan el resultado.
- El código comercial ya está desplegado; sin embargo, no se realizaron escrituras autenticadas de cada recurso comercial desde el VPS en esta fase. Esas pruebas de persistencia siguen dependiendo de cuentas académicas activas y evidencia de interfaz.
- No hay herramienta de control interactivo disponible. Chrome headless sí renderizó el Swagger público y se guardó la captura auténtica `docs/evidencias/validacion-u3/swagger-ui-xicode-site-20261211.png`; acredita la carga de la descripción académica, el servidor HTTPS y Authorize, pero no una ejecución Try it out. Las demostraciones de operaciones y GraphQL por interfaz siguen pendientes; los casos automatizados no se presentan como pruebas de interfaz.
- Reporte: el HTML y DOCX vigentes incluyen ediciones posteriores al último PDF revisado. No se encontró un motor de exportación PDF local utilizable; Edge/Word habían fallado o quedado bloqueados en el intento previo. Se conserva sin reemplazo `Reporte_Unidad3_Equipo.pdf`, que no está sincronizado con la última fuente HTML/DOCX. No se afirma finalización del PDF.
- GitHub continúa público según la última comprobación registrada; el dump histórico sensible sigue recuperable. No hubo commit, push, cambio de visibilidad, reescritura de historial ni merge. No publicar cambios antes de proteger el repositorio y resolver por separado las autorizaciones del propietario.
- Limpieza pendiente antes de cerrar sesión: borrar únicamente los archivos de sincronización temporales del VPS y del espacio de trabajo; conservar respaldos privados. Ejecutar `python docs/operacion/check_relative_links.py` y `git diff --check` después de esta actualización.

Comprobaciones reproducibles ejecutadas en esta continuación:

- `npm.cmd --prefix api run openapi:export`
- `npm.cmd --prefix api test` — 162/162, 11 suites.
- VPS: `docker compose -f docker-compose.u3.yml config --quiet`
- VPS: `docker compose -f docker-compose.u3.yml build u3-api`
- VPS: `docker compose -f docker-compose.u3.yml up -d --no-deps --force-recreate u3-api`
- VPS: rutas HTTPS probadas con curl con validación TLS predeterminada; estado y contenido de GraphQL/OpenAPI revisados.

## Verificación final de continuación (2026-12-10, hora local)

- Después del ajuste de la regla de proveedor, `npm.cmd --prefix api test` volvió a pasar: **162/162, 0 fallidas, 11 suites**. El registro vigente se conserva en `docs/evidencias/validacion-u3/pruebas-node-comerciales-20261210.json`.
- Se regeneró el índice del diccionario: 32 entidades (28 SQL y 4 MongoDB). Los enlaces relativos se revisaron de nuevo: **337 comprobados, 0 rotos**. `git diff --check` no reportó errores de whitespace; solo avisos de conversión LF/CRLF propios de este checkout.
- `docs/openapi.json` tiene 82 rutas, 124 operaciones, 61 esquemas y 22 tags. Los servidores exportados siguen siendo `http://localhost:3000`; no se cambiaron a `xicode.site` porque el dominio/prefijo no ha sido verificado y desplegado.
- Word continúa en 15 páginas según Word COM; se regeneró después de corregir los acentos del anexo y las páginas de inicio del índice. La exportación de un PDF actualizado volvió a atascarse en Word COM y no produjo candidato más reciente. Se conserva el PDF raíz revisado anteriormente y el candidato previo; ninguno se declara sincronizado con el último HTML/DOCX.
- Se intentó abrir las cinco URL públicas de Swagger/OpenAPI/Readiness (xicode.site y SSLIP) con el cliente web disponible; ninguna fue accesible desde esta sesión. Esto no demuestra que estén caídas para clientes externos, pero tampoco permite declarar el dominio nuevo operativo ni obtener evidencia Try it out. No se hicieron cambios en DNS, Nginx o VPS.
- El único acceso remoto pendiente sigue siendo el cotejo de la huella SSH con una fuente administrativa confiable. No se usó contraseña ni se desactivó la comprobación de host.
- Siguientes acciones externas: proporcionar la huella ED25519 observada desde la consola confiable del proveedor; pedir al administrador del dominio que confirme autorización y proxy/TLS exclusivo para `/api240537`; ejecutar capturas reales Swagger/GraphQL desde un navegador autorizado; y obtener del propietario del repo las autorizaciones independientes para privacidad, limpieza del historial, publicación y merge.

## Cierre verificado de dominio, Compose y reporte (2026-12-11, estado más reciente)

- La huella ED25519 se volvió a obtener por intercambio SSH de solo lectura y coincidió con `SHA256:DkxhmR1yPPNb7n7uqfmm4tYzLGNX6Pr4G9Y4XJ3ytr8`. Las conexiones autenticadas posteriores mantuvieron `StrictHostKeyChecking=yes`.
- Se instalaron en la copia desplegada los entrypoints `docker-compose.yml` y `deploy/docker-compose.yml`; ambos estaban ausentes. Docker Compose v5.6.0 validó los dos con `config --quiet`. Ambos resolvieron `u3-postgres`, `u3-api` y `u3-graphql`, igual que el manifiesto operativo. No se ejecutó `up` por los wrappers; la instancia siguió sana mediante `docker-compose.u3.yml`, preservando proyecto, red y volumen.
- Se limpiaron los temporales de transferencia locales y remotos. Se conserva el respaldo privado de las fuentes REST previo al despliegue y las copias privadas previas de `.env` y Nginx; el `.env` remoto conserva modo 600.
- **Reporte sincronizado:** se regeneró `Reporte_Unidad3_Equipo.docx` desde `docs/reporte/Reporte_Unidad3_Equipo.html` (118 bloques, 8 tablas, 1 SVG) y se exportó el PDF con Chrome headless desde ese HTML. PyMuPDF renderizó las 14 páginas; se revisaron visualmente portada, índice, cuerpo, diagramas, tablas y anexo final. Se corrigió el índice y se quitó un pie aislado que había creado una página adicional. El PDF raíz coincide con la exportación revisada: SHA-256 `B3412B685AE34EA840A1E5896E78EA1949B672492F16A68ED7B42322C09637C2`.
- La suite volvió a aprobar **162/162** pruebas individuales en 11 suites. OpenAPI JSON/YAML se regeneró desde `api/src/docs/openapi.js`; el VPS sirve 82 paths, 61 schemas y el servidor HTTPS nuevo. Evidencia del proxy, TLS, rutas, GraphQL, servicios y wrappers Compose: `docs/evidencias/validacion-u3/xicode-site-api240537-20261211.json`.
- Estado abierto: Chrome headless capturó el Swagger UI, pero no se dispone de control interactivo para ejecutar Try it out o GQL desde el cliente; tampoco se ejecutaron escrituras autenticadas de las operaciones comerciales nuevas en motores remotos. GitHub se verificó mediante el conector el 11-12-2026 y sigue `public`; la conexión tiene permiso `push`, pero no `admin` ni `maintain`. El historial conserva `Base_Final.sql`; cambiar visibilidad, tratar el historial, publicar y fusionar requieren autorizaciones separadas. Evidencias: `docs/evidencias/validacion-u3/swagger-ui-xicode-site-20261211.png` y `docs/evidencias/validacion-u3/estado-repositorio-github-20261211.json`.
- Las descripciones anteriores de dominio, wrappers Compose y PDF registran estados intermedios y no prevalecen sobre este apartado más reciente.

Comprobaciones finales de esta fase:

- `npm.cmd --prefix api run openapi:export`
- `npm.cmd --prefix api test` — 162 aprobadas, 0 fallidas, 11 suites.
- `npm.cmd run report:docx`
- Chrome headless `--print-to-pdf` desde `docs/reporte/Reporte_Unidad3_Equipo.html`; renderizado y revisión de 14 páginas.
- `python docs/operacion/check_relative_links.py`
- `git diff --check`
- En VPS: `docker compose -f docker-compose.yml config --quiet`; `docker compose -f deploy/docker-compose.yml config --quiet`; health/readiness, Swagger/CSS, OpenAPI, GraphQL y rechazo 401 de la ruta protegida.
- Resultado final local: rama `Manual_VPS_API_Hibrida`; 345 enlaces relativos comprobados, cero rotos; `git diff --check` sin errores (solo avisos de normalización LF/CRLF); PDF raíz SHA-256 `B3412B685AE34EA840A1E5896E78EA1949B672492F16A68ED7B42322C09637C2`. Cambios conservados sin commit/push/merge.

## Cierre de pruebas funcionales solicitadas (2026-12-11)

- Se retomó desde este estado, se confirmó la rama `Manual_VPS_API_Hibrida` y se ejecutó nuevamente `npm.cmd --prefix api test`: **162/162 aprobadas, 0 fallidas, 11 suites**. El resultado real quedó en `tests/.artifacts/unit-results.json` (inicio UTC `2026-12-11T06:40:55.961Z`, duración 2,894 ms). Las suites incluyen contrato/validación y denegación anónima de recursos comerciales, junto con pruebas RBAC; no simulan persistencia PostgreSQL/MongoDB para los cambios comerciales nuevos.
- No se modificó código funcional en esta continuación, por lo que no fue necesario repetir regresiones Python ni despliegue.
- Persistencia autenticada pendiente: no hay credenciales vigentes de prueba disponibles en el entorno. Las cuatro cuentas superadmin temporales anteriores están desactivadas; no se reutilizaron ni se intentó recuperar sus claves. Las pruebas locales existentes no se presentan como escrituras autenticadas en las bases remotas.
- No hay control interactivo de navegador en las herramientas habilitadas. Por tanto, no se ejecutó Try it out ni se crearon capturas de operaciones Swagger. Se conserva la captura auténtica de la UI como evidencia de carga, no de ejecución. Las demostraciones de mutación GraphQL, persistencia y lectura cruzada siguen pendientes; la consulta pública `mensaje` y los endpoints básicos tienen evidencia previa del VPS, no una nueva demostración de cliente en este turno.
- El verificador web no abrió los endpoints en esta sesión; `Invoke-WebRequest` falló a nivel del cliente .NET y `curl.exe` de Windows reportó un error Schannel local antes de obtener códigos HTTP. Esto no demuestra una falla del servidor. Para el estado positivo se conserva la evidencia remota del 11 de diciembre en `docs/evidencias/validacion-u3/xicode-site-api240537-20261211.json` y la captura auténtica `docs/evidencias/validacion-u3/swagger-ui-xicode-site-20261211.png`; no se actualizaron ni se sobrestimaron esos resultados.
- No hubo cambios en Nginx, Docker, PostgreSQL, MongoDB, U2, OpenAPI, matrices o reportes. No se crearon archivos de evidencia de ejecución inexistente. No se realizaron commits, push, cambios de visibilidad, reescritura de historial ni merge.
- Estado de los criterios relacionados: C2 sigue implementado con HTTPS/UI comprobados, pero **pendiente** de Try it out; C4 sigue **pendiente de verificación dinámica** por rol/privilegio; C5 mantiene flujos híbridos previamente verificados, pero la persistencia de las rutas comerciales nuevas queda **pendiente**; C9 sigue **bloqueado** mientras el repositorio sea público y el dump siga en el historial.
- Intervención mínima para cerrar lo restante: el equipo debe habilitar una sesión de prueba con identidades autorizadas y vigentes para admin/superadmin, seller y buyer (más una identidad de segundo propietario para el control de propiedad), sin transmitir contraseñas por documentación o Git; un integrante debe ejecutar y capturar Try it out/GraphQL desde un navegador interactivo autorizado. El propietario/admin de GitHub debe cambiar la visibilidad a privada; el tratamiento del historial, publicación y merge requieren autorizaciones independientes. La guía exacta sigue en `docs/GUIA_DEMOSTRACION_DOCENTE.md`.

Comprobación de esta continuación:

- `npm.cmd --prefix api test` — 162/162, 11 suites.
- Revisión de `docs/ESTADO_IMPLEMENTACION.md`, matrices de roles/cobertura y evidencia de despliegue; no se repitieron operaciones de escritura ni cargas masivas.
- `git diff --check` — sin errores de whitespace; Git únicamente advirtió normalización LF/CRLF.
