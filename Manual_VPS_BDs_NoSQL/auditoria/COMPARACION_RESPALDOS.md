# Comparación de respaldos

La coincidencia numérica mide cobertura. La columna «Válidas» exige evidencia adicional.

## Repetir la comparación

En el VPS, usando la credencial autorizada existente dentro del contenedor, ejecuta el exportador MongoDB por entrada estándar y conserva el resultado en un directorio privado. El script exporta referencias BSON, no domicilios ni credenciales.

```bash
umask 077
docker exec -i natalia-nosql-mongodb-1 sh -c 'mongosh --quiet -u "$MONGO_INITDB_ROOT_USERNAME" -p "$MONGO_INITDB_ROOT_PASSWORD" --authenticationDatabase admin --file /dev/stdin' < scripts/exportar_referencias_mongo.js > referencias.json
```

Para instantáneas PostgreSQL usa `pg_restore --no-owner --no-privileges -f -` sobre el archivo custom y redirige el SQL a una ruta privada. En Windows, con los archivos en la carpeta privada local:

```powershell
$candidatos = Get-ChildItem ../Practica*/backups/*.sql | ForEach-Object FullName
python scripts/auditoria_consistencia.py auditoria/privado/references.json auditoria/privado $candidatos
```

El comparador genera Markdown agregado y JSON por documento y campo. Evalúa existencia según las tablas candidatas y comprueba el comprador de la orden general cuando está disponible. Una coincidencia de referencia por ID sola queda pendiente. Antes de migrar se necesitan comprobaciones adicionales de catálogo, líneas, oferta y envío. El analizador no ejecuta sentencias de los volcados.

## Resultados

