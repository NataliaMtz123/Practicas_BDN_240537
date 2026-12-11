"use strict";

const {
  assert, crypto, fs, projectPath, readText, readJson, listFiles, textBetweenAnchors
} = require("./helpers");

const MIGRATIONS = [
  "001_types.sql", "002_tables.sql", "003_functions.sql", "004_triggers.sql",
  "005_views.sql", "006_procedures.sql", "008_seed_demo.sql", "009_validation.sql"
];

const BUSINESS_TABLES = [
  "tb_users", "tb_people", "tbc_categories", "tb_products", "tbc_payment_methods_types",
  "tb_payment_methods", "tb_user_addresses", "tb_orders", "tb_carts",
  "tbd_products_categories", "tbd_products_users_providers", "tbd_users_wishlist_products",
  "tbd_cart_items", "tbd_order_items", "tbd_address_components", "tb_shipments",
  "tb_order_cancellations", "tbd_cancellation_items", "tb_returns", "tbd_return_items",
  "tb_payments", "tb_refunds", "tb_payment_transaction", "tbd_user_payment_methods", "tb_logs"
];

const TECHNICAL_TABLES = ["tb_u3_schema_migrations", "tb_u3_hybrid_operations", "tb_u3_simulation_jobs"];

function migrationText(name) {
  return readText("sql/migrations", name);
}

/** Elimina comentarios para no confundir documentación con sintaxis ejecutable. */
function stripSqlComments(text) {
  return text
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/^\s*--.*$/gm, "");
}

