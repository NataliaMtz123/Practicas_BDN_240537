# Diccionario de datos operativo

## PostgreSQL `ecommerce`

| Tabla | Propósito | Conteo verificado |
|---|---|---:|
| `public.tb_users` | Usuarios E-Commerce | 10 |
| `public.tb_products` | Productos y SKU | 10 |
| `public.tb_buyer_orders` | Órdenes de vendedor, vendedor y estado de cumplimiento | 10 |
| `public.tb_logs` | Registros SQL originales | 3 |

No se añadieron tablas ni columnas. GraphQL solo consulta `tb_users.id`, `tb_products.id/sku` y `tb_buyer_orders.id/seller_id/fulfillment_status` con una cuenta de permisos por columna.

## MongoDB `db_test`

| Colección | Campos relacionales | Datos documentales | Documentos |
|---|---|---|---:|
| `col_users_adress` | `user_id` | `address_id`, dirección académica de demostración, estado y fechas | 10 |
| `col_products_reviews` | `user_id`, `product_id`, `product_sku` | `review_id`, `rating`, `comment`, fechas; compra verificada siempre falsa | 10 |
| `col_shipment_tracking` | `seller_order_id`, `seller_user_id`, `order_status` | `shipment_id`, `tracking_number`, `carrier`, `status`, `events`, `simulation_only`, `package_no` opcional | 10 |
| `col_logs` | No tiene clave SQL obligatoria | Operación, identidad, rol, fuente, fecha, resultado y datos saneados previos/posteriores | Eventos reales |

Las vistas definitivas son `vw_logs_denied`, `vw_public_reviews`, `vw_seller_reviews`, `vw_shipments_in_transit` y `vw_user_addresses`. El inventario contiene además `system.views`; no se modifica directamente.

## Procedencia

Las claves de usuario/producto/orden y el SKU proceden de PostgreSQL y se validan en producción. Atributos de dirección, comentario, calificación y eventos de transporte son documentales y de demostración. No representan compras ni envíos relacionales no existentes.
