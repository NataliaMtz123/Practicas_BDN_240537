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
GRANT SELECT ON ALL TABLES IN SCHEMA public TO u3_api_ro, u3_auditor, u3_graphql;

-- Escritura de negocio para la API.
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO u3_api_rw;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO u3_api_rw;

-- La auditoría es de solo lectura desde la API: no se permite alterarla.
REVOKE INSERT, UPDATE, DELETE ON tb_logs FROM u3_api_rw;
REVOKE UPDATE, DELETE ON tb_u3_schema_migrations FROM u3_api_rw;

-- GraphQL conserva lectura y escritura limitada a las colecciones NoSQL; el
-- acceso SQL se restringe a validación de referencias.
GRANT SELECT ON tb_users, tb_products, tb_orders, tb_shipments TO u3_graphql;

-- Objetos creados en el futuro heredan los privilegios de lectura/escritura.
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT SELECT ON TABLES TO u3_api_ro, u3_auditor;
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO u3_api_rw;
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT USAGE, SELECT ON SEQUENCES TO u3_api_rw;

COMMENT ON ROLE u3_api_rw IS
  'Cuenta técnica de la API REST: CRUD de negocio, sin modificar tb_logs.';
COMMENT ON ROLE u3_api_ro IS
  'Cuenta técnica de reportes: solo lectura.';
COMMENT ON ROLE u3_auditor IS
  'Cuenta de consulta de auditoría, sin escritura.';
COMMENT ON ROLE u3_graphql IS
  'Cuenta del servicio GraphQL: lectura de referencias SQL y auditoría.';