module.exports = {
  suite: "05 · Artefactos PostgreSQL y migración",
  tests: {
    "las migraciones están completas y ordenadas": () => {
      const files = fs.readdirSync(projectPath("sql/migrations")).filter((name) => name.endsWith(".sql")).sort();
      assert.deepEqual(files, MIGRATIONS);
      for (const name of files) {
        const text = migrationText(name);
        const code = stripSqlComments(text);
        assert.ok(text.length > 200, `${name} es sospechosamente pequeño`);
        assert.ok(!code.includes("`"), `${name} contiene backticks de MySQL`);
        assert.ok(!/ENGINE\s*=|AUTO_INCREMENT|UNSIGNED/i.test(code), `${name} contiene sintaxis MySQL`);
        assert.ok(!/\bTRUNCATE\b/i.test(code), `${name} contiene TRUNCATE`);
        assert.ok(!/DROP\s+(TABLE|DATABASE|SCHEMA)\b/i.test(code), `${name} contiene DROP destructivo`);
      }
    },

    "002 crea las 25 tablas de negocio y 3 tablas técnicas justificadas": () => {
      const text = migrationText("002_tables.sql");
      const created = [...text.matchAll(/CREATE TABLE IF NOT EXISTS\s+(\w+)/g)].map((match) => match[1]);
      assert.equal(created.length, 28, `Se esperaban 28 tablas, hay ${created.length}`);
      for (const table of BUSINESS_TABLES) assert.ok(created.includes(table), `Falta ${table}`);
      for (const table of TECHNICAL_TABLES) assert.ok(created.includes(table), `Falta ${table}`);
      assert.equal(new Set(created).size, 28);
      assert.match(text, /tb_u3_hybrid_operations/);
      assert.match(text, /No es una tabla de negocio/);
      assert.match(text, /tb_u3_simulation_jobs/);
    },

    "la identidad conserva MD5 legado y agrega hash seguro": () => {
      const text = migrationText("002_tables.sql");
      assert.match(text, /legacy_password_md5\s+varchar\(64\)/);
      assert.match(text, /password_hash\s+varchar\(255\)/);
      assert.match(text, /CHECK \(password_hash IS NOT NULL OR legacy_password_md5 IS NOT NULL\)/);
      assert.match(text, /token_version/);
      assert.match(text, /failed_login_attempts/);
      assert.match(text, /locked_until/);
      assert.match(text, /role_changed_at/);
      const types = migrationText("001_types.sql");
      assert.match(types, /u3_business_role AS ENUM\s*\('superadmin', 'admin', 'seller', 'buyer', 'support', 'common'\)/);
      assert.ok(!types.includes("'not_registered'"), "not_registered no debe ser rol autenticado en la BD");
    },

    "las columnas híbridas e idempotencia existen en tb_orders": () => {
      const text = migrationText("002_tables.sql");
      for (const column of ["idempotency_key", "request_id", "hybrid_status", "tracking_document_id"]) {
        assert.match(text, new RegExp(`\\b${column}\\b`), `Falta ${column}`);
      }
      assert.match(text, /UNIQUE INDEX[^;]*tb_orders[^;]*idempotency_key/i);
      assert.match(text, /WHERE idempotency_key IS NOT NULL/);
      assert.match(migrationText("001_types.sql"),
        /u3_hybrid_status AS ENUM \('PENDING', 'SYNCED', 'FAILED', 'COMPENSATED'\)/);
    },

    "tb_logs recibe los campos lógicos de auditoría correlacionada": () => {
      const text = migrationText("002_tables.sql");
      const start = text.indexOf("CREATE TABLE IF NOT EXISTS tb_logs");
      assert.ok(start > 0);
      const block = text.slice(start, text.indexOf(");", start));
      for (const column of ["request_id", "job_id", "actor_id", "actor_role", "engine", "resource",
        "record_id", "method", "endpoint", "before_state", "after_state", "outcome",
        "http_status", "source", "duration_ms"]) {
        assert.ok(block.includes(column), `tb_logs sin ${column}`);
      }
      assert.match(block, /before_state\s+jsonb/);
      assert.match(block, /outcome\s+u3_audit_outcome/);
    },

    "004 sustituye los 72 triggers MySQL por auditoría genérica sin tocar tb_logs": () => {
      const text = migrationText("004_triggers.sql");
      const auditList = textBetweenAnchors(text, "v_tables text[] := ARRAY[", "]");
      assert.ok(auditList.length > 100, "No se encontró la lista de tablas auditadas");
      assert.ok(!auditList.includes("tb_logs"), "La auditoría no debe dispararse sobre tb_logs");
      assert.match(auditList, /tb_users/);
      assert.match(auditList, /tbd_order_items/);
      assert.match(text, /CREATE TRIGGER %I AFTER INSERT OR UPDATE OR DELETE ON %I/);
      assert.match(text, /EXECUTE FUNCTION u3_fn_audit\(\)/);
      assert.match(text, /trg_u3_cart_provider/);
      assert.match(text, /trg_u3_order_status/);
      assert.match(text, /trg_u3_order_totals/);
      assert.match(text, /No se crea ningún trigger sobre tb_logs/);
      const functions = migrationText("003_functions.sql");
      assert.match(functions, /CREATE OR REPLACE FUNCTION u3_fn_audit\(\)/);
      assert.match(functions, /current_setting\('app\.actor_id'/);
      assert.match(functions, /current_setting\('app\.request_id'/);
      assert.match(functions, /u3_fn_redact/);
      assert.match(functions, /password/);
      assert.match(functions, /CREATE OR REPLACE FUNCTION u3_sp_upgrade_legacy_password/);
    },

    "003 define las reglas de integridad y contraseña legada": () => {
      const text = migrationText("003_functions.sql");
      for (const fn of ["u3_fn_current_actor", "u3_fn_current_role", "u3_fn_current_request",
        "u3_fn_redact", "u3_fn_record_key", "u3_fn_audit", "u3_fn_touch_last_update",
        "u3_fn_validate_cart_provider", "u3_fn_recalc_order_totals", "u3_fn_guard_order_status",
        "u3_fn_hybrid_touch", "u3_sp_upgrade_legacy_password"]) {
        assert.match(text, new RegExp(`CREATE OR REPLACE FUNCTION ${fn}`), `Falta ${fn}`);
      }
      assert.match(text, /legacy_password_md5\s*=\s*NULL/);
      assert.match(text, /password_hash\s*=\s*p_password_hash/);
      assert.match(text, /token_version\s*=\s*token_version\s*\+\s*1/);
    },

    "005 reconstruye 31 vistas incluyendo las cinco de la práctica 04": () => {
      const text = migrationText("005_views.sql");
      const names = [...text.matchAll(/CREATE OR REPLACE VIEW\s+(\w+)/g)].map((match) => match[1]);
      assert.equal(names.length, 31, `Se esperaban 31 vistas, hay ${names.length}`);
      assert.equal(new Set(names).size, 31);
      for (let i = 1; i <= 5; i += 1) assert.ok(names.includes(`vw_practica04_caso_${i}`), `Falta caso ${i}`);
      assert.ok(names.includes("vw_analisis_usuarios_demografico"));
      assert.ok(names.includes("vw_total_products_by_category"));
      // El respaldo MySQL ya nombraba en español tres vistas de trazabilidad;
      // se conservan esos nombres para no romper artefactos de la Unidad 2.
      const aliases = {
        tb_users: "usuarios",
        tbc_categories: "categorias",
        tb_products: "productos"
      };
      for (const table of BUSINESS_TABLES.filter((name) => name !== "tb_logs")) {
        const base = aliases[table] || table.replace(/^tbd?_/, "").replace(/^tbc_/, "");
        assert.ok(names.includes(`vw_trazabilidad_${base}`),
          `Sin vista de trazabilidad para ${table} (se esperaba vw_trazabilidad_${base})`);
      }
    },

    "006 conserva los procedimientos requeridos por la API": () => {
      const text = migrationText("006_procedures.sql");
      for (const procedure of ["sp_registrar_usuario", "sp_soft_delete_user",
        "sp_insertar_usuarios_masivo", "sp_reset_identities"]) {
        assert.match(text, new RegExp(`CREATE OR REPLACE PROCEDURE ${procedure}`), `Falta ${procedure}`);
      }
      // La transacción la controla el runner/servicio; los procedimientos no
      // deben confirmar ni revertir transacciones ajenas.
      assert.ok(!/\bCOMMIT\b/i.test(text), "El procedimiento no debe confirmar transacciones externas");
      assert.ok(!/\bROLLBACK\b/i.test(text), "El procedimiento no debe revertir transacciones externas");
    },

    "008 siembra los seis roles autenticados con bcrypt y sin MD5 ni contraseña fija": () => {
      const text = migrationText("008_seed_demo.sql");
      assert.match(text, /superadmin@demo\.local/);
      assert.match(text, /admin@demo\.local/);
      assert.match(text, /seller1@demo\.local/);
      assert.match(text, /seller2@demo\.local/);
      assert.match(text, /buyer1@demo\.local/);
      assert.match(text, /buyer2@demo\.local/);
      assert.match(text, /support@demo\.local/);
      assert.match(text, /common@demo\.local/);
      assert.match(text, /current_setting\('app\.seed_demo_password', true\)/);
      assert.match(text, /crypt\(v_demo_password, gen_salt\('bf', 12\)\)/);
      assert.ok(!text.includes("Demo#2026"), "008_seed_demo.sql no debe fijar contraseña en texto plano");
      assert.match(text, /password_algo/);
      assert.ok(!/INSERT INTO tb_users[^;]*legacy_password_md5/s.test(text), "El seed no debe fabricar MD5");
      assert.match(text, /ON CONFLICT \(email\) DO NOTHING/);
    },

    "009 valida los 25 conteos, roles, órdenes y referencias huérfanas": () => {
      const text = migrationText("009_validation.sql");
      const unions = (text.match(/UNION ALL SELECT/g) || []).length;
      assert.equal(unions + 1, 25, "El inventario debe cubrir las 25 tablas");
      for (const table of BUSINESS_TABLES) assert.ok(text.includes(`'${table}'`), `Falta ${table} en validación`);
      assert.match(text, /GROUP BY role/);
      assert.match(text, /huerfanos/);
      assert.match(text, /vistas_u3/);
      assert.match(text, /triggers_auditoria/);
      assert.match(text, /idempotency_key/);
    },

    "010 define cuentas técnicas de mínimo privilegio": () => {
      const text = readText("sql/roles/010_db_roles.sql");
      for (const role of ["u3_api_rw", "u3_api_ro", "u3_auditor", "u3_graphql"]) {
        assert.match(text, new RegExp(`CREATE ROLE ${role} NOLOGIN`), `Falta ${role}`);
      }
      assert.match(text, /REVOKE INSERT, UPDATE, DELETE ON tb_logs FROM u3_api_rw/);
      assert.match(text, /GRANT INSERT \(\s*event_id, table_name, operation/);
      assert.match(text, /sin actualizar ni borrar el historial/);
      assert.match(text, /REVOKE INSERT, UPDATE, DELETE ON tb_u3_schema_migrations FROM u3_api_rw/);
      assert.match(text, /REVOKE SELECT ON ALL TABLES IN SCHEMA public FROM u3_auditor, u3_graphql/);
      assert.match(text, /GRANT SELECT \(id, email, nickname, role, status, token_version\) ON public\.tb_users TO u3_graphql/);
      assert.ok(!/password\s+'/i.test(text), "No debe contener contraseñas en claro");
    },

    "el runner aplica transacciones y verifica checksums": () => {
      const text = readText("scripts/migracion/run_migrations.js");
      assert.match(text, /BEGIN/);
      assert.match(text, /COMMIT/);
      assert.match(text, /ROLLBACK/);
      assert.match(text, /sha256/);
      assert.match(text, /tb_u3_schema_migrations/);
      assert.match(text, /checksum/);
      assert.match(text, /Las migraciones no se reescriben|ya fue aplicada|cambió/);
      assert.match(text, /--seed/);
      assert.match(text, /--validate/);
    },

    "el manifiesto coincide con el respaldo original y los 231,447 registros": () => {
      const manifest = readJson("Backups/Base_Final_PostgreSQL.manifest.json");
      const raw = fs.readFileSync(projectPath("Backups/Base_Final.sql"));
      const hash = crypto.createHash("sha256").update(raw).digest("hex");
      assert.equal(manifest.source_sha256, hash, "El hash del respaldo no coincide");
      assert.equal(manifest.source_bytes, raw.length);
      assert.equal(manifest.total_rows, 231447);
      assert.equal(Object.keys(manifest.tables).length, 25);
      const sum = Object.values(manifest.tables).reduce((total, value) => total + value, 0);
      assert.equal(sum, 231447);
      assert.equal(manifest.tables.tb_users, 10233);
      assert.equal(manifest.tables.tb_products, 15046);
      assert.equal(manifest.tables.tb_logs, 159886);
      assert.equal(manifest.tables.tbd_order_items, 22);
    },

    "el esquema exportado contiene las 28 tablas, 31 vistas y funciones": () => {
      const text = readText("Backups/Base_Final_PostgreSQL.schema.sql");
      assert.match(text, /Base_Final_PostgreSQL\.schema\.sql/);
      assert.match(text, /sha256=6698d3c19346d3e117e17aae81978afbdf2da2c1d1da786ff5a1dd9132ceb73d/);
      assert.equal((text.match(/CREATE TABLE IF NOT EXISTS/g) || []).length, 28);
      assert.equal((text.match(/CREATE OR REPLACE VIEW/g) || []).length, 31);
      assert.equal((text.match(/CREATE OR REPLACE FUNCTION/g) || []).length, 12);
      assert.equal((text.match(/CREATE OR REPLACE PROCEDURE/g) || []).length, 4);
      assert.ok(!text.includes("session_replication_role"), "El esquema no debe desactivar triggers");
      for (const table of BUSINESS_TABLES) assert.ok(text.includes(`CREATE TABLE IF NOT EXISTS ${table}`), table);
    },

    "los datos masivos quedan fuera de Git": () => {
      assert.ok(fs.existsSync(projectPath("Backups/Base_Final_PostgreSQL.data.sql")));
      const size = fs.statSync(projectPath("Backups/Base_Final_PostgreSQL.data.sql")).size;
      assert.ok(size > 40_000_000, `El archivo de datos mide ${size}`);
      const gitignore = fs.existsSync(projectPath(".gitignore")) ? readText(".gitignore") : "";
      assert.match(gitignore, /Base_Final_PostgreSQL\.data\.sql/);
      assert.match(gitignore, /Base_Final_PostgreSQL\.sql/);
      assert.match(gitignore, /node_modules/);
      assert.match(gitignore, /\.env/);
    },

    "el convertidor deja rastro de la desactivación controlada de FK/triggers": () => {
      const text = readText("scripts/migracion/convert_mysql_dump.py");
      assert.match(text, /session_replication_role = replica/);
      // PostgreSQL acepta tanto DEFAULT como origin para restaurar el valor.
      assert.match(text, /SET session_replication_role = (DEFAULT|origin)/);
      assert.match(text, /sha256/);
      assert.match(text, /manifest/);
      assert.match(text, /NO se versiona/);
    },

    "no se versionan los archivos pesados ni secretos del proyecto": () => {
      const ignored = readText(".gitignore");
      for (const pattern of ["Backups/Base_Final.sql", "node_modules/", ".env", "*.data.sql", "*.log", "tests/.artifacts/", "logs/"]) {
        assert.ok(ignored.includes(pattern), `Falta ${pattern} en .gitignore`);
      }
    }
  }
};
