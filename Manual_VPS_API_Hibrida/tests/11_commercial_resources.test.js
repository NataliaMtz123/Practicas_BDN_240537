"use strict";

const { assert, loadApi, startApp, request } = require("./helpers");

const validators = loadApi("validators");
const openapi = loadApi("docs/openapi");
const hybrid = loadApi("services/hybrid.service");
const resourcesService = loadApi("services/resources.service");

module.exports = {
  suite: "11 · Operaciones comerciales explícitas y consistencia híbrida",
  tests: {
    "valida proveedor, catálogo de pagos y actualización de método guardado": () => {
      assert.equal(validators.productProviderSchema.parse({ user_id: 42, type_ownership: "Reseller" }).user_id, 42);
      assert.throws(() => validators.productProviderSchema.parse({ user_id: 42, type_ownership: "Partner" }));
      assert.equal(validators.paymentMethodTypeSchema.parse({ code: "wallet", description: "Billetera" }).code, "WALLET");
      assert.throws(() => validators.paymentMethodTypeUpdateSchema.parse({}));
      assert.deepEqual(validators.userPaymentMethodUpdateSchema.parse({ is_default: true }), { is_default: true });
      assert.throws(() => validators.userPaymentMethodUpdateSchema.parse({ provider_method_ref: "secret" }));
      assert.doesNotMatch(resourcesService.USER_PAYMENT_METHOD_RETURNING, /provider_method_ref/i,
        "la API nunca devuelve el token almacenado del proveedor");
    },

    "clasifica documentos tipados, referencias inválidas e historia no conciliada sin equiparar IDs": () => {
      const result = hybrid.classifyReferences(
        4,
        [{ user_id: 7 }, { user_id: 999 }, { user_id: "7" }],
        [{ documentField: "user_id", sqlSet: "users" }],
        true,
        { users: new Set([7]) }
      );
      assert.deepEqual(result, {
        total: 4, operational: 3, valid: 1, invalid: 2, unresolved: 1, historical_preserved: 1
      });
      const unavailable = hybrid.classifyReferences(
        3, [{ order_id: 12 }, { seller_order_id: 12 }],
        [{ documentField: "order_id", sqlSet: "orders" }], false, null
      );
      assert.deepEqual(unavailable, {
        total: 3, operational: 2, valid: 0, invalid: 0, unresolved: 3, historical_preserved: 1
      });
    },

    "contrato añade asociaciones, catálogos, transacciones y diagnóstico protegidos": () => {
      const paths = openapi.paths;
      assert.ok(paths["/api/v1/products/{id}/providers"].post);
      assert.ok(paths["/api/v1/products/{id}/categories/{categoryId}"].put);
      assert.ok(paths["/api/v1/payment-methods/{id}"].patch);
      assert.ok(paths["/api/v1/orders/{id}/payments"].get);
      assert.ok(paths["/api/v1/payments/{id}/transactions"].get);
      assert.deepEqual(paths["/api/v1/hybrid/consistency"].get.security, [{ bearerAuth: [] }]);
      assert.equal(openapi.components.schemas.HybridConsistency.properties.status.enum.includes("partial"), true);
    },

    "las escrituras administrativas y consultas privadas no aceptan acceso anónimo": async () => {
      const app = await startApp();
      try {
        const calls = [
          ["POST", "/api/v1/products/1/providers", { user_id: 2 }],
          ["PUT", "/api/v1/products/1/categories/2"],
          ["POST", "/api/v1/payment-method-types", { code: "WALLET", description: "Demo" }],
          ["POST", "/api/v1/payment-methods", { name: "Demo" }],
          ["GET", "/api/v1/hybrid/consistency"],
          ["GET", "/api/v1/orders/1/payments"],
          ["GET", "/api/v1/payments/1/transactions"],
          ["PATCH", "/api/v1/resources/users/1/payment-methods/1", { is_default: true }]
        ];
        for (const [method, route, body] of calls) {
          const result = await request(app.baseUrl, route, { method, body });
          assert.equal(result.status, 401, `${method} ${route} debe requerir identidad autenticada`);
        }
      } finally {
        await app.close();
      }
    }
  }
};
