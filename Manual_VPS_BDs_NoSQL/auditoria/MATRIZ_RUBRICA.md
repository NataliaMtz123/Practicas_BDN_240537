# Matriz provisional de cumplimiento

> **Matriz histórica previa al último despliegue.** Para conteos, mutaciones, roles y puntuación actuales, consulta [MATRIZ_CUMPLIMIENTO_56_INDICADORES.md](MATRIZ_CUMPLIMIENTO_56_INDICADORES.md) y [AUDITORIA_FINAL.md](AUDITORIA_FINAL.md). Los conteos antiguos que siguen abajo no describen el estado actual.

Fuente local: Reporte_Unidad2_Equipo.pdf, pp. 36 a 46. Sus encabezados se reproducen para trazabilidad. No se encontro un documento oficial de rubrica independiente. Los estados corresponden al despliegue actual y no se asignan ponderaciones.

| Indicador | Encabezado en el reporte existente | Estado | Evidencia o accion |
|---|---|---|---|
| 1 | VPS funcional y accesible desde Internet | CUMPLE | docker compose ls, docker inspect, nginx -t; consulte la [auditoría inicial](AUDITORIA_INICIAL.md). |
| 2 | Sistema operativo, IP/dominio y recursos | CUMPLE | docker compose ls, docker inspect, nginx -t; consulte la [auditoría inicial](AUDITORIA_INICIAL.md). |
| 3 | Cuentas personales de los integrantes | PENDIENTE DE VERIFICACIÓN | Pendiente revisar cuentas personales y alcance con cada integrante. |
| 4 | Permisos y administración del sistema | PENDIENTE DE VERIFICACIÓN | Pendiente revisar cuentas personales y alcance con cada integrante. |
| 5 | Docker Engine y Compose funcionales | CUMPLE | docker compose ls, docker inspect, nginx -t; consulte la [auditoría inicial](AUDITORIA_INICIAL.md). |
| 6 | Un solo proyecto Compose con servicios separados | CUMPLE | docker compose ls, docker inspect, nginx -t; consulte la [auditoría inicial](AUDITORIA_INICIAL.md). |
| 7 | PostgreSQL de Unidad 1 conservado | CUMPLE PARCIALMENTE | Producción conserva las cuatro tablas y 33 filas originales del conjunto de demostración. El conjunto histórico SQL anterior no estaba disponible. |
| 8 | pgAdmin Web conservado | CUMPLE | psql de solo lectura y metadatos pgAdmin; falta el conjunto SQL original y la prueba interactiva. |
| 9 | MongoDB estable inicializado | CUMPLE | mongosh desde Windows mediante SSH; ping y conteos 20/11/13. |
| 10 | Mongo Express inicializado | CUMPLE PARCIALMENTE | HTTP 401 con desafio de Nginx; falta captura autenticada de Mongo Express. |
| 11 | GraphQL desplegado y documentado | CUMPLE | Introspeccion, consultas HTTPS y ExampleQuery; las mutaciones siguen pendientes. |
| 12 | Redes, volúmenes, entorno y salud | CUMPLE PARCIALMENTE | docker compose ls, docker inspect, nginx -t; consulte la [auditoría inicial](AUDITORIA_INICIAL.md). |
| 13 | Puerto MongoDB válido y documentado | CUMPLE | docker compose ls, docker inspect, nginx -t; consulte la [auditoría inicial](AUDITORIA_INICIAL.md). |
| 14 | Mongo Express web protegido | CUMPLE | HTTP 401 con desafio de Nginx; falta captura autenticada de Mongo Express. |
| 15 | GraphQL accesible desde cliente remoto | CUMPLE | Introspeccion, consultas HTTPS y ExampleQuery; las mutaciones siguen pendientes. |
| 16 | Autenticación MongoDB y acceso autorizado | CUMPLE | mongosh desde Windows mediante SSH; ping y conteos 20/11/13. |
| 17 | mongosh remoto con cuenta administradora | PENDIENTE DE VERIFICACIÓN | Pendiente repetir la prueba externa con cuenta administradora autorizada. |
| 18 | mongosh remoto con privilegios limitados | CUMPLE | mongosh desde Windows mediante SSH; ping y conteos 20/11/13. |
| 19 | Firewall y exposición restringida | CUMPLE | docker compose ls, docker inspect, nginx -t; consulte la [auditoría inicial](AUDITORIA_INICIAL.md). |
| 20 | Siete roles e-commerce | NO CUMPLE | Matriz y roles observados en el plan; pendientes asignacion y pruebas de las reglas funcionales. |
| 21 | Estrategia de roles MongoDB | CUMPLE PARCIALMENTE | Matriz y roles observados en el plan; pendientes asignacion y pruebas de las reglas funcionales. |
| 22 | Matriz de privilegios | CUMPLE PARCIALMENTE | Matriz y roles observados en el plan; pendientes asignacion y pruebas de las reglas funcionales. |
| 23 | Cuenta para cada rol | NO CUMPLE | Matriz y roles observados en el plan; pendientes asignacion y pruebas de las reglas funcionales. |
| 24 | Asignación correcta de roles | NO CUMPLE | Matriz y roles observados en el plan; pendientes asignacion y pruebas de las reglas funcionales. |
| 25 | Operaciones de superadmin y admin | PENDIENTE DE VERIFICACIÓN | Matriz y roles observados en el plan; pendientes asignacion y pruebas de las reglas funcionales. |
| 26 | Restricciones de seller | PENDIENTE DE VERIFICACIÓN | Matriz y roles observados en el plan; pendientes asignacion y pruebas de las reglas funcionales. |
| 27 | Restricciones de buyer | CUMPLE PARCIALMENTE | Matriz y roles observados en el plan; pendientes asignacion y pruebas de las reglas funcionales. |
| 28 | Restricciones de support y common | PENDIENTE DE VERIFICACIÓN | Matriz y roles observados en el plan; pendientes asignacion y pruebas de las reglas funcionales. |
| 29 | Restricciones de not_registered | CUMPLE PARCIALMENTE | Matriz y roles observados en el plan; pendientes asignacion y pruebas de las reglas funcionales. |
| 30 | Base de datos e-commerce MongoDB | CUMPLE | mongosh desde Windows mediante SSH; ping y conteos 20/11/13. |
| 31 | Colección col_users_adress | CUMPLE | Colección nativa activa con 10 domicilios. |
| 32 | Colección col_products_reviews | CUMPLE | Colección nativa activa con 3 reseñas. |
| 33 | Colección col_shipment_tracking | CUMPLE | Colección nativa activa con 7 seguimientos. |
| 34 | Colección col_logs con campos completos | CUMPLE PARCIALMENTE | 52 eventos reales registrados; la IP de origen queda fuera de la instrumentación actual. |
| 35 | JSON Schema de col_users_adress | CUMPLE | Validador nativo verificado en producción. |
| 36 | JSON Schema de col_products_reviews | CUMPLE | Validador nativo verificado en producción. |
| 37 | JSON Schema de col_shipment_tracking | CUMPLE | Validador nativo verificado en producción. |
| 38 | Diez documentos por colección funcional | CUMPLE PARCIALMENTE | El conjunto activo autorizado tiene 10 domicilios, 3 reseñas y 7 seguimientos. |
| 39 | Consistencia de identificadores SQL-NoSQL | CUMPLE PARCIALMENTE | 20 documentos verificados, 37 referencias válidas y cero huérfanas para las referencias declaradas. Con cuatro tablas no se acredita una compra ni un envío relacional independiente. |
| 40 | Índices justificados | CUMPLE | getIndexes, explain con hint y conteos de las cinco vistas. |
| 41 | Cinco vistas MongoDB | CUMPLE | getIndexes, explain con hint y conteos de las cinco vistas. |
| 42 | Consultas optimizadas y consistentes | CUMPLE | getIndexes, explain con hint y conteos de las cinco vistas. |
| 43 | CREATE remoto y persistencia | PENDIENTE DE VERIFICACIÓN | Pendiente prueba de escritura autorizada; no existe col_logs. |
| 44 | READ remoto con filtros/proyección | CUMPLE | mongosh desde Windows mediante SSH; ping y conteos 20/11/13. |
| 45 | UPDATE con antes y después | PENDIENTE DE VERIFICACIÓN | Pendiente prueba de escritura autorizada; no existe col_logs. |
| 46 | DELETE autorizado y verificación | PENDIENTE DE VERIFICACIÓN | Pendiente prueba de escritura autorizada; no existe col_logs. |
| 47 | col_logs con trazabilidad real | CUMPLE PARCIALMENTE | ETL y GraphQL emiten eventos reales. Cuatro denegaciones comprobadas mediante la vista. Las operaciones directas del motor quedan fuera de esa cobertura. |
| 48 | GraphQL con consulta y mutaciones | CUMPLE PARCIALMENTE | Introspeccion, consultas HTTPS y ExampleQuery; las mutaciones siguen pendientes. |
| 49 | Persistencia tras reinicio/recreación | CUMPLE PARCIALMENTE | Volumenes y restart policy verificados; pendiente recreacion autorizada. |
| 50 | Portada formal del equipo | PENDIENTE DE VERIFICACIÓN | Existe un reporte anterior. El informe academico definitivo queda fuera de esta etapa. |
| 51 | Índice congruente | PENDIENTE DE VERIFICACIÓN | Existe un reporte anterior. El informe academico definitivo queda fuera de esta etapa. |
| 52 | Descripción, arquitectura y tecnologías | PENDIENTE DE VERIFICACIÓN | Existe un reporte anterior. El informe academico definitivo queda fuera de esta etapa. |
| 53 | Procedimientos, diagramas y capturas | PENDIENTE DE VERIFICACIÓN | Existe un reporte anterior. El informe academico definitivo queda fuera de esta etapa. |
| 54 | Conclusiones del equipo | PENDIENTE DE VERIFICACIÓN | Existe un reporte anterior. El informe academico definitivo queda fuera de esta etapa. |
| 55 | Rama y archivos entregables | CUMPLE | Rama comprobada; merge excluido y no se considera verificado un escaneo integral del historial. |
| 56 | Merge y ausencia de secretos | PENDIENTE DE VERIFICACIÓN | Rama comprobada; merge excluido y no se considera verificado un escaneo integral del historial. |
