"use strict";

const { assert, loadApi } = require("./helpers");

const v = loadApi("validators");
const constants = loadApi("config/constants");
const { z } = require(require("node:path").join(__dirname, "..", "api", "node_modules", "zod"));

function ok(schema, value) {
  const result = schema.safeParse(value);
  assert.equal(result.success, true, `Se esperaba válido: ${JSON.stringify(result.error?.issues)}`);
  return result.data;
}

function bad(schema, value, hint = "") {
  const result = schema.safeParse(value);
  assert.equal(result.success, false, `Se esperaba rechazo ${hint} para ${JSON.stringify(value)}`);
  return result.error.issues;
}

const strongPassword = "Demo#2026";

module.exports = {
  suite: "02 · Validación de entrada (Zod)",
  tests: {
    "la contraseña exige longitud, mayúscula, minúscula, número y símbolo": () => {
      ok(v.password, strongPassword);
      for (const weak of ["short", "todosminusculas1!", "TODOSMAYUSCULAS1!", "SinNumero!!", "SinSimbolo12", "a".repeat(80) + "A1!"]) {
        bad(v.password, weak, "de contraseña débil");
      }
    },

    "el correo se normaliza a minúsculas y el nickname rechaza caracteres raros": () => {
      assert.equal(ok(v.email, "Persona@UTXJ.EDU.MX"), "persona@utxj.edu.mx");
      bad(v.email, "sin-arroba");
      ok(v.nickname, "usuario_01");
      bad(v.nickname, "usuario con espacios");
      bad(v.nickname, "ab");
    },

    "AU-05 register rechaza role y cualquier campo no permitido": () => {
      const base = { email: "alta@utxj.edu.mx", nickname: "alta_01", password: strongPassword };
      ok(v.registerSchema, base);
      bad(v.registerSchema, { ...base, role: "admin" }, "de escalamiento de rol");
      bad(v.registerSchema, { ...base, is_admin: true }, "de campo no permitido");
      bad(v.userAdminCreateSchema, { ...base, role: "not_registered" }, "de rol no autenticado");
      ok(v.userAdminCreateSchema, { ...base, role: "seller" });
      bad(v.userUpdateSchema, { role: "not_registered" });
      bad(v.userUpdateSchema, { token_version: 99 });
    },

    "SQL-09 el producto rechaza precio negativo, IDs inválidos y SKU inseguro": () => {
      const product = { sku: "SKU-01", name: "Monitor", current_price: 199.9, current_stock: 5 };
      ok(v.productCreateSchema, product);
      bad(v.productCreateSchema, { ...product, current_price: -1 }, "de precio negativo");
      bad(v.productCreateSchema, { ...product, current_price: "abc" }, "de precio no numérico");
      bad(v.productCreateSchema, { ...product, current_stock: 1.5 }, "de existencia fraccionaria");
      bad(v.productCreateSchema, { ...product, sku: "sku con espacios" });
      bad(v.productCreateSchema, { ...product, category_ids: [0] });
      bad(v.productCreateSchema, { ...product, category_ids: ["x"] });
      bad(v.productCreateSchema, { ...product, seller_id: -3 });
      ok(v.productCreateSchema, { ...product, category_ids: ["1", 2], seller_id: "7" });
      bad(v.productUpdateSchema, { campo_desconocido: 1 });
    },

    "VAL-02 los identificadores de ruta y UUID se validan": () => {
      assert.equal(ok(v.idParam, { id: "12" }).id, 12);
      bad(v.idParam, { id: "0" });
      bad(v.idParam, { id: "abc" });
      bad(v.idParam, { id: "1.5" });
      assert.equal(ok(v.uuidParam, { id: "123e4567-e89b-42d3-a456-426614174000" }).id, "123e4567-e89b-42d3-a456-426614174000");
      bad(v.uuidParam, { id: "no-es-uuid" });
      bad(v.uuidParam, { id: "123e4567-e89b-12d3-a456-426614174000" });
    },

    "los pedidos exigen partidas válidas, cantidades e idempotencia razonable": () => {
      ok(v.orderCreateSchema, { items: [{ product_id: "1", quantity: "2" }] });
      bad(v.orderCreateSchema, { items: [] });
      bad(v.orderCreateSchema, { items: [{ product_id: 1, quantity: 0 }] });
      bad(v.orderCreateSchema, { items: [{ product_id: 0, quantity: 1 }] });
      bad(v.orderCreateSchema, { items: [{ product_id: 1, quantity: 1 }], idempotency_key: "corta" });
      bad(v.orderCreateSchema, { items: [{ product_id: 1, quantity: 1 }], shipping_cost: -1 });
      ok(v.orderCreateSchema, { items: [{ product_id: 1, quantity: 1 }], idempotency_key: "orden-2026-0001" });
      bad(v.orderStatusSchema, { status: "Registered" });
      ok(v.orderStatusSchema, { status: "Sended" });
      bad(v.orderStatusSchema, { status: "INVENTADO" });
    },

    "el carrito y su checkout respetan cantidades y cuerpo estricto": () => {
      ok(v.cartItemSchema, { product_id: 3, quantity: 1000 });
      bad(v.cartItemSchema, { product_id: 3, quantity: 1001 });
      bad(v.cartItemSchema, { product_id: 3, quantity: 0 });
      ok(v.cartCheckoutSchema, {});
      bad(v.cartCheckoutSchema, { shipping_cost: -5 });
      bad(v.cartCheckoutSchema, { extra: true });
    },

    "NS-11 el seguimiento solo admite estados en minúscula y secuencia positiva": () => {
      const event = { sequence_no: 1, occurred_at: "2026-01-01T10:00:00Z", status: "in_transit" };
      ok(v.trackingEventSchema, event);
      bad(v.trackingEventSchema, { ...event, status: "InTransit" }, "de estado en mayúsculas");
      bad(v.trackingEventSchema, { ...event, sequence_no: 0 });
      bad(v.trackingEventSchema, { ...event, occurred_at: "no-fecha" });
      const tracking = {
        carrier: "Paquetería Demo", tracking_number: "TRK-1",
        simulation_only: true, status: "pending", events: [event]
      };
      ok(v.trackingCreateSchema, tracking);
      bad(v.trackingCreateSchema, { ...tracking, status: "Delivered" });
      ok(v.trackingUpdateSchema, { event });
      bad(v.trackingUpdateSchema, { delivery_status: "x" });
    },

    "NS-01/NS-04 el domicilio NoSQL exige CP de cinco dígitos y país MX": () => {
      const address = {
        street: "Av. Juárez", exterior_number: "10", neighborhood: "Centro",
        city: "Xicotepec", state: "Puebla", postal_code: "73000", country: "MX"
      };
      ok(v.mongoAddressSchema, address);
      bad(v.mongoAddressSchema, { ...address, postal_code: "7300" }, "de CP inválido");
      bad(v.mongoAddressSchema, { ...address, postal_code: "7300A" });
      bad(v.mongoAddressSchema, { ...address, country: "US" });
      bad(v.mongoAddressSchema, { ...address, user_id: 1 }, "de campo no permitido");
      ok(v.mongoAddressUpdateSchema, { city: "Puebla", status: false });
      bad(v.mongoAddressUpdateSchema, { postal_code: "123" });
    },

    "la dirección SQL exige latitud y longitud juntas": () => {
      ok(v.sqlAddressCreateSchema, { address_label: "Casa" });
      ok(v.sqlAddressCreateSchema, { address_label: "Casa", latitude: 20.1, longitude: -97.9 });
      bad(v.sqlAddressCreateSchema, { address_label: "Casa", latitude: 20.1 }, "de par incompleto");
      bad(v.sqlAddressCreateSchema, { address_label: "Casa", latitude: 91, longitude: 0 });
      bad(v.sqlAddressCreateSchema, { address_label: "Casa", longitude: 181 });
      ok(v.sqlAddressUpdateSchema, { status: false, is_default: true });
    },

    "NS-05 la reseña limita rating 1–5 y comentario a 1000 caracteres": () => {
      ok(v.reviewCreateSchema, { rating: "5", comment: "Excelente" });
      bad(v.reviewCreateSchema, { rating: 0 });
      bad(v.reviewCreateSchema, { rating: 6 });
      bad(v.reviewCreateSchema, { rating: 1, comment: "x".repeat(1001) });
      bad(v.reviewCreateSchema, { rating: 1, verified_purchase: true });
      ok(v.reviewUpdateSchema, { rating: 4, status: false });
    },

    "SIM-05 la simulación rechaza cantidades fuera de límite o no enteras": () => {
      ok(v.simulationSchema, { users: 10, products: 5, seed: 123 });
      ok(v.simulationSchema, {});
      bad(v.simulationSchema, { users: -1 }, "de cantidad negativa");
      bad(v.simulationSchema, { users: 5001 }, "de límite de usuarios");
      bad(v.simulationSchema, { products: 2001 }, "de límite de productos");
      bad(v.simulationSchema, { orders: 5001 }, "de límite de pedidos");
      bad(v.simulationSchema, { addresses: 5001 });
      bad(v.simulationSchema, { reviews: 5001 });
      bad(v.simulationSchema, { tracking: 5001 });
      bad(v.simulationSchema, { users: 1.5 });
      bad(v.simulationSchema, { seed: 0 });
      bad(v.simulationSchema, { seed: 2147483648 });
      bad(v.simulationSchema, { batchSize: 1001 });
      bad(v.simulationSchema, { modo: "real" });
      ok(v.simulationSchema, { dryRun: true, async: true, batchSize: 1000 });
    },

    "la consulta de bitácoras limita paginación, fechas y catálogos": () => {
      ok(v.logQuerySchema, { page: "1", limit: "100", sort: "occurred_at", order: "desc", outcome: "SUCCESS" });
      bad(v.logQuerySchema, { page: 0 });
      bad(v.logQuerySchema, { limit: 101 });
      bad(v.logQuerySchema, { limit: 0 });
      bad(v.logQuerySchema, { sort: "password" });
      bad(v.logQuerySchema, { from: "2026-01-01" });
      ok(v.logQuerySchema, { from: "2026-01-01T00:00:00Z" });
      bad(v.logQuerySchema, { role: "root" });
      ok(v.logQuerySchema, { role: "not_registered" });
      bad(v.logQuerySchema, { actor_id: -1 });
    },

    "pagos, reembolsos y devoluciones validan montos y enums": () => {
      ok(v.paymentSchema, { order_id: 1, payment_method_id: 2, amount: 10, currency: "usd" });
      assert.equal(ok(v.paymentSchema, { order_id: 1, payment_method_id: 2, amount: 10, currency: "usd" }).currency, "USD");
      bad(v.paymentSchema, { order_id: 1, payment_method_id: 2, amount: 0 });
      bad(v.paymentSchema, { order_id: 1, payment_method_id: 2, amount: "x" });
      bad(v.refundSchema, { payment_id: 1, reason: "Porque sí", amount: 5 });
      ok(v.refundSchema, { payment_id: 1, reason: "Return", amount: 5 });
      bad(v.returnSchema, { buyer_order_id: 0 });
      bad(v.cancellationSchema, { order_id: 1, cancellation_scope: "Todo" });
      ok(v.cancellationSchema, { order_id: 1, cancellation_scope: "Items", order_item_ids: [1, 2] });
      bad(v.returnUpdateSchema, { return_status: "Perdido" });
      bad(v.cancellationUpdateSchema, { cancellation_status: "Hecho" });
      bad(v.refundStatusSchema, { refund_status: "Done" });
      bad(v.paymentStatusSchema, { payment_status: "Pagado" });
    },

    "los envíos validan URL, estado y fechas": () => {
      ok(v.shipmentCreateSchema, {
        carrier: "Paquetería Demo", tracking_url: "https://rastreo.example.com/TRK-1",
        shipment_status: "InTransit", shipping_cost: 99.5, shipped_at: "2026-01-01T00:00:00Z"
      });
      bad(v.shipmentCreateSchema, { tracking_url: "no-es-url" });
      bad(v.shipmentCreateSchema, { shipment_status: "in_transit" });
      bad(v.shipmentCreateSchema, { shipping_cost: -1 });
      bad(v.shipmentUpdateSchema, { shipment_status: "Perdido" });
      ok(v.shipmentUpdateSchema, { delivered_at: "2026-01-02T00:00:00Z" });
    },

    "los métodos de pago del usuario exigen proveedor y referencia": () => {
      ok(v.userPaymentMethodSchema, {
        payment_method_type_id: 1, provider: "Visa", provider_method_ref: "ref-123", last_four: "1234"
      });
      bad(v.userPaymentMethodSchema, { payment_method_type_id: 1, provider: "Visa" });
      bad(v.userPaymentMethodSchema, {
        payment_method_type_id: 1, provider: "Visa", provider_method_ref: "ref", last_four: "12"
      });
      bad(v.userPaymentMethodSchema, {
        payment_method_type_id: 0, provider: "Visa", provider_method_ref: "ref"
      });
    },

    "las categorías y contraseñas de cambio son estrictas": () => {
      ok(v.categoryCreateSchema, { name: "Tecnología" });
      bad(v.categoryCreateSchema, { name: "x" });
      bad(v.categoryCreateSchema, { name: "Tecnología", padre: 1 });
      ok(v.changePasswordSchema, { current_password: "actual", new_password: strongPassword });
      bad(v.changePasswordSchema, { current_password: "actual", new_password: "debil" });
      bad(v.changePasswordSchema, { current_password: "", new_password: strongPassword });
    },

    "el módulo expone los siete roles y todos los esquemas son Zod": () => {
      assert.deepEqual(v.ALL_ROLES, ["superadmin", "admin", "seller", "buyer", "support", "common", "not_registered"]);
      const schemas = Object.entries(v).filter(([, value]) => value instanceof z.ZodType);
      assert.ok(schemas.length >= 30, `Solo ${schemas.length} esquemas Zod exportados`);
      assert.ok(Object.values(constants.ROLES).includes("not_registered"));
    }
  }
};
