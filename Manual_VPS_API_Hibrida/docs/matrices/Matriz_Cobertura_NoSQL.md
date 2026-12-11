# Cobertura NoSQL de Unidad III

La API opera únicamente las cuatro colecciones heredadas y sus cinco vistas conservadas. La guía, fase D (pp. 6–7), requiere diferenciar las operaciones funcionales del registro de auditoría.

| Colección/vista | Modelo/endpoint U3 | Operaciones y autorización | Regla de referencia/integridad | Prueba/evidencia |
|---|---|---|---|---|
| `col_users_adress` | `/users/{id}/nosql-addresses`; `/users/{id}/profile`; `/simulation/addresses` | CRUD lógico de domicilio propio; moderación/lectura de roles permitidos; generación masiva solo superadmin | `user_id` BSON int existe en `tb_users`; no se asocia con U2 por igualdad numérica | NS-01–04 anteriores; 200/200 nuevos domicilios con cero usuarios sin resolver: [simulación](../evidencias/validacion-u3/simulacion-masiva-superadmin-20261209.json) |
| `col_products_reviews` | `/products/{id}/reviews`; `/products/{id}/detail`; GraphQL; `/simulation/reviews` | Crear por buyer/common; autor edita/desactiva propio; soporte/admin moderan; consulta pública solo reseñas autorizadas; simulación solo superadmin | `user_id` y `product_id` tipados y existentes; SKU coincide; rating 1–5 | NS-05–08/GQL-01–02 previos; 400/400 nuevas, referencias y ratings válidos |
| `col_shipment_tracking` | `/orders/{id}/tracking`; `/orders/{id}/detail`; GraphQL; `/simulation/shipment-tracking` | Crear/actualizar evento por actor autorizado; lectura por dueño/ vendedor asignado/operador; borrado restringido; simulación solo superadmin | `order_id` es la referencia canónica U3; `seller_order_id` de U2 se conserva y no se infiere como `order_id`; eventos secuenciales y cronológicos | NS-09–12/INT-03 previos; 150/150 nuevos seguimientos enlazaron pedidos y seller existentes, eventos válidos |
| `col_logs` | `/logs/nosql`, `/logs/requests/{requestId}`, middleware REST/GraphQL | INSERT automático append-only; lectura filtrada superadmin/admin/support; no existe modificación/eliminación REST | Correlación `event_id`/`_id`, `request_id`, `job_id`; JSON redactado | LOG-02–06 previos; 3 eventos Mongo correlacionados con 3 filas SQL y replay idempotente: [correlación](../evidencias/validacion-u3/auditoria-correlacion-simulacion-20261209.json) |
| `vw_shipments_in_transit` | Servicio/consultas Mongo y GraphQL | Lectura | Pipeline filtra estados de tránsito | Vista conservada en `mongodb/03_views.js`; consulta funcional anterior documentada |
| `vw_logs_denied` | Servicio/consultas de auditoría y GraphQL | Lectura por rol operativo | Filtra eventos DENIED; no permite escrituras | `mongodb/03_views.js`; acceso de administrador pendiente de nueva captura UI |
| `vw_public_reviews` | `/products/{id}/reviews` y GraphQL | Lectura pública | Proyecta solo reseñas activas/públicas | Vista conservada y consulta GraphQL previa |
| `vw_user_addresses` | `/users/{id}/profile` y GraphQL | Lectura protegida por propiedad | El servicio valida actor/propietario en PostgreSQL | Vista conservada; perfil híbrido en casos INT previos |
| `vw_seller_reviews` | Productos y GraphQL | Lectura autorizada | Referencia seller obtenida del producto/vínculo real | Vista conservada; no infiere seller por identificadores numéricos |

## Resultado de la simulación y referencias

En el trabajo `full` de seed `240537` se solicitaron y generaron 200 usuarios, 300 productos, 150 pedidos, 200 domicilios, 400 reseñas y 150 seguimientos. Las colecciones funcionales recibieron exactamente 200/400/150 documentos. El verificador comparó IDs y tipos con PostgreSQL: 0 domicilios con usuario inexistente, 0 reseñas con usuario/producto/SKU inválido, 0 calificaciones inválidas, 0 seguimientos con pedido/vendedor inválido y 0 eventos fuera de secuencia/cronología. El reporte original de la corrida no encontró eventos en `col_logs`; luego, el smoke separado dejó tres eventos pendientes durables, fueron reprocesados y correlacionaron con SQL. Las dos evidencias mantienen este orden temporal y no atribuyen auditoría Mongo a la corrida masiva original.

La operación funcional usa `db_test_u3`. Los 475 documentos históricos de `db_test` permanecen intactos en U2; no se fusionaron colecciones ni se cambiaron identificadores históricos.
