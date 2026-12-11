"use strict";

const path = require("node:path");
const dotenv = require("dotenv");

dotenv.config({ path: path.resolve(__dirname, "../../../.env") });
dotenv.config({ path: path.resolve(__dirname, "../../.env") });

function required(name, fallback) {
  const value = process.env[name] ?? fallback;
  if (value === undefined || value === "") {
    throw new Error(`Falta la variable de entorno ${name}`);
  }
  return value;
}

function integer(name, fallback) {
  const value = Number(process.env[name] ?? fallback);
  if (!Number.isInteger(value) || value < 0) {
    throw new Error(`La variable ${name} debe ser un entero no negativo`);
  }
  return value;
}

const nodeEnv = process.env.NODE_ENV || "development";
const jwtSecret = process.env.JWT_SECRET || (nodeEnv === "production" ? "" : "dev-only-secret-change-me-0123456789");
if (!jwtSecret) throw new Error("JWT_SECRET es obligatorio en producción");
if (nodeEnv === "production" && jwtSecret.length < 32) {
  throw new Error("JWT_SECRET debe tener al menos 32 caracteres en producción");
}

const config = Object.freeze({
  nodeEnv,
  isProduction: nodeEnv === "production",
  port: integer("PORT", 3000),
  basePath: process.env.API_BASE_PATH || "/api/v1",
  publicUrl: process.env.API_PUBLIC_URL || "http://localhost:3000",
  databaseUrl: required("DATABASE_URL", "postgres://postgres:postgres@127.0.0.1:5432/ecommerce_u3"),
  mongoUri: required("MONGO_URI", "mongodb://127.0.0.1:27017/db_test"),
  mongoDb: process.env.MONGO_DB || "db_test",
  jwt: {
    secret: jwtSecret,
    expiresIn: process.env.JWT_EXPIRES_IN || "8h",
    issuer: process.env.JWT_ISSUER || "ecommerce-u3-utxj",
    audience: process.env.JWT_AUDIENCE || "ecommerce-u3-api"
  },
  bcryptRounds: integer("BCRYPT_ROUNDS", 12),
  allowLegacyPasswordLogin: nodeEnv !== "production" && process.env.ALLOW_LEGACY_PASSWORD_LOGIN === "true",
  trustProxy: process.env.TRUST_PROXY || "1",
  corsOrigin: process.env.CORS_ORIGIN || "*",
  rateLimit: {
    windowMs: integer("RATE_LIMIT_WINDOW_MS", 15 * 60 * 1000),
    max: integer("RATE_LIMIT_MAX", 300),
    loginMax: integer("LOGIN_RATE_LIMIT_MAX", 10)
  },
  maxPageSize: integer("MAX_PAGE_SIZE", 100),
  bodyLimit: process.env.REQUEST_BODY_LIMIT || "1mb",
  audit: {
    enabled: (process.env.AUDIT_ENABLED || "true") !== "false"
  },
  simulation: {
    maxUsers: integer("SIMULATION_MAX_USERS", 5000),
    maxProducts: integer("SIMULATION_MAX_PRODUCTS", 2000),
    maxOrders: integer("SIMULATION_MAX_ORDERS", 5000),
    maxAddresses: integer("SIMULATION_MAX_ADDRESSES", 5000),
    maxReviews: integer("SIMULATION_MAX_REVIEWS", 5000),
    maxTracking: integer("SIMULATION_MAX_TRACKING", 5000),
    batchSize: integer("SIMULATION_BATCH_SIZE", 200),
    syncLimit: integer("SIMULATION_JOB_SYNC_LIMIT", 500)
  }
});

module.exports = config;
