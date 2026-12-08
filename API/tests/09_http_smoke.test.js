"use strict";

/**
 * Pruebas de contrato HTTP de la API REST sobre un servidor efímero.
 *
 * No requieren PostgreSQL ni MongoDB: solo se ejercitan rutas que resuelven
 * antes de consultar los motores (disponibilidad, documentación, validación,
 * autenticación fallida y 404). La disponibilidad real vive en runtime.
 */

const {
  assert, loadApi, loadGraphqlPackage, startApp, request
} = require("./helpers");

const config = loadApi("config/env");
const { mapParserError } = loadApi("middlewares/error-handler");
const { classifyHttpOutcome } = loadApi("audit/service");

const PROTECTED_ROUTES = [
  { method: "GET", route: "/api/v1/auth/me" },
  { method: "GET", route: "/api/v1/users" },
  { method: "POST", route: "/api/v1/products" },
  { method: "POST", route: "/api/v1/simulation/users" }
];

async function withApp(callback) {
  const app = await startApp();
  try {
    return await callback(app);
  } finally {
    await app.close();
  }
}

function assertErrorShape(response, status, code) {
  assert.equal(response.status, status, `status esperado ${status}, recibido ${response.status}: ${response.text}`);
  assert.ok(response.json, "La respuesta de error no es JSON");
  assert.equal(response.json.error?.code, code);
  assert.equal(typeof response.json.error?.message, "string");
  const requestId = response.headers.get("x-request-id");
  assert.match(requestId, /^req-/);
  return { error: response.json.error, requestId };
}

