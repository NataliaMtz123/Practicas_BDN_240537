-- ============================================================================
-- 003_functions.sql · Funciones de negocio, auditoría y mantenimiento
-- PostgreSQL 16 · base ecommerce_u3
--
-- Reglas de la Fase G:
--   * El contexto (actor, rol, request_id, IP) llega por set_config() dentro de
--     la misma transacción/conexión; nunca por el cuerpo de la petición.
--   * Las funciones de trigger no escriben en tb_logs cuando el origen ya es
--     tb_logs, evitando auditoría recursiva.
--   * Los estados before/after se redactan de forma recursiva.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ---------------------------------------------------------------------------
-- Contexto de petición. La API fija estos valores con set_config(..., true)
-- antes de ejecutar la consulta. Los valores por defecto son seguros.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION u3_fn_current_actor()
RETURNS integer
LANGUAGE sql
STABLE
AS $$
  SELECT NULLIF(current_setting('app.actor_id', true), '')::integer;
$$;

CREATE OR REPLACE FUNCTION u3_fn_current_role()
RETURNS text
LANGUAGE sql
STABLE
AS $$
  SELECT COALESCE(NULLIF(current_setting('app.actor_role', true), ''), 'not_registered');
$$;

CREATE OR REPLACE FUNCTION u3_fn_current_request()
RETURNS text
LANGUAGE sql
STABLE
AS $$
  SELECT NULLIF(current_setting('app.request_id', true), '');
$$;

-- ---------------------------------------------------------------------------
-- Redacción recursiva de datos sensibles antes de guardarlos en la bitácora.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION u3_fn_redact(p_value jsonb)
RETURNS jsonb
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT CASE jsonb_typeof(p_value)
    WHEN 'object' THEN (
      SELECT COALESCE(jsonb_object_agg(
        key,
        CASE
          WHEN lower(key) = ANY (ARRAY[
            'password', 'password_hash', 'legacy_password_md5', 'password_algo',
            'authorization', 'token', 'jwt', 'secret', 'api_key', 'card_number',
            'cvv', 'cvc', 'pin', 'provider_method_ref', 'provider_reference'
          ]) THEN to_jsonb('***'::text)
          ELSE u3_fn_redact(value)
        END
      ), '{}'::jsonb)
      FROM jsonb_each(p_value) AS e(key, value)
    )
    WHEN 'array' THEN (
      SELECT COALESCE(jsonb_agg(u3_fn_redact(value)), '[]'::jsonb)
      FROM jsonb_array_elements(p_value) AS a(value)
    )
    ELSE p_value
  END;
$$;

COMMENT ON FUNCTION u3_fn_redact(jsonb) IS
  'Elimina contraseñas, hashes, JWT, secretos y referencias de pago de los estados before/after.';

-- ---------------------------------------------------------------------------
-- Clave lógica del registro afectado, aun en tablas puente sin columna id.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION u3_fn_record_key(p_table text, p_after jsonb, p_before jsonb)
RETURNS text
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT CASE p_table
    WHEN 'tbd_products_categories' THEN
      concat_ws(':', COALESCE(p_after->>'category_id', p_before->>'category_id'),
                     COALESCE(p_after->>'product_id', p_before->>'product_id'))
    WHEN 'tbd_products_users_providers' THEN
      concat_ws(':', COALESCE(p_after->>'user_id', p_before->>'user_id'),
                     COALESCE(p_after->>'product_id', p_before->>'product_id'))
    WHEN 'tbd_users_wishlist_products' THEN
      concat_ws(':', COALESCE(p_after->>'user_id', p_before->>'user_id'),
                     COALESCE(p_after->>'product_id', p_before->>'product_id'))
    WHEN 'tbd_cart_items' THEN
      concat_ws(':', COALESCE(p_after->>'cart_id', p_before->>'cart_id'),
                     COALESCE(p_after->>'provider_id', p_before->>'provider_id'),
                     COALESCE(p_after->>'product_id', p_before->>'product_id'))
    ELSE
      COALESCE(p_after->>'id', p_before->>'id',
               p_after->>'person_id', p_before->>'person_id',
               p_after->>'event_id', p_before->>'event_id',
               md5(COALESCE(p_after, p_before)::text))
  END;
$$;

-- ---------------------------------------------------------------------------
-- Auditoría automática de cambios. Un trigger por tabla de negocio.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION u3_fn_audit()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_before  jsonb;
  v_after   jsonb;
  v_op      text;
  v_record  text;
  v_actor   integer := u3_fn_current_actor();
  v_role    text    := u3_fn_current_role();
  v_request text    := u3_fn_current_request();
