"use strict";

/**
 * Utilidades comunes de la suite de pruebas de la Unidad 3.
 *
 * Las pruebas marcadas como unitarias/estáticas no requieren PostgreSQL ni
 * MongoDB. Las pruebas de integración real viven en tests/runtime y solo se
 * ejecutan con U3_BASE_URL y credenciales explícitas.
 */

const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const fs = require("node:fs");
const http = require("node:http");
const path = require("node:path");

const ROOT = path.resolve(__dirname, "..");
const API_ROOT = path.join(ROOT, "api");
const GRAPHQL_ROOT = path.join(ROOT, "graphql");

// Entorno determinista para las pruebas. dotenv no sobrescribe estas variables.
process.env.NODE_ENV = process.env.NODE_ENV || "test";
process.env.JWT_SECRET = process.env.JWT_SECRET || "test-only-secret-unidad3-0123456789abcdef";
process.env.JWT_ISSUER = process.env.JWT_ISSUER || "ecommerce-u3-utxj";
process.env.JWT_AUDIENCE = process.env.JWT_AUDIENCE || "ecommerce-u3-api";
process.env.AUDIT_ENABLED = process.env.AUDIT_ENABLED || "false";
process.env.RATE_LIMIT_MAX = process.env.RATE_LIMIT_MAX || "10000";
process.env.LOGIN_RATE_LIMIT_MAX = process.env.LOGIN_RATE_LIMIT_MAX || "1000";
process.env.BCRYPT_ROUNDS = process.env.BCRYPT_ROUNDS || "4";

function apiPath(...parts) {
  return path.join(API_ROOT, ...parts);
}

function projectPath(...parts) {
  return path.join(ROOT, ...parts);
}

function exists(...parts) {
  return fs.existsSync(projectPath(...parts));
}

function readText(...parts) {
  return fs.readFileSync(projectPath(...parts), "utf8");
}

function readJson(...parts) {
  return JSON.parse(readText(...parts));
}

function listFiles(dir, { recursive = true, extension = null } = {}) {
  const base = projectPath(dir);
  if (!fs.existsSync(base)) return [];
  const output = [];
  const walk = (current) => {
    for (const entry of fs.readdirSync(current, { withFileTypes: true })) {
      const full = path.join(current, entry.name);
      if (entry.isDirectory()) {
        if (recursive) walk(full);
      } else if (!extension || entry.name.endsWith(extension)) {
        output.push(path.relative(ROOT, full).replace(/\\/g, "/"));
      }
    }
  };
  walk(base);
  return output.sort();
}

/** Carga un módulo de la API REST sin abrir conexiones. */
function loadApi(relativePath) {
  return require(apiPath("src", relativePath));
}

/** Carga un módulo del servicio GraphQL. */
function loadGraphql(relativePath) {
  return require(path.join(GRAPHQL_ROOT, "src", relativePath));
}

function loadGraphqlPackage(name) {
  return require(path.join(GRAPHQL_ROOT, "node_modules", name));
}

function expectStatus(error, status, code) {
  assert.ok(error, "Se esperaba un error");
  assert.equal(error.status ?? error.extensions?.status, status, `status esperado ${status}: ${error.message}`);
  if (code) assert.equal(error.code ?? error.extensions?.code, code);
  return error;
}

/** Ejecuta `fn` y comprueba que lance un error con status/código. */
async function rejectsStatus(fn, status, code) {
  let caught = null;
  try {
    await fn();
  } catch (error) {
    caught = error;
  }
  assert.ok(caught, `Se esperaba un rechazo con status ${status}`);
  assert.equal(caught.status ?? caught.extensions?.status ?? caught.extensions?.code, status,
    `status esperado ${status}, recibido ${caught.status ?? caught.extensions?.code}: ${caught.message}`);
  if (code) assert.equal(caught.code ?? caught.extensions?.code, code);
  return caught;
}

function signToken(user = {}) {
  const auth = loadApi("services/auth.service");
  return auth.signToken({
    id: user.id ?? 1001,
    role: user.role ?? "buyer",
    token_version: user.token_version ?? user.tokenVersion ?? 1,
    email: user.email ?? "pruebas@utxj.edu.mx",
    nickname: user.nickname ?? "pruebas"
  });
}

function decodeToken(token) {
  const jwt = loadGraphqlPackage("jsonwebtoken");
  return jwt.decode(token, { complete: true });
}

function verifyToken(token, secret = process.env.JWT_SECRET) {
  const jwt = loadGraphqlPackage("jsonwebtoken");
  return jwt.verify(token, secret, {
    issuer: process.env.JWT_ISSUER,
    audience: process.env.JWT_AUDIENCE,
    algorithms: ["HS256"]
  });
}

function md5(value) {
  return crypto.createHash("md5").update(value, "utf8").digest("hex");
}

/**
 * Inicia la app Express en un puerto efímero y devuelve la URL base.
 * No abre conexiones a PostgreSQL ni MongoDB.
 */
async function startApp() {
  const audit = loadApi("audit/service");
  // Evita que el manejador de errores intente escribir en PostgreSQL durante
  // las pruebas de contrato HTTP. La auditoría real se prueba en runtime.
  audit.recordRequestEvent = async () => {};
  const { createApp } = loadApi("app");
  const app = createApp();
  const server = http.createServer(app);
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  const { port } = server.address();
  return {
    server,
    baseUrl: `http://127.0.0.1:${port}`,
    async close() {
      await new Promise((resolve) => server.close(resolve));
    }
  };
}

async function request(baseUrl, route, { method = "GET", headers = {}, body, timeout = 8000 } = {}) {
  const url = new URL(route, baseUrl);
  const payload = body === undefined || body === null
    ? null
    : (typeof body === "string" ? body : JSON.stringify(body));
  const response = await fetch(url, {
    method,
    headers: {
      ...(payload !== null ? { "content-type": "application/json" } : {}),
      ...headers
    },
    body: payload,
    signal: AbortSignal.timeout(timeout)
  });
  const text = await response.text();
  let json = null;
  try { json = text ? JSON.parse(text) : null; } catch { json = null; }
  return { status: response.status, headers: response.headers, text, json };
}

function textBetweenAnchors(text, start, end) {
  const index = text.indexOf(start);
  if (index < 0) return "";
  const rest = text.slice(index + start.length);
  const stop = end ? rest.indexOf(end) : -1;
  return stop < 0 ? rest : rest.slice(0, stop);
}

module.exports = {
  assert,
  crypto,
  fs,
  path,
  ROOT,
  API_ROOT,
  GRAPHQL_ROOT,
  apiPath,
  projectPath,
  exists,
  readText,
  readJson,
  listFiles,
  loadApi,
  loadGraphql,
  loadGraphqlPackage,
  expectStatus,
  rejectsStatus,
  signToken,
  decodeToken,
  verifyToken,
  md5,
  startApp,
  request,
  textBetweenAnchors
};
