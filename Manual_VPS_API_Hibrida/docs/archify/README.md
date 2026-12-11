# Exportaciones Archify — Unidad III

Las fuentes ERD nuevas se generaron desde `Backups/Base_Final_PostgreSQL.schema.sql`, que está versionado y corresponde al esquema PostgreSQL validado. El DDL contiene **28 tablas (25 de negocio y 3 técnicas), 303 columnas y 39 restricciones FK**. Cada tabla principal aparece completa en una vista temática; las entidades auxiliares de contexto muestran solo las claves necesarias. Todas las columnas FK especifican tabla y campo destino. Las cardinalidades y nombres de constraints están enumerados en [Matriz_Relaciones_SQL.md](../matrices/Matriz_Relaciones_SQL.md) y el diccionario SQL.

Archify pasó validación estructural y comprobación de navegador en los nueve HTML temáticos. Los SVG se exportaron desde las mismas fuentes. La vista compacta anterior se conserva como antecedente; utiliza una selección resumida de campos y no sustituye a las vistas completas siguientes.

| Vista | Entidades principales | HTML interactivo | SVG | Fuente JSON |
|---|---|---|---|---|
| Identidad, usuarios y domicilios | `tb_users`, `tb_people`, `tb_user_addresses`, `tbd_address_components` | [HTML](modelo-relacional-fuente/01-identidad-usuarios-domicilios.html) | [SVG](modelo-relacional-fuente/01-identidad-usuarios-domicilios.svg) | [JSON](modelo-relacional-fuente/01-identidad-usuarios-domicilios.json) |
| Catálogo y proveedores | `tbc_categories`, `tb_products`, `tbd_products_categories`, `tbd_products_users_providers` | [HTML](modelo-relacional-fuente/02-catalogo-proveedores.html) | [SVG](modelo-relacional-fuente/02-catalogo-proveedores.svg) | [JSON](modelo-relacional-fuente/02-catalogo-proveedores.json) |
| Carritos y wishlist | `tb_carts`, `tbd_cart_items`, `tbd_users_wishlist_products` | [HTML](modelo-relacional-fuente/03-carritos-wishlist.html) | [SVG](modelo-relacional-fuente/03-carritos-wishlist.svg) | [JSON](modelo-relacional-fuente/03-carritos-wishlist.json) |
| Pedidos y partidas | `tb_orders`, `tbd_order_items` | [HTML](modelo-relacional-fuente/04-pedidos-partidas.html) | [SVG](modelo-relacional-fuente/04-pedidos-partidas.svg) | [JSON](modelo-relacional-fuente/04-pedidos-partidas.json) |
| Pagos y transacciones | `tbc_payment_methods_types`, `tb_payment_methods`, `tb_payments`, `tb_payment_transaction`, `tbd_user_payment_methods` | [HTML](modelo-relacional-fuente/05-pagos-transacciones.html) | [SVG](modelo-relacional-fuente/05-pagos-transacciones.svg) | [JSON](modelo-relacional-fuente/05-pagos-transacciones.json) |
| Envíos | `tb_shipments` | [HTML](modelo-relacional-fuente/06-envios.html) | [SVG](modelo-relacional-fuente/06-envios.svg) | [JSON](modelo-relacional-fuente/06-envios.json) |
| Cancelaciones y devoluciones | `tb_order_cancellations`, `tbd_cancellation_items`, `tb_returns`, `tbd_return_items`, `tb_refunds` | [HTML](modelo-relacional-fuente/07-cancelaciones-devoluciones.html) | [SVG](modelo-relacional-fuente/07-cancelaciones-devoluciones.svg) | [JSON](modelo-relacional-fuente/07-cancelaciones-devoluciones.json) |
| Auditoría | `tb_logs` | [HTML](modelo-relacional-fuente/08-auditoria.html) | [SVG](modelo-relacional-fuente/08-auditoria.svg) | [JSON](modelo-relacional-fuente/08-auditoria.json) |
| Tablas técnicas U3 | `tb_u3_schema_migrations`, `tb_u3_hybrid_operations`, `tb_u3_simulation_jobs` | [HTML](modelo-relacional-fuente/09-tecnicas-u3.html) | [SVG](modelo-relacional-fuente/09-tecnicas-u3.svg) | [JSON](modelo-relacional-fuente/09-tecnicas-u3.json) |

## Otros artefactos

- [Arquitectura tecnológica U3 (HTML)](arquitectura-u3.html) · [SVG](arquitectura-u3.svg) · [fuente JSON](arquitectura-u3.json).
- Vista relacional resumida anterior: [HTML](modelo-relacional-u3.html) · [SVG](modelo-relacional-u3.svg); no contiene todas las columnas y se conserva solo como referencia histórica.
- [Diccionario SQL](../diccionarios/Diccionario_SQL.md), [matriz de 39 relaciones y cardinalidades](../matrices/Matriz_Relaciones_SQL.md), [schemas NoSQL](../schemas/Schemas_NoSQL.md) y [matriz SQL–NoSQL](../matrices/Matriz_Referencias_SQL_NoSQL.md).

## Reproducir

Desde `API/`, con Archify instalado en `ARCHIFY_HOME`:

```powershell
$names = @('01-identidad-usuarios-domicilios','02-catalogo-proveedores','03-carritos-wishlist','04-pedidos-partidas','05-pagos-transacciones','06-envios','07-cancelaciones-devoluciones','08-auditoria','09-tecnicas-u3')
foreach ($name in $names) {
  node "$env:ARCHIFY_HOME/bin/archify.mjs" finalize erd "docs/archify/modelo-relacional-fuente/$name.json" "docs/archify/modelo-relacional-fuente/$name.html" --quality standard --repo-root .. --json
  node "$env:ARCHIFY_HOME/bin/archify.mjs" export-svg erd "docs/archify/modelo-relacional-fuente/$name.json" "docs/archify/modelo-relacional-fuente/$name.svg" --theme light --quality standard --repo-root .. --json
}
```
