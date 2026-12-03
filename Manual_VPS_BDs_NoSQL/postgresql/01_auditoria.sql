\set ON_ERROR_STOP on
BEGIN READ ONLY;

SELECT current_database(), current_user, version();

SELECT format('SELECT %L AS tabla, count(*) AS filas FROM %I.%I',
              schemaname || '.' || tablename, schemaname, tablename)
FROM pg_tables
WHERE schemaname = 'public'
ORDER BY tablename \gexec

SELECT conrelid::regclass AS tabla, conname, pg_get_constraintdef(oid), convalidated
FROM pg_constraint
WHERE connamespace = 'public'::regnamespace
ORDER BY tabla, conname;

SELECT tablename, indexname, indexdef
FROM pg_indexes
WHERE schemaname = 'public'
ORDER BY tablename, indexname;

SELECT sequencename, start_value, last_value, increment_by
FROM pg_sequences WHERE schemaname = 'public' ORDER BY sequencename;

SELECT tgrelid::regclass AS tabla, tgname, tgenabled
FROM pg_trigger
WHERE NOT tgisinternal AND tgrelid IN (
  SELECT oid FROM pg_class WHERE relnamespace = 'public'::regnamespace
)
ORDER BY tabla, tgname;

COMMIT;
