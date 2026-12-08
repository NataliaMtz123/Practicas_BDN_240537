"use strict";

const { assert, loadApi, readJson } = require("./helpers");

const openapi = loadApi("docs/openapi");

const REQUIRED_PATHS = [
  "/health", "/ready", "/openapi.json", "/api/v1/health",
  "/api/v1/auth/login", "/api/v1/auth/register", "/api/v1/auth/me", "/api/v1/auth/password", "/api/v1/auth/logout",
  "/api/v1/users", "/api/v1/users/{id}", "/api/v1/users/{id}/profile",
  "/api/v1/users/{id}/addresses", "/api/v1/users/{id}/nosql-addresses",
  "/api/v1/products", "/api/v1/products/{id}", "/api/v1/products/{id}/detail",
  "/api/v1/products/{id}/reviews", "/api/v1/categories",
  "/api/v1/orders", "/api/v1/orders/{id}", "/api/v1/orders/{id}/status",
  "/api/v1/orders/{id}/tracking", "/api/v1/orders/{id}/tracking/retry",
  "/api/v1/carts/{userId}", "/api/v1/carts/{userId}/checkout",
  "/api/v1/shipments", "/api/v1/payments", "/api/v1/payments/{id}/status",
  "/api/v1/refunds", "/api/v1/returns", "/api/v1/cancellations",
  "/api/v1/hybrid/users/{id}/profile", "/api/v1/hybrid/operations",
  "/api/v1/hybrid/operations/{id}/reconcile",
  "/api/v1/logs", "/api/v1/logs/sql", "/api/v1/logs/nosql", "/api/v1/logs/statistics",
  "/api/v1/logs/requests/{requestId}",
  "/api/v1/simulation/users", "/api/v1/simulation/products", "/api/v1/simulation/orders",
  "/api/v1/simulation/addresses", "/api/v1/simulation/reviews",
  "/api/v1/simulation/shipment-tracking", "/api/v1/simulation/full",
  "/api/v1/simulation/jobs", "/api/v1/simulation/jobs/{id}", "/api/v1/simulation/statistics"
];

