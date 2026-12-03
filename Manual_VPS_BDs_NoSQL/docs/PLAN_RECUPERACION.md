# Respaldos y plan de recuperación

## Copia de seguridad disponible

Se conservaron respaldos privados en `/home/ubuntu/final-240537-20261203T094556Z/` y `/home/ubuntu/final-240537-20261203T113000Z/`. El respaldo más reciente, posterior al reinicio y ajuste del rol de Mongo Express, está en `/home/ubuntu/final-240537-20261203T115400Z/`. Incluye `ecommerce.dump`, `postgres-globals.sql`, `db_test.archive.gz`, `mongo-users-roles.json`, Compose, `.env`, código, script de roles e inspección GraphQL. Los inventarios MongoDB omiten credenciales; `postgres-globals.sql` puede contener hashes de autenticación y permanece privado. Todos los checksums coincidieron; `gzip -t` y `pg_restore --list` pasaron. El archivo MongoDB final contiene 427 eventos.

Los respaldos históricos de 44 documentos se mantienen en las ubicaciones previas y no se sobrescribieron. No están cargados en el catálogo operativo.

## Verificación sin restaurar

```bash
cd /home/ubuntu/final-240537-20261203T115400Z
sha256sum -c SHA256SUMS
gzip -t db_test.archive.gz
sudo docker cp /home/ubuntu/final-240537-20261203T115400Z/ecommerce.dump natalia-nosql-postgres-1:/tmp/ecommerce.dump
sudo docker exec natalia-nosql-postgres-1 pg_restore --list /tmp/ecommerce.dump
```

El último comando solo lista el dump; no ejecutar `pg_restore` sobre `ecommerce` durante una verificación. No copiar `project.env`, `postgres-globals.sql` ni el archivo de respaldo al repositorio.

## Reversión GraphQL

La imagen anterior quedó fijada como `natalia-nosql-graphql:rollback-20261203T094556Z` y el código/configuración previos están en el respaldo protegido. Si GraphQL falla, reconstruir su imagen anterior desde la copia, etiquetarla como `natalia-nosql-graphql:latest` y recrear solamente el servicio con `docker compose up -d --no-deps graphql`. PostgreSQL, MongoDB, pgAdmin, Mongo Express, Nginx y volúmenes no se detienen.

Los documentos temporales de la prueba CRUD se eliminaron por sus IDs generados; no deben revertirse registros de auditoría. Los documentos funcionales ETL y las filas SQL originales no se revierten.

## Prueba de persistencia completada

El 3 de diciembre de 2026, con autorización específica, se ejecutó `sudo docker compose -f /home/natalia.martinez/Manual_VPS_BDs_NoSQL/docker-compose.yml --project-directory /home/natalia.martinez/Manual_VPS_BDs_NoSQL -p natalia-nosql restart postgres pgadmin mongodb mongo-express graphql`. No se reinició el VPS, no se usó `down`, no se recrearon volúmenes y no se afectaron otros proyectos.

La comparación completa está en [PRUEBA_PERSISTENCIA_20261203.md](../auditoria/PRUEBA_PERSISTENCIA_20261203.md). Los cinco contenedores terminaron `Up`, los tres volúmenes conservaron sus nombres y PostgreSQL/MongoDB, roles, validadores, índices, pipelines, consultas y mutaciones se comprobaron después del reinicio. Se corrigió en la misma ventana el permiso mínimo `listCollections` de `evaluador_lectura`, requerido para que Mongo Express enumerara el catálogo; no se concedió lectura de domicilios ni auditoría.

La recuperación requiere detener el proyecto, conservar una copia nueva del estado posterior a la falla, restaurar MongoDB y PostgreSQL desde respaldos en un procedimiento aprobado y comprobar conteos antes de apuntar las aplicaciones a los datos recuperados. No usar `docker compose down -v`, `docker volume prune`, `docker system prune` ni `mongorestore --drop` sobre la base operativa.

## Reversión del cambio propuesto de Mongo Express

La compatibilidad de vistas fue probada en aislamiento con Mongo Express 1.0.2; producción no se modificó. Si se autoriza el despliegue de `mongoexpress_evaluator_ro` y la imagen derivada, el rollback se limita a restaurar la imagen/digest y la URI anterior de Mongo Express desde el respaldo privado, y recrear únicamente ese servicio. Confirmar después el catálogo, HTTP Basic Auth, rutas `/express/` y que `evaluador_lectura` conserva su rol previo. Retirar la nueva cuenta y rol solo después de restablecer la URI anterior. No reiniciar MongoDB, PostgreSQL, pgAdmin, GraphQL, Nginx ni el VPS; no tocar los volúmenes.