| Archivo | Motor | Fecha del volcado | Tablas | Filas | IDs encontrados | Válidas | Huérfanas | Sin tabla |
|---|---|---|---:|---:|---:|---:|---:|---:|
| mysql_backup.sql | MySQL | 2026-10-27 17:04:28 | 3 | 6757 | 11 | 0 | 57 | 101 |
| postgres_backup.sql | PostgreSQL | Sin fecha interna | 3 | 10047 | 23 | 0 | 45 | 101 |
| Respaldo_10092026.sql | MySQL | 2026-09-09 18:27:26 | 2 | 13 | 7 | 0 | 50 | 112 |
| Respaldo_15092026.sql | MySQL | 2026-09-15 11:29:49 | 2 | 13 | 7 | 0 | 50 | 112 |
| Respaldo_22092026.sql | MySQL | 2026-09-22 12:01:14 | 3 | 39 | 10 | 0 | 58 | 101 |
| Respaldo_23092026.sql | MySQL | 2026-09-23 18:25:54 | 3 | 42 | 10 | 0 | 58 | 101 |
| Respaldo_29092026.sql | MySQL | 2026-09-29 11:21:15 | 3 | 10042 | 18 | 0 | 50 | 101 |
| Respaldo_01102026.sql | MySQL | 2026-10-01 14:32:25 | 5 | 10243 | 18 | 0 | 50 | 101 |
| Respaldo_06102026.sql | MySQL | 2026-10-06 11:36:48 | 5 | 51987 | 18 | 0 | 50 | 101 |
| Respaldo_07102026.sql | MySQL | 2026-10-07 18:34:15 | 5 | 51993 | 18 | 0 | 50 | 101 |
| Respaldo_08102026.sql | MySQL | 2026-10-08 17:04:44 | 7 | 51993 | 18 | 0 | 85 | 66 |
| Respaldo_12102026.sql | MySQL | 2026-10-12 19:25:18 | 14 | 51993 | 18 | 0 | 87 | 64 |
| Respaldo_13102026.sql | MySQL | 2026-10-13 11:47:53 | 14 | 87561 | 18 | 0 | 87 | 64 |
| respaldo_1410.sql | MySQL | 2026-10-14 17:27:53 | 14 | 87561 | 18 | 0 | 87 | 64 |
| Respaldo_1510.sql | MySQL | 2026-10-15 14:25:38 | 1 | 6 | 0 | 0 | 0 | 169 |
| Respaldo_2010.sql | MySQL | 2026-10-20 10:52:26 | 15 | 87561 | 18 | 0 | 103 | 48 |
| Respaldo_2110.sql | MySQL | 2026-10-21 19:09:09 | 16 | 87564 | 18 | 0 | 103 | 48 |
| Respaldo_2210.sql | MySQL | 2026-10-22 14:20:52 | 18 | 87564 | 18 | 0 | 103 | 48 |
| Respaldo_2510.sql | MySQL | 2026-10-26 21:14:41 | 22 | 87571 | 18 | 0 | 116 | 35 |
| Respaldo_2610.sql | MySQL | 2026-10-26 21:42:22 | 22 | 128459 | 32 | 0 | 102 | 35 |
| Respaldo_2710.sql | MySQL | 2026-10-27 11:19:03 | 25 | 128459 | 32 | 0 | 102 | 35 |
| Respaldo_30092026.sql | MySQL | 2026-09-30 18:29:20 | 5 | 10044 | 18 | 0 | 50 | 101 |
| Dump20261118_final.sql | MySQL | 2026-11-18 23:33:24 | 25 | 128745 | 32 | 0 | 102 | 35 |
| Respaldo_0411.sql | MySQL | 2026-11-04  4:02:07 | 25 | 128547 | 32 | 0 | 102 | 35 |
| Respaldo_0411_final.sql | MySQL | 2026-11-04  4:02:07 | 25 | 128547 | 32 | 0 | 102 | 35 |
| Respaldo_1811.sql | MySQL | 2026-11-18 17:07:43 | 25 | 128609 | 32 | 0 | 102 | 35 |
| Respaldo_2810.sql | MySQL | 2026-10-28 18:32:10 | 25 | 128463 | 32 | 0 | 102 | 35 |
| RespaldoFinal_1811.sql | MySQL | 2026-11-18 23:33:24 | 25 | 128762 | 32 | 0 | 102 | 35 |
| RespaldoFinal_1811_Vistas_Rol_Common.sql | MySQL | 2026-11-18 23:33:24 | 25 | 128762 | 32 | 0 | 102 | 35 |
| ecommerce.sql | PostgreSQL | Sin fecha interna | 4 | 33 | 16 | 0 | 52 | 101 |
| ecommerce_backup_20261203_055806.sql | PostgreSQL | Sin fecha interna | 7 | 0 | 0 | 0 | 169 | 0 |

Los nombres de los archivos que solo difieren por un sufijo solicitado no se dieron por existentes. El respaldo con nombre exacto Respaldo_2111.sql no se localizo.

Las dos instantaneas PostgreSQL corresponden a las bases inspeccionadas en el VPS. El SQL de demostracion del proyecto coincide con los datos activos. El respaldo PostgreSQL anterior tiene siete tablas sin filas. En el mejor empate historico, 32 coincidencias por ID permanecen pendientes de identidad, 102 faltan en tablas identificadas y 35 carecen de una entidad demostrada para ese candidato.

Los volcados de noviembre distinguen la orden general de la orden de vendedor. Los campos tb_buyer_orders.order_ID y tb_buyer_orders.ID tienen significados distintos. El volcado Dump20261118_final.sql contiene solo 6 ordenes de vendedor, 17 lineas de pedido, 5 direcciones y 4 envios; no incluye tbb_orders. Los respaldos de octubre con tbb_orders no contienen las ordenes objetivo.

Los resultados de referencia por documento, sus valores BSON y sus tablas candidatas se guardaron en auditoria/privado. Las cifras solo aplican a las asociaciones de tablas documentadas; la coincidencia de ID se reporta incluso cuando no basta para migrar.
