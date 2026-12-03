# Auditoría técnica final de producción

**Corte:** 3 de diciembre de 2026, UTC. **Entorno:** VPS Ubuntu 24.04.5, proyecto Compose `natalia-nosql`. La lista oficial independiente no se encontró; la evaluación de 56 indicadores es provisional.

## Resultado ejecutivo

Se respaldó la configuración previa, se extendieron de forma idempotente los datos documentales, se restringieron roles MongoDB, se desplegaron nueve mutaciones GraphQL y se amplió la auditoría. GraphQL se recreó primero de forma aislada; después, con autorización específica, se reiniciaron los cinco servicios del proyecto para verificar persistencia. PostgreSQL conserva cuatro tablas y 33 filas; MongoDB conserva el catálogo exacto y 10/10/10 documentos. No se reinició el VPS ni se afectaron otros proyectos.

## Estado de datos y ETL

| Recurso | Resultado verificado |
|---|---:|
| PostgreSQL `tb_users` | 10 |
| PostgreSQL `tb_products` | 10 |
| PostgreSQL `tb_buyer_orders` | 10 |
| PostgreSQL `tb_logs` | 3 |
| Total PostgreSQL | 4 tablas, 33 filas |
| MongoDB `col_users_adress` | 10 |
| MongoDB `col_products_reviews` | 10 |
| MongoDB `col_shipment_tracking` | 10 |
| MongoDB `col_logs` | 427 al corte final |

El catálogo MongoDB se limita a las cuatro colecciones anteriores, cinco vistas (`vw_logs_denied`, `vw_public_reviews`, `vw_seller_reviews`, `vw_shipments_in_transit`, `vw_user_addresses`) y `system.views`. Los conteos de las vistas fueron 75, 10, 0, 3 y 10. `vw_seller_reviews` no tiene filas porque no existe una relación SQL verificable entre vendedor y reseña.

La primera ejecución ETL creó siete reseñas y tres seguimientos; la segunda dejó sin cambio los 30 documentos funcionales. Las reseñas tienen `verified_purchase:false`. Los nuevos seguimientos cubren órdenes 4 y 8, además de un paquete simulado único de la orden 2 (Sent); no se creó seguimiento de la orden 10 cancelada. No se modificó PostgreSQL.

La auditoría de consistencia comprobó 60 referencias, 60 válidas, cero huérfanas, cero tipos incompatibles y cero no verificables. Incluye IDs SQL, coincidencia de SKU y correspondencia vendedor/orden/estado. Los atributos narrativos son contenido complementario académico de MongoDB. [Consistencia SQL–NoSQL](CONSISTENCIA_SQL_NOSQL.md) · [Prueba de persistencia](PRUEBA_PERSISTENCIA_20261203.md)

## Roles, Schemas, índices y seguridad

Los siete roles de aplicación están implementados: `superadmin`, `admin`, `seller`, `buyer`, `support`, `common` y `not_registered`. Se comprobaron accesos permitidos y denegados, propiedad individual y la separación entre grants Bearer y roles nativos MongoDB. Para conservar Mongo Express tras restringir privilegios se añadió `listCollections` al rol de catálogo de `evaluador_lectura`; este puede enumerar, pero no leer domicilios ni logs. Las cuentas de aplicación no pueden actualizar ni borrar `col_logs`; la cuenta de GraphQL que registra eventos es insert-only. Los tokens temporales no se incorporaron a documentación versionable. `graphql_reference_240537` solo lee las columnas SQL de referencia necesarias.

**Actualización Mongo Express (03-12-2026):** el contenedor productivo sigue en 1.0.2. Se aisló y reprodujo el fallo: una colección nativa responde 200, una vista redirige por la llamada incondicional a `stats()`/`indexes()`. En un contenedor de prueba, manejar ese metadata como opcional permitió renderizar la vista y sus documentos; la prueba se eliminó al concluir. No se modificó producción. La cuenta MongoDB de solo lectura necesaria para mostrar las colecciones protegidas por los roles de aplicación está propuesta, no creada; el Basic Auth de Nginx comparte una sola identidad MongoDB de backend. Ver [incidente](INCIDENTE_MONGO_EXPRESS_20261203.md) y [propuesta de despliegue](PROPUESTA_MONGO_EXPRESS_LECTURA_EVALUACION.md).

Los tres validadores funcionales continúan en `strict/error`; los documentos existentes pasan validación y documentos incompletos de prueba fueron rechazados con error 121. Se conservaron los índices existentes y `explain("executionStats")` seleccionó índices para las tres consultas evaluadas (una clave y un documento examinados para un resultado). Se consultaron las cinco vistas. MongoDB y PostgreSQL están enlazados a loopback; no se expusieron puertos nuevos ni se alteró el firewall compartido.

## GraphQL y trazabilidad

El endpoint principal conserva Apollo Sandbox, `ExampleQuery` y cuatro campos principales de Query. La introspección confirma Mutation con nueve operaciones CRUD para direcciones, reseñas y seguimientos. El endpoint `?version=1` conserva `sendingTracking`. Se comprobaron las cinco páginas con límite 2, autenticación, ownership, referencias inválidas, roles, CREATE/READ/UPDATE/DELETE reales sobre documentos temporales y su limpieza. Después de las pruebas, los conteos funcionales siguieron en 10/10/10.

