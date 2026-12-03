# Propuesta de producción: navegación Mongo Express de solo lectura

Estado: requiere autorización antes de desplegar. La prueba funcional se ejecutó únicamente en contenedores aislados y desechables.

## Hallazgos

El Mongo Express productivo es `mongo-express:1.0.2` y MongoDB Community es 7.0.48. La versión estable de Mongo Express invoca estadísticas e índices al abrir todo namespace. Una vista estándar no admite la estadística de colección solicitada; el error termina en una redirección al home. La modificación aislada de la ruta manejó estadísticas e índices como opcionales y permitió representar documentos de la colección y resultados de una vista con HTTP 200.

El Basic Auth de Nginx protege la interfaz, pero Mongo Express utiliza una URI fija para conectarse a MongoDB; las cuentas HTTP no tienen mapeo individual a usuarios MongoDB. Por eso se requiere un usuario de servicio exclusivo para la evaluación. `evaluador_lectura` debe conservar sin cambios sus permisos efectivos limitados.

## Cambios propuestos

1. Crear en `db_test` un rol personalizado `mongoexpress_evaluator_readonly` y un usuario `mongoexpress_evaluator_ro` con contraseña nueva aleatoria, generada y almacenada únicamente en el `.env` privado del VPS.
2. Otorgar `find` solo a las cuatro colecciones de aplicación y a las cinco vistas. No otorgar lectura de colecciones fuente por el hecho de leer una vista; MongoDB aplica `find` a la vista de forma independiente.
3. Otorgar `listCollections` y `dbStats` en `db_test`. Añadir `listIndexes`/`collStats` solamente a colecciones físicas si la prueba integrada confirma que la interfaz las necesita. No asignar esas acciones sobre vistas.
4. Mantener ausentes todas las acciones de escritura, eliminación, creación de colecciones, gestión de usuarios y privilegios de clúster. No otorgar acceso a otras bases.
5. Construir una imagen derivada de `mongo-express:1.0.2` fijada a digest, aplicando un parche pequeño y revisable en `lib/routes/collection.js`: si falla metadata de estadísticas/índices, renderizar con métricas vacías; dejar intactas las consultas `find` y los filtros de autorización. Publicar esta imagen solo como etiqueta local de `natalia-nosql`; no usar `latest`.
6. Cambiar únicamente `ME_CONFIG_MONGODB_URL` de Mongo Express por la URI del nuevo usuario y fijar el servicio a la imagen derivada. Mantener `ME_CONFIG_SITE_BASEURL=/express/`, `ME_CONFIG_OPTIONS_READONLY=true`, Nginx y la ruta HTTPS existentes.
7. Respaldar Compose, `.env` privado, imagen activa, rol de `evaluador_lectura` y configuración antes del cambio. Validar `docker compose config -q`, permisos efectivos, digest, build, y prueba aislada completa antes de recrear exclusivamente el contenedor `mongo-express`.

## Pruebas de aceptación

- Autenticación HTTP: anónimo 401; cuenta Nginx autorizada accede.
- Catálogo: aparecen las cuatro colecciones, cinco vistas y `system.views`.
- HTTP 200 y documentos visibles en las cuatro colecciones; HTTP 200 y resultados visibles en las cinco vistas.
- CSS/JS permanecen bajo `/express/`; navegación no sale a `/`.
- El usuario dedicado no puede insertar, actualizar, borrar, leer otra base ni consultar namespaces fuera de la lista.
- `evaluador_lectura` conserva sus permisos y sigue sin `find` en domicilios ni auditoría.
- Los cinco endpoints públicos siguen respondiendo; solo Mongo Express se recrea.
- Conteos: 10 direcciones, 10 reseñas, 10 seguimientos; el conteo de auditoría puede incrementarse únicamente por actividad real.

## Impacto y reversión

La única interrupción prevista es la recreación de Mongo Express, de segundos. No se reinician MongoDB, PostgreSQL, pgAdmin, GraphQL, Nginx ni el VPS; no se tocan volúmenes ni documentos. Antes del despliegue se conservará la imagen anterior y los archivos actuales.

Si falla una prueba, volver al tag/digest anterior y restaurar la URI anterior de Mongo Express; recrear solo ese servicio. El usuario/rol de evaluación recién creado se puede retirar después de volver a la configuración previa, sin afectar datos. No se revirtirá ni modificará `evaluador_lectura`.

## Autorización pendiente

Se solicita autorización agrupada para crear la cuenta y el rol de solo lectura dedicados, guardar su URI como secreto en el `.env` privado, construir y desplegar la imagen derivada con el parche descrito, y recrear exclusivamente Mongo Express después de que la prueba aislada completa y las validaciones previas pasen.
