-- ============================================================================
-- 004_triggers.sql · Triggers de auditoría, timestamps e integridad
--
-- Los 72 triggers MySQL (trg_after_insert/update/delete_* + triggers de datos
-- personales) se sustituyen por:
--   * un trigger de auditoría genérico por tabla (u3_fn_audit),
--   * un trigger de timestamp por tabla con last_update,
--   * triggers específicos de integridad y totales.
-- No se crea ningún trigger sobre tb_logs para evitar recursión.
-- ============================================================================

DO $$
DECLARE
  v_table text;
  v_tables text[] := ARRAY[
    'tb_users', 'tb_people', 'tbc_categories', 'tb_products',
    'tbc_payment_methods_types', 'tb_payment_methods', 'tb_user_addresses',
    'tb_orders', 'tb_carts', 'tbd_products_categories',
    'tbd_products_users_providers', 'tbd_users_wishlist_products',
    'tbd_cart_items', 'tbd_order_items', 'tbd_address_components',
    'tb_shipments', 'tb_order_cancellations', 'tbd_cancellation_items',
    'tb_returns', 'tbd_return_items', 'tb_payments', 'tb_refunds',
    'tb_payment_transaction', 'tbd_user_payment_methods'
  ];
BEGIN
  FOREACH v_table IN ARRAY v_tables LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS %I ON %I', 'trg_u3_audit_' || v_table, v_table);
    EXECUTE format(
      'CREATE TRIGGER %I AFTER INSERT OR UPDATE OR DELETE ON %I
       FOR EACH ROW EXECUTE FUNCTION u3_fn_audit()',
      'trg_u3_audit_' || v_table, v_table
    );
  END LOOP;
END $$;

DO $$
DECLARE
  v_table text;
  v_tables text[] := ARRAY[
    'tb_users', 'tb_people', 'tbc_categories', 'tb_products',
    'tbc_payment_methods_types', 'tb_payment_methods', 'tb_user_addresses',
    'tb_orders', 'tb_carts', 'tbd_products_categories',
    'tbd_products_users_providers', 'tbd_users_wishlist_products',
    'tbd_address_components', 'tb_shipments', 'tb_order_cancellations',
    'tb_returns', 'tbd_return_items', 'tb_payments', 'tb_refunds',
    'tb_payment_transaction', 'tbd_user_payment_methods'
  ];
BEGIN
  FOREACH v_table IN ARRAY v_tables LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS %I ON %I', 'trg_u3_touch_' || v_table, v_table);
    EXECUTE format(
      'CREATE TRIGGER %I BEFORE UPDATE ON %I
       FOR EACH ROW EXECUTE FUNCTION u3_fn_touch_last_update()',
      'trg_u3_touch_' || v_table, v_table
    );
  END LOOP;
END $$;

-- Integridad del carrito: proveedor y producto deben estar relacionados.
DROP TRIGGER IF EXISTS trg_u3_cart_provider ON tbd_cart_items;
CREATE TRIGGER trg_u3_cart_provider
BEFORE INSERT OR UPDATE OF provider_id, product_id ON tbd_cart_items
FOR EACH ROW EXECUTE FUNCTION u3_fn_validate_cart_provider();

-- Reglas de transición de estado del pedido.
DROP TRIGGER IF EXISTS trg_u3_order_status ON tb_orders;
CREATE TRIGGER trg_u3_order_status
BEFORE UPDATE OF status_string ON tb_orders
FOR EACH ROW EXECUTE FUNCTION u3_fn_guard_order_status();

-- Totales coherentes al crear/editar/eliminar partidas.
DROP TRIGGER IF EXISTS trg_u3_order_totals ON tbd_order_items;
CREATE TRIGGER trg_u3_order_totals
AFTER INSERT OR UPDATE OR DELETE ON tbd_order_items
FOR EACH ROW EXECUTE FUNCTION u3_fn_recalc_order_totals();

-- Marca de actualización de la tabla técnica de operaciones híbridas.
DROP TRIGGER IF EXISTS trg_u3_hybrid_touch ON tb_u3_hybrid_operations;
CREATE TRIGGER trg_u3_hybrid_touch
BEFORE UPDATE ON tb_u3_hybrid_operations
FOR EACH ROW EXECUTE FUNCTION u3_fn_hybrid_touch();

COMMENT ON TRIGGER trg_u3_audit_tb_users ON tb_users IS
  'Auditoría automática Fase G: CREATE/UPDATE/DELETE con actor y request_id.';
