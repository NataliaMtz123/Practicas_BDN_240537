# Matriz de relaciones PostgreSQL - U3

Generada desde `Backups/Base_Final_PostgreSQL.schema.sql` (DDL de la restauración validada). Describe cardinalidades declaradas por FK: para cada fila del hijo existe como máximo un padre; un padre puede tener cero o muchas filas hijas. La participación del hijo se considera opcional cuando las columnas FK admiten NULL. Las restricciones compuestas se conservan como una sola relación.

| Restricción | Tabla hija | Campo(s) FK | Tabla padre | Campo(s) destino | Hijos por padre | Padre por hijo | Participación hija |
|---|---|---|---|---|---:|---:|---|
| `fk_addresses_users` | `tb_user_addresses` | `user_id` | `tb_users` | `id` | 0..N | 1 | Obligatoria |
| `fk_cancellations_order` | `tb_order_cancellations` | `order_id` | `tb_orders` | `id` | 0..N | 0..1 | Opcional |
| `fk_cancellations_requester` | `tb_order_cancellations` | `requested_by_user_id` | `tb_users` | `id` | 0..N | 0..1 | Opcional |
| `fk_cart_items_cart` | `tbd_cart_items` | `cart_id` | `tb_carts` | `id` | 0..N | 1 | Obligatoria |
| `fk_cart_items_product` | `tbd_cart_items` | `product_id` | `tb_products` | `id` | 0..N | 1 | Obligatoria |
| `fk_cart_items_provider` | `tbd_cart_items` | `provider_id` | `tb_users` | `id` | 0..N | 1 | Obligatoria |
| `fk_cart_user` | `tb_carts` | `user_id` | `tb_users` | `id` | 0..N | 1 | Obligatoria |
| `fk_ci_cancellation` | `tbd_cancellation_items` | `cancellation_id` | `tb_order_cancellations` | `id` | 0..N | 1 | Obligatoria |
| `fk_ci_order_item` | `tbd_cancellation_items` | `order_item_id` | `tbd_order_items` | `id` | 0..N | 1 | Obligatoria |
| `fk_component_address` | `tbd_address_components` | `address_id` | `tb_user_addresses` | `id` | 0..N | 1 | Obligatoria |
| `fk_component_parent` | `tbd_address_components` | `address_id, address_sup_id` | `tbd_address_components` | `address_id, id` | 0..N | 0..1 | Opcional |
| `fk_order_items_order` | `tbd_order_items` | `buyer_order_id` | `tb_orders` | `id` | 0..N | 1 | Obligatoria |
| `fk_order_items_product` | `tbd_order_items` | `product_id` | `tb_products` | `id` | 0..N | 1 | Obligatoria |
| `fk_order_items_provider` | `tbd_order_items` | `provider_id` | `tb_users` | `id` | 0..N | 0..1 | Opcional |
| `fk_orders_user` | `tb_orders` | `user_id` | `tb_users` | `id` | 0..N | 1 | Obligatoria |
| `fk_payment_method` | `tb_payments` | `payment_method_id` | `tb_payment_methods` | `id` | 0..N | 1 | Obligatoria |
| `fk_payment_order` | `tb_payments` | `order_id` | `tb_orders` | `id` | 0..N | 1 | Obligatoria |
| `fk_pc_category` | `tbd_products_categories` | `category_id` | `tbc_categories` | `id` | 0..N | 1 | Obligatoria |
| `fk_pc_product` | `tbd_products_categories` | `product_id` | `tb_products` | `id` | 0..N | 1 | Obligatoria |
| `fk_people_user` | `tb_people` | `user_id` | `tb_users` | `id` | 0..N | 1 | Obligatoria |
| `fk_pt_payment` | `tb_payment_transaction` | `payment_id` | `tb_payments` | `id` | 0..N | 1 | Obligatoria |
| `fk_pt_refund_payment` | `tb_payment_transaction` | `refund_id, payment_id` | `tb_refunds` | `id, payment_id` | 0..N | 0..1 | Opcional |
| `fk_pup_product` | `tbd_products_users_providers` | `product_id` | `tb_products` | `id` | 0..N | 1 | Obligatoria |
| `fk_pup_user` | `tbd_products_users_providers` | `user_id` | `tb_users` | `id` | 0..N | 1 | Obligatoria |
| `fk_refunds_cancellation` | `tb_refunds` | `cancellation_id` | `tb_order_cancellations` | `id` | 0..N | 0..1 | Opcional |
| `fk_refunds_payment` | `tb_refunds` | `payment_id` | `tb_payments` | `id` | 0..N | 1 | Obligatoria |
| `fk_refunds_requester` | `tb_refunds` | `requested_by_user_id` | `tb_users` | `id` | 0..N | 0..1 | Opcional |
| `fk_refunds_return` | `tb_refunds` | `return_id` | `tb_returns` | `id` | 0..N | 0..1 | Opcional |
| `fk_returns_order` | `tb_returns` | `buyer_order_id` | `tb_orders` | `id` | 0..N | 1 | Obligatoria |
| `fk_returns_requester` | `tb_returns` | `requested_by_user_id` | `tb_users` | `id` | 0..N | 0..1 | Opcional |
| `fk_ri_order_item` | `tbd_return_items` | `order_item_id` | `tbd_order_items` | `id` | 0..N | 1 | Obligatoria |
| `fk_ri_return` | `tbd_return_items` | `return_id` | `tb_returns` | `id` | 0..N | 1 | Obligatoria |
| `fk_shipments_address` | `tb_shipments` | `address_id` | `tb_user_addresses` | `id` | 0..N | 0..1 | Opcional |
| `fk_shipments_order` | `tb_shipments` | `buyer_order_id` | `tb_orders` | `id` | 0..N | 1 | Obligatoria |
| `fk_superior_category` | `tbc_categories` | `sup_id_category` | `tbc_categories` | `id` | 0..N | 0..1 | Opcional |
| `fk_upm_type` | `tbd_user_payment_methods` | `payment_method_type_id` | `tbc_payment_methods_types` | `id` | 0..N | 1 | Obligatoria |
| `fk_upm_user` | `tbd_user_payment_methods` | `user_id` | `tb_users` | `id` | 0..N | 1 | Obligatoria |
| `fk_wishlist_product` | `tbd_users_wishlist_products` | `product_id` | `tb_products` | `id` | 0..N | 1 | Obligatoria |
| `fk_wishlist_user` | `tbd_users_wishlist_products` | `user_id` | `tb_users` | `id` | 0..N | 1 | Obligatoria |

**Total: 39 restricciones FK**, incluidas las autorreferentes. En el ERD temático las columnas muestran campo y destino; esta matriz aporta la cardinalidad y el nombre de cada restricción. Las referencias que cruzan motores están aparte en [Matriz SQL–NoSQL](Matriz_Referencias_SQL_NoSQL.md).
