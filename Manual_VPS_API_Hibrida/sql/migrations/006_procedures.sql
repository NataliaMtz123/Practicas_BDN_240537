-- ============================================================================
-- 006_procedures.sql · Procedimientos almacenados adaptados
--
-- Se conservan equivalentes de los procedimientos MySQL:
--   sp_registrar_usuario, sp_insertar_usuarios_masivo, sp_soft_delete_user
-- y se agrega sp_reset_identities para sincronizar secuencias tras restaurar
-- un respaldo con IDs explícitos.
-- ============================================================================

CREATE OR REPLACE PROCEDURE sp_registrar_usuario(
  IN  p_email        varchar,
  IN  p_nickname     varchar,
  IN  p_password_hash varchar,
  IN  p_role         u3_business_role DEFAULT 'common',
  IN  p_given_names  varchar DEFAULT NULL,
  IN  p_family_names varchar DEFAULT NULL,
  IN  p_phone        varchar DEFAULT NULL,
  IN  p_country_code char(2) DEFAULT 'MX',
  INOUT p_user_id    integer DEFAULT NULL
)
LANGUAGE plpgsql
AS $$
DECLARE
  v_person_id bigint;
BEGIN
  IF p_role NOT IN ('superadmin', 'admin', 'seller', 'buyer', 'support', 'common') THEN
    RAISE EXCEPTION 'Rol no permitido: %', p_role USING ERRCODE = '22023';
  END IF;
  IF p_email IS NULL OR position('@' IN p_email) < 2 THEN
    RAISE EXCEPTION 'Correo inválido' USING ERRCODE = '22023';
  END IF;
  IF p_password_hash IS NULL OR length(p_password_hash) < 20 THEN
    RAISE EXCEPTION 'Se requiere un hash seguro de contraseña' USING ERRCODE = '22023';
  END IF;

  INSERT INTO tb_users (email, nickname, password_hash, password_algo, role)
  VALUES (lower(p_email), p_nickname, p_password_hash, 'bcrypt', p_role)
  RETURNING id INTO p_user_id;

  IF p_given_names IS NOT NULL THEN
    INSERT INTO tb_people (user_id, given_names, family_names, phone, country_code)
    VALUES (p_user_id, p_given_names, p_family_names, p_phone, p_country_code)
    RETURNING person_id INTO v_person_id;
  END IF;
END;
$$;

COMMENT ON PROCEDURE sp_registrar_usuario(varchar, varchar, varchar, u3_business_role, varchar, varchar, varchar, char, integer) IS
  'Alta transaccional de usuario y persona. El rol lo valida la capa autorizada, nunca el registro público.';

CREATE OR REPLACE PROCEDURE sp_soft_delete_user(
  IN p_user_id integer,
  OUT p_affected integer
)
LANGUAGE plpgsql
AS $$
BEGIN
  UPDATE tb_users
     SET status = false,
         token_version = token_version + 1,
         last_update = now()
   WHERE id = p_user_id;
  GET DIAGNOSTICS p_affected = ROW_COUNT;
END;
$$;

COMMENT ON PROCEDURE sp_soft_delete_user(integer, integer) IS
  'Baja lógica. Invalida los JWT emitidos incrementando token_version.';

CREATE OR REPLACE PROCEDURE sp_insertar_usuarios_masivo(
  IN  p_cantidad integer,
  IN  p_prefijo  varchar DEFAULT 'sim',
  IN  p_role     u3_business_role DEFAULT 'common',
  INOUT p_creados integer DEFAULT 0
)
LANGUAGE plpgsql
AS $$
DECLARE
  v_hash text := crypt('Simulacion#' || gen_random_uuid()::text, gen_salt('bf', 10));
BEGIN
  IF p_cantidad < 1 OR p_cantidad > 5000 THEN
    RAISE EXCEPTION 'Cantidad fuera de rango (1..5000)' USING ERRCODE = '22023';
  END IF;
  IF p_role NOT IN ('common', 'buyer', 'seller', 'support') THEN
    RAISE EXCEPTION 'El procedimiento masivo solo crea roles no administrativos' USING ERRCODE = '22023';
  END IF;

  WITH nuevos AS (
    INSERT INTO tb_users (email, nickname, password_hash, password_algo, role)
    SELECT lower(p_prefijo || '_' || g || '_' || substr(md5(random()::text), 1, 8) || '@sim.local'),
           p_prefijo || '_' || g || '_' || substr(md5(random()::text), 1, 6),
           v_hash, 'bcrypt', p_role
    FROM generate_series(1, p_cantidad) AS g
    ON CONFLICT DO NOTHING
    RETURNING id
  )
  SELECT count(*) INTO p_creados FROM nuevos;
END;
$$;

COMMENT ON PROCEDURE sp_insertar_usuarios_masivo(integer, varchar, u3_business_role, integer) IS
  'Genera usuarios sintéticos por lotes con contraseña aleatoria no recuperable.';

CREATE OR REPLACE PROCEDURE sp_reset_identities()
LANGUAGE plpgsql
AS $$
DECLARE
  v_record record;
  v_seq text;
BEGIN
  FOR v_record IN
    SELECT c.table_name, c.column_name
    FROM information_schema.columns c
    WHERE c.table_schema = 'public'
      AND c.is_identity = 'YES'
  LOOP
    v_seq := pg_get_serial_sequence('public.' || quote_ident(v_record.table_name),
                                    v_record.column_name);
    IF v_seq IS NOT NULL THEN
      EXECUTE format(
        'SELECT setval(%L, GREATEST(COALESCE((SELECT max(%I) FROM %I), 1), 1),
                (SELECT max(%I) IS NOT NULL FROM %I))',
        v_seq, v_record.column_name, v_record.table_name,
        v_record.column_name, v_record.table_name
      );
    END IF;
  END LOOP;
END;
$$;

COMMENT ON PROCEDURE sp_reset_identities() IS
  'Sincroniza todas las secuencias identity después de una restauración con IDs explícitos.';
