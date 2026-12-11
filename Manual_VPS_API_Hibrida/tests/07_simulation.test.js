"use strict";

const { assert, loadApi, readText, rejectsStatus } = require("./helpers");

const simulation = loadApi("services/simulation.service");
const config = loadApi("config/env");

const superadmin = { id: 1, role: "superadmin", email: "superadmin@demo.local" };
const context = { requestId: "req-sim-test-0001", ip: "127.0.0.1" };

module.exports = {
  suite: "07 · Simulación reproducible",
  tests: {
    "planFor construye planes por tipo y full encadena seis pasos": () => {
      assert.deepEqual(simulation.planFor("users", { users: 3 }), { users: 3 });
      assert.deepEqual(simulation.planFor("products", { products: "4" }), { products: 4 });
      assert.deepEqual(simulation.planFor("orders", { orders: 5 }), { orders: 5 });
      assert.deepEqual(simulation.planFor("addresses", { addresses: 6 }), { addresses: 6 });
      assert.deepEqual(simulation.planFor("reviews", { reviews: 7 }), { reviews: 7 });
      assert.deepEqual(simulation.planFor("tracking", { tracking: 8 }), { tracking: 8 });
      assert.deepEqual(simulation.planFor("full", {
        users: 1, products: 2, orders: 3, addresses: 4, reviews: 5, tracking: 6
      }), { users: 1, products: 2, orders: 3, addresses: 4, reviews: 5, tracking: 6 });
      assert.deepEqual(simulation.planFor("desconocido", { users: 1 }), {});
    },

    "batchSize solicitado se respeta sin exceder el limite del servidor": () => {
      assert.equal(simulation.effectiveBatchSize({ batchSize: 50 }), Math.min(50, config.simulation.batchSize, 500));
      assert.equal(simulation.effectiveBatchSize({ batchSize: 1000 }), Math.min(1000, config.simulation.batchSize, 500));
      assert.equal(simulation.effectiveBatchSize({}), Math.min(config.simulation.batchSize, 500));
    },

    "colecciones Mongo se escriben en lotes y reportan el total real": async () => {
      const sizes = [];
      const collection = {
        insertMany: async (batch, options) => {
          sizes.push(batch.length);
          assert.deepEqual(options, { ordered: false });
          return { insertedCount: batch.length };
        }
      };
      const result = await simulation.insertManyInBatches(collection, Array.from({ length: 125 }, (_, i) => i), 50);
      assert.deepEqual(sizes, [50, 50, 25]);
      assert.equal(result.insertedCount, 125);
    },

    "los limites por entidad configurados se aplican antes de crear un trabajo": async () => {
      const error = await rejectsStatus(
        async () => simulation.assertPlanWithinLimits({ users: 3, products: 5 }, {
          maxUsers: 2, maxProducts: 5, maxOrders: 9, maxAddresses: 9, maxReviews: 9, maxTracking: 9
        }),
        422, "VALIDATION_ERROR"
      );
      assert.match(error.message, /users=3.*max 2/i);
      assert.doesNotThrow(() => simulation.assertPlanWithinLimits({ users: 2, products: 5 }, {
        maxUsers: 2, maxProducts: 5, maxOrders: 9, maxAddresses: 9, maxReviews: 9, maxTracking: 9
      }));
    },

    "totalOf suma el plan y detecta el vacío": () => {
      assert.equal(simulation.totalOf({ users: 1, products: 2 }), 3);
      assert.equal(simulation.totalOf({}), 0);
      assert.equal(simulation.totalOf(simulation.planFor("full", { users: 1, tracking: 2 })), 3);
    },

    "SIM-01/04 dryRun devuelve el plan sin escribir en motores": async () => {
      const result = await simulation.run("users", { users: 10, seed: 42, dryRun: true }, superadmin, context);
      assert.equal(result.accepted, false);
      assert.equal(result.dryRun, true);
      assert.equal(result.type, "users");
      assert.deepEqual(result.plan, { users: 10 });
      assert.equal(result.total, 10);
      assert.equal(result.parameters.seed, 42);
      assert.equal(result.limits.maxUsers, config.simulation.maxUsers);
    },

    "SIM-04 full dryRun calcula el total combinado": async () => {
      const result = await simulation.run("full", {
        users: 2, products: 3, orders: 4, addresses: 5, reviews: 6, tracking: 7, dryRun: true
      }, superadmin, context);
      assert.equal(result.accepted, false);
      assert.equal(result.total, 27);
      assert.deepEqual(result.plan, { users: 2, products: 3, orders: 4, addresses: 5, reviews: 6, tracking: 7 });
    },

    "SIM-05 un plan vacío responde 422 antes de crear el trabajo": async () => {
      const error = await rejectsStatus(
        () => simulation.run("users", { dryRun: true }, superadmin, context), 422, "VALIDATION_ERROR");
      assert.match(error.message, /al menos un registro/i);
      const unknown = await rejectsStatus(
        () => simulation.run("desconocido", { users: 1, dryRun: true }, superadmin, context), 422, "VALIDATION_ERROR");
      assert.match(unknown.message, /al menos un registro/i);
    },

    "SIM-05 solo superadmin puede solicitar cualquier simulación": async () => {
      for (const role of ["admin", "seller", "buyer", "support", "common"]) {
        await rejectsStatus(
          () => simulation.run("users", { users: 1, dryRun: true }, { id: 99, role }, context),
          403, "FORBIDDEN");
      }
      await rejectsStatus(() => simulation.run("users", { users: 1, dryRun: true }, null, context), 401, "UNAUTHORIZED");
    },

    "los trabajos se consultan solo con rol operativo": async () => {
      await rejectsStatus(() => simulation.getJob("123e4567-e89b-42d3-a456-426614174000", { id: 99, role: "seller" }), 403, "FORBIDDEN");
      await rejectsStatus(() => simulation.listJobs({}, { id: 98, role: "buyer" }), 403, "FORBIDDEN");
      await rejectsStatus(() => simulation.statistics({ id: 99, role: "seller" }), 403, "FORBIDDEN");
      await rejectsStatus(() => simulation.getJob("123e4567-e89b-42d3-a456-426614174000", null), 401, "UNAUTHORIZED");
    },

    "las funciones con cantidad cero no tocan PostgreSQL ni MongoDB": async () => {
      const random = () => 0.5;
      for (const name of ["simulateUsers", "simulateProducts", "simulateOrders",
        "simulateAddresses", "simulateReviews", "simulateTracking"]) {
        const result = await simulation[name](0, random, "run-test", { actor: superadmin, requestId: "r", ip: "127.0.0.1" });
        assert.equal(result.requested, 0, name);
        assert.equal(result.inserted, 0, name);
      }
    },

    "SIM-03 sin MongoDB las simulaciones documentales fallan cerrado con 503": async () => {
      const error = await rejectsStatus(
        () => simulation.simulateAddresses(1, () => 0.5, "run-test", { actor: superadmin, requestId: "r", ip: "127.0.0.1" }),
        503, "DEPENDENCY_UNAVAILABLE");
      assert.match(error.message, /MongoDB/i);
      await rejectsStatus(
        () => simulation.simulateReviews(1, () => 0.5, "run-test", { actor: superadmin, requestId: "r", ip: "127.0.0.1" }),
        503, "DEPENDENCY_UNAVAILABLE");
      await rejectsStatus(
        () => simulation.simulateTracking(1, () => 0.5, "run-test", { actor: superadmin, requestId: "r", ip: "127.0.0.1" }),
        503, "DEPENDENCY_UNAVAILABLE");
    },

    "la generación es determinista por semilla y usa UUID por ejecución": () => {
      const text = readText("api/src/services/simulation.service.js");
      assert.match(text, /function mulberry32\(seed\)/);
      assert.match(text, /Math\.imul/);
      assert.match(text, /const seed = params\.seed \|\| Math\.floor\(Math\.random\(\) \* 2147483646\) \+ 1/);
      assert.match(text, /const random = mulberry32\(seed\)/);
      assert.match(text, /const run = runToken\(\)/);
      assert.match(text, /randomUUID\(\)\.slice\(0, 8\)/);
      assert.match(text, /counts = \{ seed, run, batchSize \}/);
      assert.ok(!text.includes('"Sim#2026"'), "La simulación no debe usar contraseña fija");
      assert.match(text, /random_per_batch_bcrypt/);
    },

    "SIM-02 los pedidos calculan partidas, stock y proveedor": () => {
      const text = readText("api/src/services/simulation.service.js");
      assert.match(text, /INSERT INTO tb_orders/);
      assert.match(text, /INSERT INTO tbd_order_items/);
      assert.match(text, /provider_id/);
      assert.match(text, /unit_price/);
      assert.match(text, /UPDATE tb_products SET current_stock = current_stock - :quantity/);
      assert.match(text, /ON CONFLICT \(idempotency_key\) WHERE idempotency_key IS NOT NULL DO NOTHING/);
      assert.match(text, /sim-order:/);
    },

    "SIM-03 las tres colecciones se generan con referencias SQL": () => {
      const text = readText("api/src/services/simulation.service.js");
      assert.match(text, /col_users_adress/);
      assert.match(text, /col_products_reviews/);
      assert.match(text, /col_shipment_tracking/);
      assert.match(text, /SELECT id FROM tb_users/);
      assert.match(text, /SELECT p\.id, p\.sku/);
      assert.match(text, /SELECT o\.id, o\.key/);
      assert.match(text, /seller_user_id/);
      assert.match(text, /order_status/);
      assert.match(text, /simulation_only:\s*true/);
      assert.equal((text.match(/insertManyInBatches\(getDb\(\)\.collection/g) || []).length, 3);
    },

    "las fases Mongo de simulacion generan auditoria SQL y NoSQL correlacionada": () => {
      const text = readText("api/src/services/simulation.service.js");
      const auditHelper = text.slice(text.indexOf("function auditEvent("), text.indexOf("function planFor("));
      assert.match(auditHelper, /const eventId = randomUUID\(\)/);
      assert.match(auditHelper, /audit\.recordSqlEvent\(payload\)/);
      assert.match(auditHelper, /audit\.recordMongoEvent\(/);
      assert.match(auditHelper, /requestId: context\.requestId/);
      for (const collection of ["col_users_adress", "col_products_reviews", "col_shipment_tracking"]) {
        assert.ok(auditHelper.includes(collection), `Falta auditoria de ${collection}`);
      }
    },

    "SQL y NoSQL usan el tamaño efectivo de lote del trabajo": () => {
      const text = readText("api/src/services/simulation.service.js");
      assert.equal((text.match(/const batchSize = effectiveBatchSize\(context\)/g) || []).length, 3);
      assert.match(text, /const batchSize = effectiveBatchSize\(params\)/);
      assert.match(text, /effectiveBatchSize: effectiveBatchSize\(params\)/);
    },

    "el trabajo registra estados, conteos, errores y duración": () => {
      const text = readText("api/src/services/simulation.service.js");
      assert.match(text, /INSERT INTO tb_u3_simulation_jobs/);
      assert.match(text, /'RUNNING'/);
      assert.match(text, /finishJob\(job\.id, "FAILED"/);
      assert.match(text, /status: errorsList\.length \? "PARTIAL" : "COMPLETED"/);
      assert.match(text, /duration_ms/);
      assert.match(text, /CAST\(:counts AS jsonb\)/);
      assert.match(text, /CAST\(:errors AS jsonb\)/);
      assert.match(text, /setImmediate/);
      assert.match(text, /total > config\.simulation\.syncLimit \|\| params\.async === true/);
    },

    "las rutas de simulación cubren los nueve flujos y alias de seguimiento": () => {
      const text = readText("api/src/routes/simulation.routes.js");
      for (const route of ["users", "products", "orders", "addresses", "reviews", "shipment-tracking", "tracking", "full"]) {
        assert.match(text, new RegExp(`router\\.post\\("/${route}"`), `Falta POST /${route}`);
      }
      assert.match(text, /router\.get\("\/jobs"/);
      assert.match(text, /router\.get\("\/jobs\/:id"/);
      assert.match(text, /router\.get\("\/statistics"/);
      assert.match(text, /validateParams\(uuidParam\)/);
      assert.match(text, /const guard = \[authenticate, authorize\("superadmin"\)\]/);
    },

    "los límites configurados evitan simulaciones masivas no autorizadas": () => {
      assert.equal(config.simulation.maxUsers, 5000);
      assert.equal(config.simulation.maxProducts, 2000);
      assert.equal(config.simulation.maxOrders, 5000);
      assert.equal(config.simulation.maxAddresses, 5000);
      assert.equal(config.simulation.maxReviews, 5000);
      assert.equal(config.simulation.maxTracking, 5000);
      assert.ok(config.simulation.batchSize >= 1 && config.simulation.batchSize <= 1000);
      assert.ok(config.simulation.syncLimit >= 1);
      assert.throws(() => simulation.assertPlanWithinLimits({ users: config.simulation.maxUsers + 1 }));
    }
  }
};
