-- Ejecutar tras la carga histórica y antes del seed, con psql -X -f.
\set ON_ERROR_STOP on
BEGIN;

CREATE TEMP TABLE u3_fk_report (
  child_table regclass,
  constraint_name name,
  parent_table regclass,
  orphan_count bigint
) ON COMMIT DROP;

DO $verify$
DECLARE
  fk record;
  join_condition text;
  nonnull_condition text;
  orphan_count bigint;
BEGIN
  FOR fk IN
    SELECT c.* FROM pg_constraint c
    JOIN pg_namespace n ON n.oid = c.connamespace
    WHERE n.nspname = 'public' AND c.contype = 'f'
  LOOP
    IF NOT fk.convalidated OR fk.confmatchtype <> 's' THEN
      RAISE EXCEPTION 'FK % no validada o con semántica MATCH inesperada', fk.conname;
    END IF;
    SELECT string_agg(format('p.%I = h.%I', parent.attname, child.attname), ' AND '),
           string_agg(format('h.%I IS NOT NULL', child.attname), ' AND ')
    INTO join_condition, nonnull_condition
    FROM unnest(fk.conkey, fk.confkey) AS keys(child_col, parent_col)
    JOIN pg_attribute child ON child.attrelid = fk.conrelid AND child.attnum = keys.child_col
    JOIN pg_attribute parent ON parent.attrelid = fk.confrelid AND parent.attnum = keys.parent_col;

    EXECUTE format(
      'SELECT count(*) FROM %s h WHERE %s AND NOT EXISTS (SELECT FROM %s p WHERE %s)',
      fk.conrelid::regclass, nonnull_condition, fk.confrelid::regclass, join_condition
    ) INTO orphan_count;
    INSERT INTO u3_fk_report VALUES (fk.conrelid, fk.conname, fk.confrelid, orphan_count);
  END LOOP;
END
$verify$;

SELECT * FROM u3_fk_report ORDER BY child_table::text, constraint_name;
SELECT count(*) AS foreign_keys,
       count(*) FILTER (WHERE orphan_count > 0) AS failing_foreign_keys,
       sum(orphan_count) AS orphans
FROM u3_fk_report;

DO $verify$
DECLARE
  identity_col record;
  max_id bigint;
  sequence_value bigint;
  sequence_called boolean;
  sequence_increment bigint;
BEGIN
  IF (SELECT count(*) FROM u3_fk_report) <> 39 OR
     EXISTS (SELECT FROM u3_fk_report WHERE orphan_count <> 0) THEN
    RAISE EXCEPTION 'Falló la validación de las 39 claves foráneas';
  END IF;
  IF current_setting('session_replication_role') <> 'origin' OR EXISTS (
    SELECT FROM pg_trigger t JOIN pg_class c ON c.oid = t.tgrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public' AND t.tgenabled NOT IN ('O', 'A')
  ) THEN
    RAISE EXCEPTION 'Hay triggers que no están activos para la operación normal';
  END IF;
  FOR identity_col IN
    SELECT table_name, column_name,
           pg_get_serial_sequence(format('%I.%I', table_schema, table_name), column_name)::regclass AS seq
    FROM information_schema.columns
    WHERE table_schema = 'public' AND is_identity = 'YES'
  LOOP
    EXECUTE format('SELECT max(%I) FROM public.%I', identity_col.column_name, identity_col.table_name)
      INTO max_id;
    EXECUTE format('SELECT last_value, is_called FROM %s', identity_col.seq)
      INTO sequence_value, sequence_called;
    SELECT seqincrement INTO sequence_increment FROM pg_sequence WHERE seqrelid = identity_col.seq;
    IF max_id IS NOT NULL
       AND sequence_value + (CASE WHEN sequence_called THEN sequence_increment ELSE 0 END) <= max_id THEN
      RAISE EXCEPTION 'Secuencia atrasada: %', identity_col.seq;
    END IF;
  END LOOP;
END
$verify$;

SELECT count(*) AS partidas,
       count(*) FILTER (WHERE subtotal IS DISTINCT FROM quantity * unit_price) AS subtotales_incorrectos
FROM public.tbd_order_items;

COMMIT;