BEGIN
  IF TG_TABLE_NAME IN (
    'tb_logs', 'tb_u3_schema_migrations', 'tb_u3_hybrid_operations', 'tb_u3_simulation_jobs'
  ) THEN
    RETURN NULL;
  END IF;

  IF TG_OP IN ('UPDATE', 'DELETE') THEN
    v_before := u3_fn_redact(to_jsonb(OLD));
  END IF;
  IF TG_OP IN ('INSERT', 'UPDATE') THEN
    v_after := u3_fn_redact(to_jsonb(NEW));
  END IF;

  v_op := CASE TG_OP
    WHEN 'INSERT' THEN 'CREATE'
    WHEN 'UPDATE' THEN 'UPDATE'
    WHEN 'DELETE' THEN 'DELETE'
    ELSE upper(TG_OP)
  END;

  v_record := u3_fn_record_key(TG_TABLE_NAME, v_after, v_before);

  INSERT INTO tb_logs (
    table_name, operation, db_users, description, operation_date, operation_status,
    request_id, actor_id, actor_role, occurred_at, ip, engine, resource, record_id,
    method, endpoint, before_state, after_state, outcome, source
  ) VALUES (
    TG_TABLE_NAME, v_op, current_user,
    format('Cambio %s automático en %s', TG_OP, TG_TABLE_NAME),
    now(), true,
    v_request, v_actor, v_role, now(),
    NULLIF(current_setting('app.client_ip', true), '')::inet,
    'postgresql', TG_TABLE_NAME, v_record,
    NULL, NULL, v_before, v_after, 'SUCCESS', 'trigger'
  );

  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END;
$$;

COMMENT ON FUNCTION u3_fn_audit() IS
  'Registra INSERT/UPDATE/DELETE en tb_logs con actor, rol, request_id y estados redactados.';

-- ---------------------------------------------------------------------------
-- Actualización automática de last_update (sustituye ON UPDATE CURRENT_TIMESTAMP).
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION u3_fn_touch_last_update()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.last_update := now();
  RETURN NEW;
END;
$$;

-- ---------------------------------------------------------------------------
-- Integridad de tbd_cart_items: el proveedor debe ofrecer el producto.
-- Reemplaza las FK inválidas del respaldo MySQL.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION u3_fn_validate_cart_provider()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM tbd_products_users_providers p
    WHERE p.user_id = NEW.provider_id
      AND p.product_id = NEW.product_id
      AND p.status = true
  ) THEN
    RAISE EXCEPTION
      'El proveedor % no ofrece el producto % en tbd_products_users_providers',
      NEW.provider_id, NEW.product_id
      USING ERRCODE = '23503';
  END IF;
  RETURN NEW;
END;
$$;

-- ---------------------------------------------------------------------------
-- Totales del pedido a partir de sus partidas.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION u3_fn_recalc_order_totals()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  v_order_id integer := COALESCE(NEW.buyer_order_id, OLD.buyer_order_id);
  v_items    integer;
  v_subtotal numeric(14,2);
BEGIN
  SELECT count(*), COALESCE(sum(subtotal), 0)
    INTO v_items, v_subtotal
  FROM tbd_order_items
  WHERE buyer_order_id = v_order_id;

  UPDATE tb_orders
     SET total_products = v_items,
         subtotal       = v_subtotal,
         total_cost     = v_subtotal + shipping_cost,
         last_update    = now()
   WHERE id = v_order_id;

  RETURN NULL;
END;
$$;

-- ---------------------------------------------------------------------------
-- Transiciones de estado del pedido (regla de negocio, Fase D).
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION u3_fn_guard_order_status()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.status_string IS DISTINCT FROM OLD.status_string THEN
    IF NOT (
      (OLD.status_string = 'Registered' AND NEW.status_string IN ('Payed', 'Canceled', 'Attended')) OR
      (OLD.status_string = 'Payed'      AND NEW.status_string IN ('Sended', 'Canceled', 'Devolved')) OR
      (OLD.status_string = 'Sended'     AND NEW.status_string IN ('Delivered', 'Devolved')) OR
      (OLD.status_string = 'Delivered'  AND NEW.status_string IN ('Devolved', 'Attended')) OR
      (OLD.status_string = 'Attended'   AND NEW.status_string IN ('Payed', 'Canceled')) OR
      (OLD.status_string = 'Devolved'   AND NEW.status_string = 'Attended')
    ) THEN
      RAISE EXCEPTION 'Transición de pedido no permitida: % -> %',
        OLD.status_string, NEW.status_string
        USING ERRCODE = '23514';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

-- ---------------------------------------------------------------------------
-- Marca de actualización de operaciones híbridas.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION u3_fn_hybrid_touch()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

-- ---------------------------------------------------------------------------
-- Migración controlada de credencial MD5 a bcrypt (primer login exitoso).
-- Se ejecuta dentro de una transacción verificada por el servicio de auth.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION u3_sp_upgrade_legacy_password(
  p_user_id integer,
  p_password_hash text,
  p_algo text DEFAULT 'bcrypt'
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  UPDATE tb_users
     SET legacy_password_md5 = NULL,
         password_hash       = p_password_hash,
         password_algo       = p_algo,
         token_version       = token_version + 1,
         last_update         = now()
   WHERE id = p_user_id
     AND legacy_password_md5 IS NOT NULL;
  RETURN FOUND;
END;
$$;

COMMENT ON FUNCTION u3_sp_upgrade_legacy_password(integer, text, text) IS
  'Reemplaza el MD5 heredado por bcrypt/Argon2id. Idempotente: solo actúa si aún existe el hash heredado.';
