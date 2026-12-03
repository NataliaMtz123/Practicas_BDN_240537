# Incidente: redirección de Mongo Express

Fecha: 2026-12-03 (UTC). Entorno: VPS `xicode.site`, proyecto Compose `natalia-nosql`.

## Diagnóstico

La configuración activa de Nginx conserva `location = /express` con redirección a `/express/` y `location /express/` con `proxy_pass http://127.0.0.1:8081;`. No hay `rewrite`, `try_files` ni `proxy_redirect` en esta ruta. La ruta base activa de Mongo Express es `/express/`. Nginx exige Basic Auth antes de enviar la solicitud al upstream; sin credenciales, la ruta responde 401.

La configuración Nginx, Compose y la ruta base se compararon con el respaldo anterior al reinicio y no diferían. El 302 hacia `/` lo emitía Mongo Express tras recibir un error de autorización MongoDB al ejecutar `dbStats` para presentar `db_test`. Se conservó el usuario limitado y se añadió `listCollections`/`dbStats` al rol de catálogo `rol_lectura_system_views`, sin permiso de lectura de documentos de negocio.

Después de esa corrección, la ruta autenticada `https://xicode.site/express/db/db_test/` respondió 200, permaneció bajo `/express/` y el HTML contenía exactamente los diez nombres de colecciones y vistas requeridos. Los CSS y JavaScript declarados en el HTML usan rutas `/express/public/...`.

## Hallazgo residual

En la versión instalada, al abrir una vista MongoDB, Mongo Express intenta obtener `collStats`; MongoDB responde que el namespace es una vista, no una colección, y la interfaz vuelve a emitir 302 a `/`. Los enlaces directos a colecciones físicas también son rechazados por el usuario limitado debido a que no tiene permiso de lectura sobre esos datos. No se amplió dicho permiso. La vista de catálogo sí muestra los diez elementos. La prueba autenticada de la página de base de datos fue HTTP 200; por tanto, queda corregido el salto inicial al home. Abrir documentos de colecciones/vistas desde esta identidad limitada sigue siendo una limitación de versión/permisos.

## Verificación HTTP

- Sin Basic Auth: 401, `WWW-Authenticate`; autenticación ocurre antes del proxy.
- Con una cuenta temporal de prueba: `GET /express/db/db_test/` respondió 200; URL final dentro de `/express/`.
- Los diez nombres esperados aparecieron en la página autenticada.
- `https://xicode.site/`: 200.
- `https://xicode.site/pgadmin/browser/`: 302 (redirección interna normal del acceso a pgAdmin).
- Las consultas GraphQL deben validarse mediante POST; un GET al endpoint GraphQL devuelve 400 y no constituye una prueba de consulta.
- La cuenta temporal Basic Auth se eliminó al terminar; el archivo htpasswd quedó idéntico al respaldo previo a la prueba. No se modificaron contraseñas existentes.

## Cambios y reversión

No se modificaron Nginx, Docker Compose, PostgreSQL, GraphQL ni datos. Se actualizó el rol de MongoDB para permitir listar el catálogo y calcular estadísticas de base de datos, sin `find` en colecciones protegidas. El archivo local reproducible es `mongodb/01_users_roles.js`; el respaldo protegido de la configuración anterior se encuentra en el VPS en `/home/ubuntu/mongoexpress-fix-20261203T121500Z/`. La reversión de permisos consiste en restaurar las definiciones anteriores de esos roles desde el respaldo de roles correspondiente; no requiere reiniciar servicios.

## Dictamen del incidente

El enlace directo a la base ya abre Mongo Express autenticado sin redirigir al home. La interfaz muestra el catálogo exacto. La navegación a contenidos de vistas y colecciones que la cuenta no está autorizada a leer no queda acreditada y no se habilitó mediante permisos adicionales. Para eliminar la limitación de navegación de vistas habría que actualizar Mongo Express a una versión compatible con metadatos de vistas, previa prueba aislada; no forma parte de esta corrección acotada.

## Diagnóstico de compatibilidad y prueba aislada posterior

Inspección del contenedor productivo (3 de diciembre de 2026):

- MongoDB: imagen `mongo:7.0`, versión del servidor 7.0.48, `modules: []` (edición Community).
- Mongo Express: `mongo-express:1.0.2`, Node.js 18.20.3 y driver `mongodb` 4.13.0. ID de imagen local: `sha256:1b23d7976f0210dbec74045c209e52fbb26d29b2e873d6c6fa3d3f0ae32c2a64`.
- La versión estable de la imagen no se cambió.

La ruta oficial de Mongo Express v1.0.2 consulta `req.collection.stats()` y `req.collection.indexes()` para toda ruta de colección. La operación de estadísticas falla sobre una vista estándar MongoDB; el `catch` de la ruta convierte ese error en redirección al referente, que en la navegación directa observada termina en `/`. MongoDB documenta que las vistas estándar son de solo lectura y que no se pueden obtener índices generales directamente sobre ellas. En el código actual del repositorio oficial, la obtención de `$collStats` e índices se condiciona a modo administrativo, pero el release visible más reciente es `1.1.0-rc-4`; no es estable y la etiqueta `mongo-express:1.1.0-rc-4` no existe en Docker Hub. No se desplegó un candidato ni se usó `latest`.

