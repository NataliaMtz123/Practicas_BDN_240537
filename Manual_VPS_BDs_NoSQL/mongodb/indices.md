# Índices

| Colección | Índice | Tipo | Campos |
|---|---|---|---|
| `user_addresses` | `_id_` | Único por defecto | `_id` |
| `user_addresses` | `user_id_1_kind_1_deleted_at_1` | Compuesto | `user_id`, `kind`, `deleted_at` |
| `product_reviews` | `_id_` | Único por defecto | `_id` |
| `product_reviews` | `user_id_1_order_id_1_product_id_1` | Único | `user_id`, `order_id`, `product_id` |
| `product_reviews` | `product_id_1_deleted_at_1` | Compuesto | `product_id`, `deleted_at` |
| `sending_tracking` | `_id_` | Único por defecto | `_id` |
| `sending_tracking` | `seller_user_id_1_shipment_status_1` | Compuesto | `seller_user_id`, `shipment_status` |
| `sending_tracking` | `postgres_shipment_id_1` | Único | `postgres_shipment_id` |
| `sending_tracking` | `user_id_1_order_id_1` | Compuesto | `user_id`, `order_id` |

Total: **9 índices**.

El índice `user_id_1_order_id_1_product_id_1` impide duplicados de esa combinación. El índice `postgres_shipment_id_1` impide duplicados del identificador externo. La obligatoriedad de los campos y el tratamiento de valores `null` deben confirmarse con los validadores.

El script [`init/01-init.js`](./init/01-init.js) recrea las colecciones y estos índices, pero no las vistas ni los validadores.