function resolveRef(ref) {
  assert.match(ref, /^#\//, `Solo se admiten referencias locales: ${ref}`);
  let current = openapi;
  for (const part of ref.slice(2).split("/")) {
    current = current?.[part];
    assert.notEqual(current, undefined, `Referencia rota: ${ref}`);
  }
  return current;
}

module.exports = {
  suite: "04 · Contrato OpenAPI y superficie REST",
  tests: {
    "el documento es OpenAPI 3.0.3 con información y servidores": () => {
      assert.match(openapi.openapi, /^3\.0\.\d+$/);
      assert.equal(openapi.info.title, "E-Commerce U3 · API REST híbrida");
      assert.match(openapi.info.description, /PostgreSQL/);
      assert.match(openapi.info.description, /MongoDB/);
      assert.match(openapi.info.description, /JWT/);
      assert.ok(Array.isArray(openapi.servers) && openapi.servers.length >= 1);
      assert.ok(Array.isArray(openapi.tags) && openapi.tags.length >= 10);
    },

    "declara 71 rutas y 52 esquemas sin referencias rotas": () => {
      assert.equal(Object.keys(openapi.paths).length, 71);
      assert.equal(Object.keys(openapi.components.schemas).length, 52);
      const broken = [];
      const walk = (value) => {
        if (!value || typeof value !== "object") return;
        if (typeof value.$ref === "string" && value.$ref.startsWith("#/")) {
          try { resolveRef(value.$ref); } catch { broken.push(value.$ref); }
        }
        for (const item of Object.values(value)) walk(item);
      };
      walk(openapi);
      assert.deepEqual(broken, []);
    },

    "incluye los endpoints obligatorios de la guía": () => {
      for (const route of REQUIRED_PATHS) {
        assert.ok(openapi.paths[route], `Falta la ruta ${route}`);
      }
    },

    "las nueve operaciones de simulación están documentadas": () => {
      const routes = Object.keys(openapi.paths).filter((route) => route.startsWith("/api/v1/simulation/"));
      assert.equal(routes.length, 10, `Se esperaban 10 rutas de simulación, hay ${routes.length}`);
      for (const route of ["users", "products", "orders", "addresses", "reviews", "shipment-tracking", "full"]) {
        assert.ok(openapi.paths[`/api/v1/simulation/${route}`]?.post, `Falta POST /simulation/${route}`);
      }
      assert.ok(openapi.paths["/api/v1/simulation/jobs"]?.get);
      assert.ok(openapi.paths["/api/v1/simulation/jobs/{id}"]?.get);
    },

    "cada operación tiene etiqueta, resumen y respuesta de éxito": () => {
      for (const [route, operations] of Object.entries(openapi.paths)) {
        for (const [method, operation] of Object.entries(operations)) {
          assert.ok(["get", "post", "put", "patch", "delete"].includes(method), `${route} método ${method}`);
          assert.ok(operation.tags?.length >= 1, `${method.toUpperCase()} ${route} sin tag`);
          assert.ok(operation.summary?.length > 3, `${method.toUpperCase()} ${route} sin resumen`);
          assert.ok(operation.responses && Object.keys(operation.responses).length >= 1,
            `${method.toUpperCase()} ${route} sin respuestas`);
          const success = Object.keys(operation.responses).filter((code) => /^2\d\d$/.test(code));
          assert.ok(success.length >= 1, `${method.toUpperCase()} ${route} sin respuesta 2xx`);
        }
      }
    },

    "los parámetros de ruta declarados cubren todas las plantillas": () => {
      for (const [route, operations] of Object.entries(openapi.paths)) {
        const names = [...route.matchAll(/\{([^}]+)\}/g)].map((match) => match[1]);
        if (!names.length) continue;
        for (const [method, operation] of Object.entries(operations)) {
          const declared = [];
          for (const parameter of operation.parameters || []) {
            const resolved = parameter.$ref ? resolveRef(parameter.$ref) : parameter;
            if (resolved.name) declared.push(resolved.name);
          }
          for (const name of names) {
            assert.ok(declared.includes(name), `${method.toUpperCase()} ${route} no declara {${name}}`);
          }
        }
      }
    },

    "los cuerpos de escritura declaran requestBody cuando aplica": () => {
      const sinCuerpo = new Set([
        "/api/v1/auth/logout",
        "/api/v1/orders/{id}/tracking/retry",
        "/api/v1/wishlist/{productId}",
        "/api/v1/hybrid/operations/{id}/reconcile"
      ]);
      for (const [route, operations] of Object.entries(openapi.paths)) {
        for (const method of ["post", "put", "patch"]) {
          const operation = operations[method];
          if (!operation || sinCuerpo.has(route)) continue;
          assert.ok(operation.requestBody, `${method.toUpperCase()} ${route} sin requestBody`);
          assert.ok(operation.requestBody.content?.["application/json"]?.schema,
            `${method.toUpperCase()} ${route} sin esquema JSON`);
        }
      }
    },

    "las rutas protegidas exigen bearerAuth y las públicas no": () => {
      // Públicas por método: el catálogo se consulta sin JWT, pero sus
      // escrituras (POST/PATCH/DELETE) sí exigen autenticación.
      const alwaysPublic = new Set([
        "/health", "/ready", "/openapi.json", "/api/v1/health",
        "/api/v1/auth/login", "/api/v1/auth/register"
      ]);
      const publicGet = new Set([
        "/api/v1/products", "/api/v1/products/{id}", "/api/v1/products/{id}/detail",
        "/api/v1/products/{id}/reviews", "/api/v1/products/{id}/reviews/{reviewId}",
        "/api/v1/categories", "/api/v1/categories/{id}"
      ]);
      for (const [route, operations] of Object.entries(openapi.paths)) {
        for (const [method, operation] of Object.entries(operations)) {
          const isPublic = alwaysPublic.has(route) || (method === "get" && publicGet.has(route));
          if (isPublic) {
            assert.equal(operation.security, undefined,
              `${method.toUpperCase()} ${route} no debería exigir JWT`);
          } else {
            assert.deepEqual(operation.security, [{ bearerAuth: [] }],
              `${method.toUpperCase()} ${route} debe exigir bearerAuth`);
          }
        }
      }
    },

    "el esquema de seguridad es JWT Bearer": () => {
      assert.deepEqual(openapi.components.securitySchemes.bearerAuth, {
        type: "http", scheme: "bearer", bearerFormat: "JWT"
      });
      const parameters = openapi.components.parameters;
      assert.equal(parameters.IdempotencyKey.in, "header");
      assert.equal(parameters.IdempotencyKey.name, "Idempotency-Key");
      assert.equal(parameters.PathId.schema.type, "integer");
      assert.equal(parameters.PathUuid.schema.format, "uuid");
      assert.equal(parameters.Limit.schema.maximum, 100);
    },

    "los esquemas de error y éxito describen el contrato real": () => {
      const { Error: ErrorSchema, Success, Health, Readiness } = openapi.components.schemas;
      assert.ok(ErrorSchema, "Falta el esquema Error");
      assert.ok(Success, "Falta el esquema Success");
      assert.ok(Health, "Falta el esquema Health");
      assert.ok(Readiness, "Falta el esquema Readiness");
      assert.ok(JSON.stringify(ErrorSchema).includes("request_id"), "Error sin request_id");
      assert.ok(JSON.stringify(ErrorSchema).includes("code"), "Error sin code");
      assert.ok(JSON.stringify(Health).includes("status"), "Health sin status");
      assert.ok(JSON.stringify(Readiness).includes("checks"), "Readiness sin checks");
    },

    "el JSON exportado en docs/openapi.json coincide con el módulo": () => {
      const exported = readJson("docs/openapi.json");
      const expected = JSON.parse(JSON.stringify(openapi));
      assert.equal(expected.servers[0].description, exported.servers[0].description);
      assert.equal(new URL(exported.servers[0].url).protocol, "https:");
      expected.servers[0].url = exported.servers[0].url;
      assert.deepEqual(exported, expected);
      assert.equal(Object.keys(exported.paths).length, 71);
      assert.equal(Object.keys(exported.components.schemas).length, 52);
    },

    "los verbos por recurso cubren CRUD autorizado": () => {
      assert.ok(openapi.paths["/api/v1/users"].get);
      assert.ok(openapi.paths["/api/v1/users"].post);
      assert.ok(openapi.paths["/api/v1/users/{id}"].patch);
      assert.ok(openapi.paths["/api/v1/users/{id}"].delete);
      assert.ok(openapi.paths["/api/v1/products/{id}"].patch);
      assert.ok(openapi.paths["/api/v1/products/{id}"].delete);
      assert.ok(openapi.paths["/api/v1/carts/{userId}/items"].post);
      assert.ok(openapi.paths["/api/v1/carts/{userId}/items/{productId}"].delete);
      assert.ok(openapi.paths["/api/v1/orders/{id}/tracking/{trackingId}"].patch);
      assert.ok(openapi.paths["/api/v1/orders/{id}/tracking/{trackingId}"].delete);
    }
  }
};
