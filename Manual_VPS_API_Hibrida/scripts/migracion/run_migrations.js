#!/usr/bin/env node
"use strict";

/**
 * Ejecutor reproducible de migraciones PostgreSQL.
 *
 * Uso:
 *   node scripts/migracion/run_migrations.js
 *   node scripts/migracion/run_migrations.js --seed
 *   node scripts/migracion/run_migrations.js --seed --validate
 *
 * Cada archivo se aplica en una transacción y se registra en
 * tb_u3_schema_migrations con su SHA-256. Si el archivo cambia después de
 * aplicado, el script se detiene: las migraciones no se reescriben.
 */

const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const { Client } = require("pg");
require("dotenv").config({ path: path.resolve(__dirname, "../../.env") });

const ROOT = path.resolve(__dirname, "../../sql/migrations");
const args = new Set(process.argv.slice(2));
const includeSeed = args.has("--seed");
const includeValidation = args.has("--validate");
const only = process.argv.find((a) => a.startsWith("--only="))?.split("=")[1];
const seedFile = "008_seed_demo.sql";
const validationFile = "009_validation.sql";
const academics = ["superadmin", "admin", "seller1", "seller2", "buyer1", "buyer2", "support", "common"];
const academicEmails = new RegExp(`'(${academics.join("|")})@demo\\.local'`, "g");

function files() {
  const all = fs.readdirSync(ROOT)
    .filter((f) => f.endsWith(".sql"))
    .sort();
  return all.filter((f) => {
    if (only) return f.startsWith(only);
    const n = Number(f.slice(0, 3));
    if (n <= 6) return true;
    if (n === 8) return includeSeed;
    if (n === 9) return includeValidation;
    return false;
  });
}

function checksum(text) {
  return crypto.createHash("sha256").update(text).digest("hex");
}

async function main() {
  const client = new Client({
    connectionString: process.env.DATABASE_URL || undefined,
    host: process.env.PGHOST || "127.0.0.1",
    port: Number(process.env.PGPORT || 5432),
    user: process.env.PGUSER || "postgres",
    password: process.env.PGPASSWORD || undefined,
    database: process.env.PGDATABASE || "ecommerce_u3",
    ssl: process.env.PGSSL === "true" ? { rejectUnauthorized: false } : undefined
  });

  await client.connect();
  await client.query(`
    CREATE TABLE IF NOT EXISTS tb_u3_schema_migrations (
      version    varchar(120) PRIMARY KEY,
      checksum   varchar(64) NOT NULL,
      applied_at timestamptz NOT NULL DEFAULT now()
    )
  `);

  const list = files();
  if (!list.length) {
    console.log("No hay migraciones que aplicar.");
    return;
  }

  for (const file of list) {
    const source = fs.readFileSync(path.join(ROOT, file), "utf8");
    let sql = source;
    if (file === seedFile) {
      // El seed anterior ya está registrado en instalaciones existentes.
      const applied = await client.query(
        "SELECT checksum FROM tb_u3_schema_migrations WHERE version = $1", [seedFile]
      );
      if (applied.rows.length) {
        if (applied.rows[0].checksum !== checksum(source)) {
          throw new Error(`La migración histórica ${seedFile} cambió después de aplicarse.`);
        }
        console.log(`= ${seedFile} ya aplicada`);
        continue;
      }
      sql = source.replace(academicEmails, "'$1@xicode.com'");
    } else if (file === validationFile) {
      const emails = academics.map((name) => `'${name}@xicode.com'`).join(", ");
      sql = source.replace("WHERE email LIKE '%@demo.local'", `WHERE email IN (${emails})`);
    }
    const version = file === seedFile || file === validationFile ? file.replace(".sql", "_xicode.sql") : file;
    const hash = checksum(sql);
    const { rows } = await client.query(
      "SELECT checksum FROM tb_u3_schema_migrations WHERE version = $1",
      [version]
    );
    if (rows.length) {
      if (rows[0].checksum !== hash) {
        throw new Error(`La migración ${version} cambió después de aplicarse. Cree una migración nueva.`);
      }
      console.log(`= ${version} ya aplicada`);
      continue;
    }

    console.log(`> aplicando ${version}`);
    await client.query("BEGIN");
    try {
      if (file === seedFile) {
        const seedPassword = String(process.env.SEED_DEMO_PASSWORD || "").trim();
        if (!seedPassword || seedPassword.length < 8) {
          throw new Error("Defina SEED_DEMO_PASSWORD (>= 8 caracteres) antes de ejecutar --seed.");
        }
        if (process.env.NODE_ENV === "production" && process.env.ALLOW_DEMO_SEED !== "true") {
          throw new Error("El seed de demostración está bloqueado en NODE_ENV=production salvo ALLOW_DEMO_SEED=true.");
        }
        await client.query("SELECT set_config('app.seed_demo_password', $1, true)", [seedPassword]);
      }
      await client.query(sql);
      await client.query(
        "INSERT INTO tb_u3_schema_migrations (version, checksum) VALUES ($1, $2)",
        [version, hash]
      );
      await client.query("COMMIT");
      console.log(`✓ ${version}`);
    } catch (error) {
      await client.query("ROLLBACK");
      console.error(`✗ ${version}: ${error.message}`);
      throw error;
    }
  }

  console.log("Migraciones completadas.");
  await client.end();
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error.stack || error.message);
    process.exit(1);
  });
