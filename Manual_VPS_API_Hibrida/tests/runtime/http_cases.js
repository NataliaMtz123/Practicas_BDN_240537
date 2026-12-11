"use strict";

/**
 * Casos HTTP de integración real (AU, SQL, SIM, LOG).
 *
 * Se ejecutan SOLO cuando existe U3_BASE_URL. Sin esa variable el resultado es
 * "pending" y no se inventa ninguna evidencia. Las credenciales se leen de
 * U3_EMAIL/U3_PASSWORD y nunca se escriben en el archivo de resultados.
 *
 * Uso:
 *   node tests/runtime/http_cases.js            # pendiente si falta entorno
 *   node tests/runtime/http_cases.js --strict   # sale con 2 si queda pendiente
 *
 * Variables:
 *   U3_BASE_URL             URL de la API (ej. https://api.xicode.site)
 *   U3_EMAIL, U3_PASSWORD   credenciales de un usuario real de la semilla
 *   U3_ALLOW_FAILED_LOGIN   "true" para probar AU-02 (consume un intento)
 */

const fs = require("node:fs");
const path = require("node:path");
const { randomUUID } = require("node:crypto");

const OUT_DIR = path.resolve(__dirname, "..", ".artifacts");
const OUT_FILE = path.join(OUT_DIR, "runtime-http-results.json");
const STRICT = process.argv.includes("--strict");

const BASE_URL = String(process.env.U3_BASE_URL || "").trim().replace(/\/+$/, "");
const EMAIL = String(process.env.U3_EMAIL || "").trim();
const PASSWORD = String(process.env.U3_PASSWORD || "");
const ALLOW_FAILED_LOGIN = String(process.env.U3_ALLOW_FAILED_LOGIN || "") === "true";

function pendingCatalog(reason) {
  return [
    { id: "RT-HEALTH", title: "Disponibilidad HTTP real", status: "pending", reason },
    { id: "AU-01", title: "Login real y claims del JWT", status: "pending", reason: "Faltan U3_BASE_URL/U3_EMAIL/U3_PASSWORD" },
    { id: "AU-02", title: "Login con contraseña inválida", status: "pending", reason: "Requiere U3_ALLOW_FAILED_LOGIN=true" },
    { id: "AU-03", title: "JWT real aceptado en /auth/me", status: "pending", reason: "Requiere credenciales" },
    { id: "AU-04", title: "Catálogo público sin JWT", status: "pending", reason },
    { id: "AU-05", title: "RBAC real sobre /users", status: "pending", reason: "Requiere credenciales" },
    { id: "LOG-01", title: "Lectura real de bitácoras", status: "pending", reason: "Requiere credenciales" },
    { id: "SIM-05", title: "Dry run de simulación y guard superadmin", status: "pending", reason: "Requiere credenciales" },
    { id: "VAL-02", title: "ID inválido en recurso real", status: "pending", reason }
  ];
}

function writeSummary(summary) {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  fs.writeFileSync(OUT_FILE, `${JSON.stringify(summary, null, 2)}\n`, "utf8");
  console.log(`\nEvidencia local: ${path.relative(process.cwd(), OUT_FILE)}`);
}

function decodeJwt(token) {
  const [header, payload] = token.split(".");
  const decode = (part) => JSON.parse(Buffer.from(part.replace(/-/g, "+").replace(/_/g, "/"), "base64").toString("utf8"));
  return { header: decode(header), payload: decode(payload) };
}

function hasKey(value, key) {
  if (value == null || typeof value !== "object") return false;
  if (Array.isArray(value)) return value.some((item) => hasKey(item, key));
  return Object.prototype.hasOwnProperty.call(value, key) || Object.values(value).some((item) => hasKey(item, key));
}

