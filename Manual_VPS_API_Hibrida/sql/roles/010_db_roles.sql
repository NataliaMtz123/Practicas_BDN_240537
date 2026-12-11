-- ============================================================================
-- 010_db_roles.sql · Cuentas técnicas PostgreSQL de mínimo privilegio
--
-- Los siete roles de negocio (superadmin, admin, seller, buyer, support,
-- common, not_registered) viven en la aplicación y en tb_users.role. No se
-- confunden con las cuentas técnicas del motor.
--
-- Este script se ejecuta una sola vez como superusuario y crea roles NOLOGIN;
-- el DBA asigna contraseña y LOGIN por canal seguro (nunca en Git).
-- ============================================================================

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'u3_api_rw') THEN
    CREATE ROLE u3_api_rw NOLOGIN;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'u3_api_ro') THEN
    CREATE ROLE u3_api_ro NOLOGIN;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'u3_auditor') THEN
    CREATE ROLE u3_auditor NOLOGIN;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'u3_graphql') THEN
    CREATE ROLE u3_graphql NOLOGIN;
  END IF;
END $$;

GRANT CONNECT ON DATABASE ecommerce_u3 TO u3_api_rw, u3_api_ro, u3_auditor, u3_graphql;
GRANT USAGE ON SCHEMA public TO u3_api_rw, u3_api_ro, u3_auditor, u3_graphql;

-- Lectura general para los servicios.
GRANT SELECT ON ALL TABLES IN SCHEMA public TO u3_api_ro;
REVOKE SELECT ON ALL TABLES IN SCHEMA public FROM u3_auditor, u3_graphql;
GRANT SELECT ON public.tb_logs TO u3_auditor;

-- Escritura de negocio para la API.
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO u3_api_rw;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO u3_api_rw;

-- La cuenta de API solo puede agregar eventos con columnas autorizadas;
-- no puede actualizar ni borrar el historial existente.
REVOKE INSERT, UPDATE, DELETE ON tb_logs FROM u3_api_rw;
REVOKE INSERT, UPDATE, DELETE ON tb_u3_schema_migrations FROM u3_api_rw;
GRANT INSERT (
  event_id, table_name, operation, db_users, description, operation_status, request_id,
  job_id, actor_id, actor_role, occurred_at, ip, engine, resource, record_id,
  method, endpoint, before_state, after_state, outcome, http_status, source, duration_ms
) ON public.tb_logs TO u3_api_rw;
ALTER FUNCTION public.u3_fn_audit() SECURITY DEFINER;
ALTER FUNCTION public.u3_fn_audit() SET search_path TO pg_catalog, public, pg_temp;
REVOKE EXECUTE ON FUNCTION public.u3_fn_audit() FROM PUBLIC;

-- GraphQL conserva lectura y escritura limitada a las colecciones NoSQL; el
-- acceso SQL se restringe a validación de referencias.
GRANT SELECT (id, email, nickname, role, status, token_version) ON public.tb_users TO u3_graphql;
GRANT SELECT (id, sku, name, status) ON public.tb_products TO u3_graphql;
GRANT SELECT (id, user_id, status, status_string, fulfillment_status) ON public.tb_orders TO u3_graphql;
GRANT SELECT (buyer_order_id, product_id, provider_id) ON public.tbd_order_items TO u3_graphql;
GRANT SELECT (user_id, product_id, status, type_ownership) ON public.tbd_products_users_providers TO u3_graphql;

-- Objetos creados en el futuro heredan los privilegios de lectura/escritura.
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE SELECT ON TABLES FROM u3_auditor;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE SELECT, INSERT, UPDATE, DELETE ON TABLES FROM u3_api_rw;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE USAGE, SELECT ON SEQUENCES FROM u3_api_rw;

COMMENT ON ROLE u3_api_rw IS
  'Cuenta técnica REST: escritura de negocio y solo inserción autorizada de eventos en tb_logs; sin actualizar ni borrar el historial.';
COMMENT ON ROLE u3_api_ro IS
  'Cuenta técnica de reportes: solo lectura.';
COMMENT ON ROLE u3_auditor IS
  'Cuenta de consulta de auditoría, sin escritura.';
COMMENT ON ROLE u3_graphql IS
  'Cuenta del servicio GraphQL: lectura de referencias SQL y auditoría.';
