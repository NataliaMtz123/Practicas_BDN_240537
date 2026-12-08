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

- **Última etapa completada:** Correcciones de seguridad y funcionalidad (`.gitignore`, contraseña configurable en `008_seed_demo.sql` y `run_migrations.js`, GraphQL fail-closed sin PostgreSQL + registro de fallos en `col_logs`, separación `order_id` vs `seller_order_id`, deduplicación y clasificación de auditoría HTTP, `202 Accepted` en escritura híbrida pendiente, contraseña aleatoria por lote en `simulation.service.js`, validación `:id` en `users.routes.js`, sincronización `docs/openapi.json`), verificación sintáctica de 85 archivos JS (`node --check` 0 errores) y suite unitaria **144/144 aprobadas**.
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
- `assets/`, `evidencias/`, `docs/archify/`, `docs/arquitectura/`, `docs/diagramas/`, `docs/diccionarios/`, `docs/matrices/`, `docs/modelo-relacional/`, `docs/reporte/`, `docs/schemas/`, `scripts/{despliegue,instalacion,respaldos,verificacion}/`: carpetas creadas pero vacías al retomar.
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
6. **Respuesta `202 Accepted` en escritura híbrida pendiente (`api/src/routes/orders.routes.js`, `carts.routes.js`, `openapi.js`, `docs/openapi.json`):** `POST /orders` y `POST /carts/{userId}/checkout` responden `202` cuando SQL confirma y NoSQL queda pendiente.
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
  - Se generaron matrices en `docs/matrices/` (cumplimiento A-J, criterios, SQL/NoSQL, roles, referencias, casos, evidencias).
  - Se generaron diccionarios/schemas: `docs/diccionarios/Diccionario_SQL.md`, `Diccionario_NoSQL.md`, `docs/schemas/Schemas_NoSQL.md`.
  - Se gener? documentación de arquitectura/operación/simulación/pruebas en `docs/`.
  - Se generaron recursos visuales SVG originales en `assets/banners`, `assets/branding`, `assets/diagramas`.
  - Archify arquitectura: `validate` + `finalize` PASS (gates validate/deliver/check/browser-check). Exportación copiada a `docs/archify/arquitectura-u3.html` y recibos `.finalize.json/.finalize-summary.json/.browser-check.json`.
  - Se cre? candidato ERD Archify `docs/archify/modelo-relacional-u3.json`; la exportación ERD final qued? pendiente por ajustes de layout/validación ERD (dominio/anchos/texto) del validador Archify.
  - Se cre? `evidencias/INDICE_EVIDENCIAS.md`, `evidencias/GUIA_CAPTURAS_PENDIENTES.md` y README por carpeta 01-13.
  - Se generaron scripts de instalación/despliegue/respaldo/verificación en `scripts/`.
  - Se gener? `Reporte_Unidad3_Equipo.pdf` (7 capítulos) con estado honesto de pendientes.
- Validaciones observadas:
  - Pruebas locales reportadas por usuario: 144/144 aprobadas, 0 fallidas, 3561 ms (`tests/.artifacts/unit-results.json`).
  - OpenAPI: 71 rutas, 52 schemas (`docs/openapi.json`).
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
- Pendiente cr?tico: propagar portada/?ndice/conclusiones/redacci?n colectiva al reporte PDF y crear fuente editable en `docs/reporte/`.
- Pendiente cr?tico: exportar ERD Archify (`docs/archify/modelo-relacional-u3.json`) y completar exportaciones/recibos faltantes.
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