async function call(route, { method = "GET", token, body, timeout = 20000 } = {}) {
  const headers = {};
  if (token) headers.authorization = `Bearer ${token}`;
  if (body !== undefined) headers["content-type"] = "application/json";
  const response = await fetch(`${BASE_URL}${route}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(timeout)
  });
  const text = await response.text();
  let json = null;
  try { json = text ? JSON.parse(text) : null; } catch { json = null; }
  return { status: response.status, requestId: response.headers.get("x-request-id"), json };
}

function record(results, id, title, status, evidence) {
  results.push({ id, title, status, evidence: evidence || {}, at: new Date().toISOString() });
  const label = status === "passed" ? "OK" : status.toUpperCase();
  console.log(`[${label}] ${id} · ${title}`);
}

async function main() {
  const startedAt = new Date();

  if (!BASE_URL) {
    const reason = "Falta U3_BASE_URL; no se ejecutó ninguna prueba real.";
    const summary = {
      status: "pending",
      reason,
      started_at: startedAt.toISOString(),
      finished_at: new Date().toISOString(),
      base_url: null,
      cases: pendingCatalog(reason),
      note: "Sin entorno autorizado no se generan capturas ni resultados reales."
    };
    writeSummary(summary);
    console.log(`[PENDING] ${reason}`);
    process.exitCode = STRICT ? 2 : 0;
    return;
  }

  const results = [];
  let token = null;
  let claims = null;

  try {
    const health = await call("/health");
    record(results, "RT-HEALTH", "Disponibilidad HTTP real",
      health.status === 200 && health.json?.status === "ok" ? "passed" : "failed",
      { status: health.status, service: health.json?.service, backend_status: health.json?.status });

    const openapi = await call("/openapi.json");
    record(results, "RT-HEALTH/openapi", "OpenAPI servido por el despliegue",
      openapi.status === 200 && typeof openapi.json?.openapi === "string" ? "passed" : "failed",
      { status: openapi.status, openapi: openapi.json?.openapi, paths: Object.keys(openapi.json?.paths || {}).length });

    const catalog = await call("/api/v1/products?limit=1");
    record(results, "AU-04", "Catálogo público sin JWT",
      catalog.status === 200 && Array.isArray(catalog.json?.data) &&
        !["password", "password_hash", "legacy_password_md5", "email"].some((key) => hasKey(catalog.json, key))
        ? "passed" : "failed",
      {
        status: catalog.status, request_id: catalog.requestId,
        items: Array.isArray(catalog.json?.data) ? catalog.json.data.length : null,
        leaks_password: hasKey(catalog.json, "password")
      });

    const invalidId = await call("/api/v1/products/0");
    record(results, "VAL-02", "ID inválido en recurso real",
      invalidId.status === 422 || invalidId.status === 400 ? "passed" : "failed",
      { status: invalidId.status, code: invalidId.json?.error?.code });

    if (EMAIL && PASSWORD) {
      const login = await call("/api/v1/auth/login", {
        method: "POST",
        body: { identifier: EMAIL, password: PASSWORD }
      });
      token = login.json?.token || null;
      if (token) claims = decodeJwt(token);
      const claimsOk = Boolean(
        token && claims?.payload?.sub && claims?.payload?.role &&
        Number.isInteger(claims?.payload?.iat) && Number.isInteger(claims?.payload?.exp)
      );
      record(results, "AU-01", "Login real y claims del JWT",
        login.status === 200 && claimsOk ? "passed" : "failed",
        {
          status: login.status, request_id: login.requestId,
          algorithm: claims?.header?.alg || null,
          claims: claims ? {
            sub: claims.payload.sub, role: claims.payload.role,
            iat: claims.payload.iat, exp: claims.payload.exp
          } : null,
          migrated: login.json?.migrated ?? null
        });

      if (token) {
        const me = await call("/api/v1/auth/me", { token });
        record(results, "AU-03", "JWT real aceptado en /auth/me",
          me.status === 200 && String(me.json?.user?.id) === String(claims?.payload?.sub) ? "passed" : "failed",
          { status: me.status, user_id: me.json?.user?.id ?? null, request_id: me.requestId });

        const role = claims?.payload?.role;
        const usersExpected = ["superadmin", "admin"].includes(role) ? 200 : 403;
        const users = await call("/api/v1/users?limit=1", { token });
        record(results, "AU-05", "RBAC real sobre /users",
          users.status === usersExpected ? "passed" : "failed",
          { role, status: users.status, expected: usersExpected });

        const logsExpected = ["superadmin", "admin", "support"].includes(role) ? 200 : 403;
        const logs = await call("/api/v1/logs?limit=1", { token });
        record(results, "LOG-01", "Lectura real de bitácoras",
          logs.status === logsExpected ? "passed" : "failed",
          { role, status: logs.status, expected: logsExpected });

        const simulation = await call("/api/v1/simulation/users", {
          method: "POST",
          token,
          body: { users: 1, dryRun: true }
        });
        const simulationExpected = role === "superadmin" ? 200 : 403;
        record(results, "SIM-05", "Dry run de simulación y guard superadmin",
          simulation.status === simulationExpected ? "passed" : "failed",
          {
            role, status: simulation.status, expected: simulationExpected,
            accepted: simulation.json?.accepted ?? null,
            dry_run: simulation.json?.dryRun ?? null
          });
      } else {
        for (const id of ["AU-03", "AU-05", "LOG-01", "SIM-05"]) {
          record(results, id, "Caso autenticado", "pending", { reason: "El login no devolvió token" });
        }
      }

      if (ALLOW_FAILED_LOGIN) {
        const failed = await call("/api/v1/auth/login", {
          method: "POST",
          body: { identifier: EMAIL, password: `${PASSWORD}-incorrecta-${randomUUID().slice(0, 8)}` }
        });
        record(results, "AU-02", "Login con contraseña inválida",
          failed.status === 401 ? "passed" : "failed",
          { status: failed.status, code: failed.json?.error?.code, warning: "Consumió un intento de login" });
      } else {
        record(results, "AU-02", "Login con contraseña inválida", "pending",
          { reason: "Define U3_ALLOW_FAILED_LOGIN=true para consumir un intento real" });
      }
    } else {
      for (const id of ["AU-01", "AU-02", "AU-03", "AU-05", "LOG-01", "SIM-05"]) {
        record(results, id, "Caso autenticado", "pending", { reason: "Faltan U3_EMAIL/U3_PASSWORD" });
      }
    }
  } catch (error) {
    record(results, "RUNTIME", "Alcanzar U3_BASE_URL", "failed", { message: error.message });
    const summary = {
      status: "error",
      reason: error.message,
      base_url: BASE_URL,
      started_at: startedAt.toISOString(),
      finished_at: new Date().toISOString(),
      cases: results
    };
    writeSummary(summary);
    process.exitCode = 1;
    return;
  }

  const failed = results.filter((item) => item.status === "failed").length;
  const pending = results.filter((item) => item.status === "pending").length;
  const summary = {
    status: failed ? "failed" : pending ? "partial" : "passed",
    base_url: BASE_URL,
    started_at: startedAt.toISOString(),
    finished_at: new Date().toISOString(),
    totals: {
      passed: results.filter((item) => item.status === "passed").length,
      failed,
      pending
    },
    cases: results
  };
  writeSummary(summary);
  console.log(`\nRuntime HTTP: ${summary.totals.passed} aprobadas, ${failed} fallidas, ${pending} pendientes.`);
  if (failed) process.exitCode = 1;
  else if (pending && STRICT) process.exitCode = 2;
}

main().catch((error) => {
  console.error("Fallo del arnés runtime HTTP:", error);
  process.exitCode = 1;
});
