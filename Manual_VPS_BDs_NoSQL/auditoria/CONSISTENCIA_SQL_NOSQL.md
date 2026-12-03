# Consistencia SQL–NoSQL del conjunto ETL

## Verificación definitiva del conjunto activo

Se ejecutaron la carga, la repetición y la verificación contra PostgreSQL y MongoDB de producción. La primera carga creó 20 documentos, la segunda dejó los 20 sin cambios y la auditoría posterior al retiro del histórico confirmó 37 referencias declaradas sin huérfanas, identidad documentada y cero duplicados. [Manifiesto de carga](MANIFIESTO_EXTRACCION_CUATRO_TABLAS_PRODUCCION.json) · [Auditoría final](VERIFICACION_ETL_CUATRO_TABLAS_PRODUCCION.json)

## Modelo vigente de cuatro tablas

La corrección del catálogo ya se aplicó a PostgreSQL activo. La simulación leyó las cuatro tablas y consultó las tres colecciones MongoDB activas sin escribir documentos. Planificó 20 altas y validó 37 referencias de origen. Este resultado y el [manifiesto de simulación](MANIFIESTO_EXTRACCION_CUATRO_TABLAS_PRODUCCION_SIMULACION.json) no acreditan una carga real, una segunda ejecución con datos ni la consistencia del destino materializado.

El modelo de ampliación descrito debajo queda como evidencia histórica. El ETL actual abre PostgreSQL en una transacción de solo lectura y aborta si encuentra alguna tabla de usuario adicional. Lee los IDs y SKU de los productos, los IDs de usuarios y las órdenes de vendedores con su vendedor y estado. Los correos, precios completos y demás atributos que no necesita el materializado permanecen en PostgreSQL.

| Colección nativa | Referencias obligatorias | Datos complementarios MongoDB |
|---|---|---|
| col_users_adress | user_id apunta a tb_users.id | Domicilio e identificador documental |
| col_products_reviews | user_id apunta a tb_users.id; product_id apunta a tb_products.id | Comentario, calificación, fecha e identificador. verified_purchase siempre es falso |
| col_shipment_tracking | seller_order_id apunta a tb_buyer_orders.id; seller_user_id coincide con seller_id de esa orden y apunta a tb_users.id | Identificador del envío, transportista, número y eventos documentales de prueba |

El estado de seguimiento se deriva del estado de cumplimiento de la orden y no acredita un evento de transporte. Las fechas de ejemplo son parte de la fixture documental. MongoDB no contiene un postgres_shipment_id ni un order_id de reseña porque la fuente no acredita esas relaciones. La vista vw_seller_reviews queda vacía: no hay una relación verificable entre producto y vendedor. Las cinco vistas bdn240537 conservan su alcance histórico.

### Repetir la prueba vigente

En el PostgreSQL aislado importa únicamente ecommerce_postgresql.sql. En MongoDB aislado aplica los scripts vigentes de colecciones, índices, vistas y roles. Ejecuta el mismo CLI ETL con simulación, carga, repetición y verificación. Los manifiestos separan los campos SQL directos, los atributos derivados, la fixture complementaria y los IDs de origen. Una edición directa de un documento administrado deja la carga en conflicto y se conserva íntegra para reconciliación. El ETL tampoco elimina documentos ajenos.

El resultado del indicador 39 debe limitarse a las referencias declaradas. Si el docente exige que cada reseña acredite una compra concreta, que el envío tenga una entidad relacional propia o que el vendedor de una reseña esté probado por el catálogo, esas relaciones no pueden acreditarse con las cuatro tablas. Los volúmenes 10/3/7 corresponden al escenario solicitado y no acreditan una regla de diez registros por colección cuando esa regla aplique.

## Historial de la variante ampliada en producción

Las seis tablas nuevas ya existen en `ecommerce`. Se confirmaron diez asociaciones orden–comprador, diez direcciones, diez líneas, tres reseñas, siete envíos y siete eventos. Las 11 claves foráneas de `public` están validadas. La huella SHA-256 de las filas ordenadas de las cuatro tablas iniciales coincidió antes y después.

Ejecuté extracción de PostgreSQL **activo** y carga contra MongoDB **aislado**. La carga creó 10 direcciones, 3 reseñas y 7 envíos. La repetición dejó los 20 sin cambios. `--verify` confirmó la coincidencia de todos los documentos y sus 20 huellas también coincidieron con la prueba completamente aislada anterior. El [manifiesto de origen activo y destino aislado](MANIFIESTO_EXTRACCION_PG_PRODUCCION_MONGO_AISLADO.json) conserva ese límite. El destino MongoDB activo y su manifiesto definitivo siguen pendientes de revisar los consumidores con `readWrite`.

