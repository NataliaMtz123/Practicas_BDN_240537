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

## Diferencias observadas en la restauración

En la copia MongoDB, cuatro de diez domicilios y cuatro de diez reseñas tenían un ID que existe como usuario SQL. Ninguna reseña coincidió por ID y SKU. Los diez seguimientos históricos contienen `seller_order_id` y carecen de `order_id` válido de U3. La evidencia de estos conteos se conserva en [correspondencias-mongo.txt](../../evidencias/validacion-u3/correspondencias-mongo.txt).

Las consultas de negocio filtran el campo `source` para vincular documentos creados y validados por U3. Los esquemas de seguimiento conservan el identificador histórico para los documentos de U2 y exigen `order_id` para escrituras de U3. Los documentos anteriores se consultan con herramientas administrativas autorizadas.