module.exports = {
  suite: "09 · Contrato HTTP, seguridad y errores",
  tests: {
    "disponibilidad, OpenAPI y Swagger responden sin motores": async () => {
      await withApp(async ({ baseUrl }) => {
        for (const route of ["/", "/health", "/api/v1/health"]) {
          const response = await request(baseUrl, route);
          assert.equal(response.status, 200, route);
          assert.equal(response.json.status, "ok", route);
          assert.equal(response.json.service, "ecommerce-u3-api", route);
          assert.match(response.json.timestamp, /^\d{4}-\d{2}-\d{2}T/);
        }

        const openapi = await request(baseUrl, "/openapi.json");
        assert.equal(openapi.status, 200);
        assert.match(openapi.headers.get("content-type"), /application\/json/);
        assert.equal(openapi.json.openapi, "3.0.3");
        assert.ok(Object.keys(openapi.json.paths || {}).length >= 60, "OpenAPI con menos rutas de las esperadas");
        assert.ok(openapi.json.components?.securitySchemes?.bearerAuth, "Falta el esquema JWT bearer");

        const docsJson = await request(baseUrl, "/docs.json");
        assert.equal(docsJson.status, 200);
        assert.deepEqual(docsJson.json, openapi.json);

        const docs = await request(baseUrl, "/docs/");
        assert.equal(docs.status, 200);
        assert.match(docs.headers.get("content-type"), /text\/html/);
        assert.match(docs.text, /swagger/i);
      });
    },

    "la disponibilidad y el documento OpenAPI no filtran secretos ni DSN": async () => {
      await withApp(async ({ baseUrl }) => {
        const health = await request(baseUrl, "/");
        const openapi = await request(baseUrl, "/openapi.json");
        for (const response of [health, openapi]) {
          assert.equal(response.text.includes(config.jwt.secret), false, "Se filtró el secreto JWT");
          assert.equal(response.text.includes("postgres://"), false, "Se filtró la cadena de PostgreSQL");
          assert.equal(response.text.includes("mongodb://"), false, "Se filtró la cadena de MongoDB");
          assert.equal(response.text.includes("DATABASE_URL"), false);
        }
        for (const forbidden of ["password", "password_hash", "legacy_password_md5"]) {
          assert.equal(Object.prototype.hasOwnProperty.call(health.json, forbidden), false, forbidden);
        }
      });
    },

    "AU-03 sin JWT las rutas protegidas responden 401 sin tocar la base": async () => {
      await withApp(async ({ baseUrl }) => {
        for (const { method, route } of PROTECTED_ROUTES) {
          const response = await request(baseUrl, route, { method });
          const { error, requestId } = assertErrorShape(response, 401, "UNAUTHORIZED");
          assert.equal(error.request_id, requestId, "request_id del cuerpo distinto del encabezado");
          assert.match(error.message, /Authorization|Autenticación/i);
        }
      });
    },

    "AU-03 un JWT vencido, adulterado, mal formado o sin sub responde 401": async () => {
      const jwt = loadGraphqlPackage("jsonwebtoken");
      const base = { sub: "20", role: "buyer", token_version: 1 };
      const options = {
        issuer: config.jwt.issuer,
        audience: config.jwt.audience,
        algorithm: "HS256"
      };
      const expired = jwt.sign(base, config.jwt.secret, { ...options, expiresIn: -10 });
      const forged = jwt.sign(base, "secreto-de-atacante-que-no-coincide", options);
      const badSubject = jwt.sign({ ...base, sub: "no-es-id" }, config.jwt.secret, options);

      const cases = [
        { token: expired, pattern: /expir/i },
        { token: forged, pattern: /inválido/i },
        { token: badSubject, pattern: /sub/i }
      ];
      await withApp(async ({ baseUrl }) => {
        for (const item of cases) {
          const response = await request(baseUrl, "/api/v1/auth/me", {
            headers: { authorization: `Bearer ${item.token}` }
          });
          const { error } = assertErrorShape(response, 401, "UNAUTHORIZED");
          assert.match(error.message, item.pattern);
        }
        const malformed = await request(baseUrl, "/api/v1/auth/me", {
          headers: { authorization: "Bearer" }
        });
        assertErrorShape(malformed, 401, "UNAUTHORIZED");
        const basic = await request(baseUrl, "/api/v1/auth/me", {
          headers: { authorization: "Basic dXNlcjpwYXNz" }
        });
        assertErrorShape(basic, 401, "UNAUTHORIZED");
      });
    },

    "VAL-01 un cuerpo JSON mal formado responde 400 INVALID_JSON": async () => {
      await withApp(async ({ baseUrl }) => {
        const response = await request(baseUrl, "/api/v1/auth/login", {
          method: "POST",
          body: '{"identifier": "alumno@utxj.edu.mx", "password": "Demo#2026"'
        });
        const { error } = assertErrorShape(response, 400, "INVALID_JSON");
        assert.match(error.message, /JSON/i);
      });
    },

    "VAL-01 cuerpos incompletos, débiles o con campos extra responden 422": async () => {
      await withApp(async ({ baseUrl }) => {
        const emptyLogin = await request(baseUrl, "/api/v1/auth/login", { method: "POST", body: {} });
        const emptyError = assertErrorShape(emptyLogin, 422, "VALIDATION_ERROR").error;
        assert.ok(Array.isArray(emptyError.details) && emptyError.details.length >= 2);

        const shortIdentifier = await request(baseUrl, "/api/v1/auth/login", {
          method: "POST",
          body: { identifier: "ab", password: "x" }
        });
        assertErrorShape(shortIdentifier, 422, "VALIDATION_ERROR");

        const weak = await request(baseUrl, "/api/v1/auth/register", {
          method: "POST",
          body: { email: "alumno@utxj.edu.mx", nickname: "alumno240537", password: "abc" }
        });
        assertErrorShape(weak, 422, "VALIDATION_ERROR");

        const escalation = await request(baseUrl, "/api/v1/auth/register", {
          method: "POST",
          body: {
            email: "alumno@utxj.edu.mx", nickname: "alumno240537",
            password: "Demo#2026", role: "superadmin"
          }
        });
        const escalationError = assertErrorShape(escalation, 422, "VALIDATION_ERROR").error;
        assert.ok(escalationError.details.some((issue) => issue.path === "role"),
          "El registro público debe rechazar el campo role");
      });
    },

    "VAL-02 un identificador de ruta inválido responde 422 antes de consultar": async () => {
      await withApp(async ({ baseUrl }) => {
        for (const route of ["/api/v1/products/0", "/api/v1/products/abc", "/api/v1/products/-3"]) {
          const response = await request(baseUrl, route);
          const { error } = assertErrorShape(response, 422, "VALIDATION_ERROR");
          assert.ok(Array.isArray(error.details));
        }
      });
    },

    "un recurso inexistente responde 404 con request_id correlacionable": async () => {
      await withApp(async ({ baseUrl }) => {
        for (const route of ["/api/v1/no-existe", "/ruta-fuera-del-prefijo"]) {
          const response = await request(baseUrl, route);
          const { error, requestId } = assertErrorShape(response, 404, "ROUTE_NOT_FOUND");
          assert.equal(error.request_id, requestId);
          assert.match(error.message, /Ruta no encontrada/i);
        }
      });
    },

    "las cabeceras de seguridad, CORS y correlación están presentes": async () => {
      await withApp(async ({ baseUrl }) => {
        const response = await request(baseUrl, "/health", {
          headers: { origin: "http://example.test" }
        });
        assert.equal(response.status, 200);
        assert.equal(response.headers.get("x-content-type-options"), "nosniff");
        assert.equal(response.headers.get("x-frame-options"), "SAMEORIGIN");
        assert.equal(response.headers.get("x-powered-by"), "E-Commerce-U3");
        assert.match(response.headers.get("x-request-id"), /^req-/);
        assert.ok(response.headers.get("access-control-allow-origin"));

        const first = await request(baseUrl, "/health");
        const second = await request(baseUrl, "/health");
        assert.notEqual(first.headers.get("x-request-id"), second.headers.get("x-request-id"));

        const preflight = await request(baseUrl, "/api/v1/products", {
          method: "OPTIONS",
          headers: {
            origin: "http://example.test",
            "access-control-request-method": "POST",
            "access-control-request-headers": "content-type,authorization"
          }
        });
        assert.equal(preflight.status, 204);
        assert.ok(preflight.headers.get("access-control-allow-methods")?.includes("POST"));
      });
    },

    "la disponibilidad profunda responde con forma estable aunque falten motores": async () => {
      await withApp(async ({ baseUrl }) => {
        for (const route of ["/health/ready", "/api/v1/health/ready"]) {
          const response = await request(baseUrl, route, { timeout: 15000 });
          assert.ok([200, 503].includes(response.status), `${route}: ${response.status} ${response.text}`);
          assert.equal(typeof response.json.status, "string");
          assert.ok(response.json.checks);
          assert.ok(["up", "down"].includes(response.json.checks.postgresql?.status));
          assert.ok(response.json.timestamp);
        }
      });
    },

    "el mapeo de errores del analizador cubre 400, 413 y 415": () => {
      assert.equal(mapParserError({ type: "entity.parse.failed" }).status, 400);
      assert.equal(mapParserError({ type: "entity.parse.failed" }).code, "INVALID_JSON");
      assert.equal(mapParserError({ type: "entity.too.large" }).status, 413);
      assert.equal(mapParserError({ type: "entity.too.large" }).code, "PAYLOAD_TOO_LARGE");
      assert.equal(mapParserError({ type: "encoding.unsupported" }).status, 415);
      assert.equal(mapParserError(new Error("otro")), null);
    },

    "regresión: auditoría clasifica 401/403 como DENIED, 4xx/5xx como ERROR y no duplica eventos": () => {
      assert.equal(classifyHttpOutcome(200), "SUCCESS");
      assert.equal(classifyHttpOutcome(202), "SUCCESS");
      assert.equal(classifyHttpOutcome(401), "DENIED");
      assert.equal(classifyHttpOutcome(403), "DENIED");
      assert.equal(classifyHttpOutcome(404), "ERROR");
      assert.equal(classifyHttpOutcome(422), "ERROR");
      assert.equal(classifyHttpOutcome(503), "ERROR");
      const errorHandlerSrc = require("./helpers").readText("api/src/middlewares/error-handler.js");
      assert.ok(!errorHandlerSrc.includes("audit.recordRequestEvent("),
        "errorHandler no debe duplicar la llamada a recordRequestEvent");
      assert.match(errorHandlerSrc, /res\.locals\.auditErrorCode/);
    }
  }
};