## Modelo

El SQL original conserva las cuatro tablas y 33 filas. Las tablas adicionales contienen diez vínculos explícitos orden–comprador, diez direcciones de demostración, diez líneas de compra, tres reseñas de compras entregadas, siete envíos y sus eventos. Los datos adicionales se generan primero en PostgreSQL con `03_seed_relacional.sql`. Su procedencia es académica y se marca en MongoDB con `demo: true`.

| Destino | Identidad estable | Integridad comprobada |
|---|---|---|
| `col_users_adress` | `pg:address_id:<id>` | Dirección vinculada a un usuario existente |
| `col_products_reviews` | `pg:review_id:<id>` | Comprador de la orden, producto en la línea de compra y orden en estado entregado o devuelto. El vendedor procede de esa orden |
| `col_shipment_tracking` | `pg:postgres_shipment_id:<id>` | Envío y orden de vendedor, comprador, dirección del mismo comprador, vendedor y último estado del historial |

En este modelo, `order_id` significa `tb_buyer_orders.id`. No representa una orden general histórica. El ETL lee una instantánea `REPEATABLE READ READ ONLY`, compara el conteo previo a los joins y materializa Int32, fechas BSON y el arreglo de eventos. El manifiesto guarda IDs, claves, hashes, el resultado y las tablas de origen, sin domicilios, comentarios, correos ni credenciales.

## Repetir la prueba

En PostgreSQL aislado, importar `ecommerce_postgresql.sql`, aplicar `02_entidades_relacionadas.sql` y ejecutar `03_seed_relacional.sql`. En MongoDB aislado ejecutar `02_collections_schemas.js`, `04_indexes.js`, `05_views.js` y `07_roles_etl.js`. Suministrar dos conexiones autorizadas por variables de entorno: `ETL_POSTGRES_DSN` y `ETL_MONGO_URI`. Para las pruebas locales se usaron túneles SSH y las dependencias de [requirements-etl.txt](../scripts/requirements-etl.txt).

```powershell
python -m pip install -r scripts/requirements-etl.txt
python scripts/etl_postgresql_mongodb.py --environment-label isolated --manifest auditoria/privado/etl-dry.json
python scripts/etl_postgresql_mongodb.py --apply --environment-label isolated --manifest auditoria/privado/etl-apply.json
python scripts/etl_postgresql_mongodb.py --apply --environment-label isolated --manifest auditoria/privado/etl-repeat.json
python scripts/etl_postgresql_mongodb.py --verify --environment-label isolated --manifest auditoria/privado/etl-verify.json
```

`--verify` es la auditoría reproducible del conjunto materializado. Reconstruye todos los documentos desde SQL, verifica referencias mediante los joins y las FK, y compara las identidades y el contenido BSON normalizado. El script histórico `auditoria_consistencia.py` sigue siendo el comparador separado para los 44 documentos manuales.

## Política de cambios

Los cambios funcionales al conjunto materializado se registran en PostgreSQL. Se vuelve a ejecutar el ETL para aplicar únicamente las diferencias. El ETL comprueba el hash anterior y compara el documento completo al reemplazarlo. Una edición directa en MongoDB detiene la carga y conserva la edición. Un documento adicional o un huérfano también detiene la carga. La herramienta no borra ni adopta documentos ajenos. Para resolver una diferencia, revisar la procedencia y reconciliar mediante un procedimiento autorizado.

## Resultados aislados

| Prueba | Resultado real |
|---|---|
| Simulación | Planeó 10 direcciones, 3 reseñas y 7 envíos |
| Primera carga y repetición | 20 creados en la primera carga; la segunda dejó los 20 sin cambios |
| Verificación final | 20 documentos idénticos a la proyección de PostgreSQL y cero referencias obligatorias huérfanas en ese conjunto |
| Edición directa | La simulación detectó la edición y conservó el valor modificado en MongoDB |
| Cambio desde SQL | Una reseña actualizada se materializó; al restaurar el valor SQL, el ETL actualizó la copia otra vez |
| Reseña de producto ajeno a la orden | PostgreSQL rechazó la operación por FK |
| Validación MongoDB | Calificación 9 rechazada con código 121 |
| Permisos | Una cuenta de lectura pudo consultar, pero MongoDB negó la escritura con código 13 |

El [manifiesto de la primera carga](MANIFIESTO_EXTRACCION.json) corresponde al VPS **aislado**. El indicador 39 tiene evidencia reproducible en aislamiento. Sigue pendiente su verificación contra la base activa después de un despliegue autorizado.
