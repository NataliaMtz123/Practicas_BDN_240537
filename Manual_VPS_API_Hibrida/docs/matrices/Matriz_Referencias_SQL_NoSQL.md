# Matriz de referencias SQL–NoSQL

| Colección o tabla | Campo | Referencia | Comprobación |
|---|---|---|---|
| `col_users_adress` | `user_id` | `tb_users.id` | REST valida existencia y estado activo. REST y GraphQL verifican el acceso al domicilio |
| `col_products_reviews` | `product_id`, `product_sku` | `tb_products.id`, `tb_products.sku` | El servicio consulta el catálogo antes de crear una reseña |
| `col_products_reviews` | `user_id`, `seller_user_id` | `tb_users.id` | Autor activo y vendedor relacionado con el producto |
| `col_products_reviews` | `verified_purchase` | `tb_orders`, `tbd_order_items` | Se determina con los pedidos vinculados y su estado |
| `col_shipment_tracking` | `order_id` | `tb_orders.id` | Los servicios comprueban el pedido y aplican control de propiedad |
| `col_shipment_tracking` | `seller_user_id` | `tbd_order_items.provider_id` | El vendedor se valida contra las partidas del pedido |
| `col_shipment_tracking` | `seller_order_id` | Identificador de pedidos de vendedor en U2 | Conservado para consulta histórica en la copia documental |
| `tb_orders` | `tracking_document_id` | `col_shipment_tracking._id` | El vínculo se completa al sincronizar con MongoDB |
| `tb_u3_hybrid_operations` | `record_id`, `payload.order_id` | `tb_orders.id` | El outbox registra persistencia SQL y estado documental, incluida la reconciliación |
| `col_logs` | `request_id` | `tb_logs.request_id` | La consulta de auditoría recupera los eventos correlacionados |

## Validacion historica contra la fuente U2

La comprobacion remota de solo lectura comparo cada documento funcional de `db_test` con la base PostgreSQL `ecommerce` de la Unidad 2. El reporte redactado [referencias-historicas-u2-20261209.json](../evidencias/validacion-u3/referencias-historicas-u2-20261209.json) identifica cada documento por un prefijo SHA-256 de `_id`.

- `col_users_adress`: 10/10 `user_id` existen en `tb_users` de U2.
- `col_products_reviews`: 10/10 autores existen en `tb_users`; 10/10 pares `product_id` + `product_sku` coinciden con `tb_products`. `verified_purchase` fue falso en los 10, por lo que no se declara una compra verificada.
- `col_shipment_tracking`: 10/10 `seller_order_id` coinciden con `tb_buyer_orders.id`; `seller_user_id` coincide con el `seller_id` de cada orden y con `tb_users.id`. El catalogo U2 confirma `tb_buyer_orders.seller_id -> tb_users.id`. Ningun documento contiene un `order_id` U3.
- `col_logs`: se conservan 445 eventos historicos. No se exige que el actor coincida con una cuenta actualmente existente.

Estos resultados prueban la referencia historica a U2; no autorizan enlazar los IDs a tablas U3 por igualdad numerica. REST/GraphQL U3 filtran colecciones funcionales por `source` (`api`, `graphql`, `simulation`, `isolated_test`) y mantienen separados los documentos heredados. No se modificaron documentos.

El conteo historico preliminar de [correspondencias-mongo.txt](../evidencias/validacion-u3/correspondencias-mongo.txt) se conserva como evidencia de una comprobacion anterior y no se altera retrospectivamente.

## Validacion de documentos operativos U3

La consulta de solo lectura de [referencias-u3-operativas-20261209.json](../evidencias/validacion-u3/referencias-u3-operativas-20261209.json) restringio su universo a `source` U3 (`api`, `graphql`, `simulation`, `isolated_test`) y consulto los IDs de SQL U3. Dio 22/22 domicilios, 13/13 rese?as y 15/15 seguimientos con referencias validas; no encontro referencias invalidas o sin resolver. Todos los IDs BSON revisados fueron `int`. Los domicilios presentes incluyen los tres origenes; no habia rese?as ni seguimientos con `source=graphql` al momento de la consulta. Entre seguimientos, los 15 tenian `order_id` canonico valido; cuatro tambien conservaban `seller_order_id`, que no se utilizo para asociar.

Los pedidos historicos 2 y 4 mantienen las diferencias documentadas en [coherencia-historica.json](../evidencias/validacion-u3/coherencia-historica.json): el 2 no tiene partidas y el 4 presenta diferencia de subtotal y unidades. No se alteraron sus datos. Las pruebas de validacion de pedidos nuevos comprueban partidas, cantidad e idempotencia; los jobs de simulacion U3 existentes generaron pedidos con sus partidas. Esto no corrige ni oculta las inconsistencias historicas.