Se creó una red temporal sin volúmenes, un MongoDB temporal 7.0 con dos documentos de demostración y una vista, y un Mongo Express aislado 1.0.2. Antes del parche: la colección nativa respondió 200 y la vista respondió 302 a `/`. En esa instancia desechable únicamente, se cambió la ruta para tratar estadísticas e índices como metadatos opcionales: ante error, se renderiza con `stats.indexSizes` vacío y sin lista de índices. Después del parche, colección y vista respondieron 200; el HTML de la vista incluyó los dos documentos. Los contenedores, red y archivos temporales se eliminaron. No se conectó esa instancia a `db_test` y no se modificó producción.

La prueba confirma que una corrección pequeña del manejo de metadatos evita el redirect y permite consultar resultados de vistas. Las vistas estándar no poseen índices propios que Mongo Express pueda mostrar; se podrán consultar resultados, pero no listar índices directamente sobre ellas. La prueba no acredita todavía las rutas autenticadas de producción con todos los datos.

## Separación necesaria para evaluación

La autenticación Basic Auth de Nginx autoriza el acceso HTTP, mientras que `ME_CONFIG_MONGODB_URL` conecta Mongo Express a MongoDB con un único usuario fijo. Los usuarios HTTP no se convierten en identidades MongoDB distintas. Para conservar `evaluador_lectura`, propongo una cuenta MongoDB adicional exclusiva de Mongo Express, por ejemplo `mongoexpress_evaluator_ro`, con rol propio y solo:

- `find` en las cuatro colecciones funcionales, las cinco vistas y, si se requiere mostrar su definición, `system.views`.
- `listCollections` y `dbStats` en `db_test` para el catálogo.
- `listIndexes` y `collStats` únicamente en las cuatro colecciones nativas, si la interfaz realmente los necesita.
- Sin `insert`, `update`, `remove`, creación/eliminación de colecciones, administración de usuarios ni privilegios globales.

MongoDB permite otorgar `find` en una vista sin otorgarlo en sus colecciones fuente. Así los permisos para leer domicilios/logs pueden acotarse a la identidad de evaluación autorizada sin ampliar `evaluador_lectura` ni los roles de aplicación. Las dos cuentas Basic Auth existentes de Nginx seguirían siendo la barrera HTTP; ambas comparten la identidad fija de solo lectura de Mongo Express. El `.env` privado guardaría la URI de esa cuenta. Esta separación requiere crear el usuario/rol dedicado, cambiar únicamente la variable de Mongo Express, construir una imagen derivada fijada a la estable 1.0.2 con el parche mínimo, probar rutas autenticadas y recrear solo Mongo Express. El procedimiento de respaldo y reversión se detalla en `auditoria/PROPUESTA_MONGO_EXPRESS_LECTURA_EVALUACION.md`.

**Estado:** mejora reproducida en aislamiento; pendiente de autorización expresa para crear la identidad dedicada y desplegar la imagen derivada en producción. No se modificó la cuenta `evaluador_lectura`, Compose, `.env`, Nginx, datos ni el contenedor productivo durante esta fase.
## Intento de despliegue y reversión

Se verificaron las sumas del respaldo y el archivo comprimido de la imagen anterior. La imagen derivada se construyó y solo se recreó Mongo Express. Con autenticación HTTPS, el catálogo mostró los diez objetos esperados y `col_logs` respondió HTTP 200 con diez filas. El comprobador esperaba un título HTML sin el sufijo de Mongo Express, activó la reversión y dejó pendientes las otras ocho rutas y los recursos estáticos.

Quedaron activos la imagen anterior y el Compose y .env del respaldo. La reversión sobrescribió la URI privada de evaluación y la cuenta dedicada conserva su contraseña. El siguiente despliegue requiere recuperar la URI. Las cuentas HTTP originales coinciden con el respaldo y el acceso anónimo recibe 401.

La búsqueda posterior en los respaldos privados del despliegue, los inventarios de contenedores y nueve archivos comprimidos no encontró la URI. La imagen derivada sigue disponible localmente. El servicio conserva la imagen anterior y la prueba web sigue pendiente.

## Cierre en producción

Se restableció únicamente la contraseña de `mongoexpress_evaluator_ro`, se guardó la URI en el entorno privado y se respaldó la configuración con permisos 0600 bajo un directorio 0700. Se reutilizó la imagen derivada y se recreó solo Mongo Express. La comprobación HTTPS validó el contenido de las nueve rutas sin exigir un título literal. Se mostraron diez filas por ruta, tres en `vw_shipments_in_transit` y cero en `vw_seller_reviews`. Los ocho recursos CSS/JS devolvieron HTTP 200 bajo `/express/`. El acceso anónimo y con credenciales inválidas devolvió 401. La cuenta HTTP temporal se retiró y el archivo de credenciales quedó idéntico al respaldo. La imagen parcheada quedó activa con cero reinicios.

Se añadió exclusivamente `find` sobre `db_test.system.views` al rol de la cuenta dedicada. Mongo Express devolvió HTTP 200 por loopback y mostró cinco filas con los nombres, las colecciones de origen y las definiciones de las vistas. La ruta pública devolvió 401 sin credenciales. Queda pendiente comprobar esa ruta con una cuenta HTTPS autorizada. Se verificaron los permisos efectivos de solo lectura y se conservó la asignación de `evaluador_lectura`. El cambio se reproduce con `mongodb/01_users_roles.js`.