En el corte final `col_logs` contiene 427 eventos, de los cuales 355 son GraphQL. Cinco eventos GraphQL llevan IP determinada por el proxy confiable y 350 tienen IP nula por no poder atribuirla de forma verificable. Las vistas de denegación siguen activas. Los eventos previos no fueron reescritos. Las solicitudes negativas y las operaciones instrumentadas generan eventos reales.

MongoDB Community 7.0.48 se ejecuta standalone sin auditoría nativa integral. Las operaciones que eluden GraphQL/ETL/scripts instrumentados —incluidos accesos directos de mongosh o Mongo Express— no quedan automáticamente trazados en `col_logs`. No se habilitó replica set ni se cambió la edición.

## Servicios y respaldos

Después del reinicio controlado de los cinco servicios, GraphQL y las rutas públicas respondieron correctamente: principal (consulta real, HTTP 200), compatibilidad `sendingTracking` (HTTP 200), pgAdmin (302 a autenticación) y Mongo Express (401 anónimo). La cuenta de Mongo Express lista los 10 objetos y no puede leer domicilios. Los cinco servicios están activos; los tres volúmenes originales se conservaron.

El respaldo final posterior al reinicio está en `/home/ubuntu/final-240537-20261203T115400Z/`, propietario root y permisos restringidos. Incluye dump PostgreSQL y roles globales, archivo MongoDB y snapshot de roles, Compose, entorno, fuentes y script de roles; las sumas SHA-256 coincidieron, el archivo gzip pasó `gzip -t` y `pg_restore --list` leyó el dump. La copia incorpora los 427 eventos al momento del dump. Se conservaron los respaldos anteriores.

## Dictamen y trabajo que queda

**PENDIENTE DE PRUEBAS EXTERNAS**: el reinicio controlado y la persistencia técnica se comprobaron; falta la sesión de `mongosh` desde Windows y las capturas personales. La puntuación de referencia provisional es 84/100 (8.4/10), no es calificación oficial y depende de la rúbrica ausente.

Ocho criterios críticos: 1–6 y 8 comprobados, incluido el criterio 2 con comparación tras reinicio; el criterio 7 está parcialmente probado (Mongo Express protegido y backend funcional), pero sigue pendiente la conexión externa de `mongosh` desde Windows. MongoDB Community standalone no audita integralmente operaciones directas de mongosh/Mongo Express.

Pendiente del usuario: ejecutar el túnel SSH/mongosh desde Windows y guardar capturas sin secretos. La prueba de persistencia está en [PRUEBA_PERSISTENCIA_20261203.md](PRUEBA_PERSISTENCIA_20261203.md). El PDF final, operaciones Git de publicación y cambios en otros proyectos no se realizaron.

Véanse [la matriz provisional](MATRIZ_CUMPLIMIENTO_56_INDICADORES.md), [la guía de evidencias](../evidencias/GUIA_EVIDENCIAS_FINALES.md), [el catálogo GraphQL](../graphql/consultas.md) y [el plan de recuperación](../docs/PLAN_RECUPERACION.md).
## Verificación posterior al intento de despliegue

Se verificaron cuatro tablas PostgreSQL y 33 filas, cuatro colecciones de aplicación con validadores e índices, cinco vistas, `system.views`, 430 eventos de auditoría y 60 de 60 referencias válidas. Se mantuvieron los cinco contenedores y los tres volúmenes originales. HTTPS respondió con 200 en portada, redirección de pgAdmin a inicio de sesión y 401 anónimo en Mongo Express. Los POST reales devolvieron 10 resultados para `allReviews` y 10 para `sendingTracking` en su versión de compatibilidad.

El intento de despliegue de Mongo Express se revirtió. La imagen derivada mostró los diez objetos del catálogo y diez filas de `col_logs`, pero la comprobación del título HTML detuvo las demás pruebas. El alcance parcial conserva la puntuación provisional de 84/100.

El despliegue posterior dejó activa la imagen `natalia-nosql-mongo-express:evaluation-20261203` tras el restablecimiento autorizado de la cuenta técnica. La validación autenticada comprobó los diez objetos del catálogo, HTTP 200 en nueve rutas y ocho recursos CSS/JS. Mongo Express quedó activo con cero reinicios. Se conservaron los cuatro contenedores restantes y los tres volúmenes originales. PostgreSQL conserva 33 filas en cuatro tablas. MongoDB conserva los 30 documentos funcionales y el conteo de auditoría observado al cierre fue de 436 eventos. La comprobación de referencias anterior registró 60 de 60 válidas. Los dos POST de GraphQL respondieron con datos y la introspección confirmó cuatro consultas y nueve mutaciones en el endpoint principal.

Con el permiso final `find` sobre `db_test.system.views`, Mongo Express devolvió HTTP 200 por loopback y renderizó las cinco definiciones. El rol efectivo mantiene alcance exclusivo de lectura y `evaluador_lectura` conserva sus restricciones. La ruta HTTPS devolvió 401 sin credenciales. Falta la captura de esa ruta con una sesión HTTPS autorizada. [Informe del incidente](INCIDENTE_MONGO_EXPRESS_20261203.md)
