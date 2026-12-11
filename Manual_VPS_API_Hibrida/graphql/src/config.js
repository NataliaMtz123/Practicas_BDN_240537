"use strict";

const path = require("node:path");
const dotenv = require("dotenv");

// Orden: .env del servicio y luego .env de la API (raíz de API/).
dotenv.config({ path: path.resolve(__dirname, "../.env") });
dotenv.config({ path: path.resolve(__dirname, "../../.env") });

function integer(name, fallback, { min = 0, max = Number.MAX_SAFE_INTEGER } = {}) {
  const value = Number(process.env[name] ?? fallback);
  if (!Number.isInteger(value) || value < min || value > max) {
    throw new Error(`La variable ${name} debe ser un entero entre ${min} y ${max}`);
  }
  return value;
}

const nodeEnv = process.env.NODE_ENV || "development";
const isProduction = nodeEnv === "production";

const jwtSecret = process.env.GRAPHQL_JWT_SECRET || process.env.JWT_SECRET || "";
if (!jwtSecret) {
  if (isProduction) throw new Error("Falta GRAPHQL_JWT_SECRET o JWT_SECRET");
  console.warn("[graphql] JWT_SECRET no configurado: se usa un secreto de desarrollo.");
}
const effectiveJwtSecret = jwtSecret || "dev-only-secret-change-me-0123456789";

const mongoUri = process.env.GRAPHQL_MONGO_URI || process.env.MONGO_URI || "";
const postgresUrl = process.env.DATABASE_URL || process.env.GRAPHQL_POSTGRES_DSN || "";

module.exports = Object.freeze({
  nodeEnv,
  isProduction,
  port: integer("GRAPHQL_PORT", process.env.PORT || 4000, { min: 1, max: 65535 }),
  mongoUri,
  mongoDb: process.env.MONGO_DB || "db_test",
  postgresUrl,
  jwt: {
    secret: effectiveJwtSecret,
    issuer: process.env.GRAPHQL_JWT_ISSUER || process.env.JWT_ISSUER || "ecommerce-u3-utxj",
    audience: process.env.GRAPHQL_JWT_AUDIENCE || process.env.JWT_AUDIENCE || "ecommerce-u3-api"
  },
  maxLimit: integer("GRAPHQL_MAX_LIMIT", 100, { min: 1, max: 500 }),
  trustProxy: process.env.TRUST_PROXY || "1",
  audit: {
    enabled: (process.env.GRAPHQL_AUDIT_ENABLED || "true") !== "false"
  }
});
