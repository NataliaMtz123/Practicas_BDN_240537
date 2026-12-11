"use strict";

const { randomUUID } = require("node:crypto");
const bcrypt = require("bcryptjs");
const config = require("../config/env");
const { query, withContext } = require("../db/postgres");
const { getDb, isMongoReady, u3Documents } = require("../db/mongo");
const { errors } = require("../utils/errors");
const { pageParams, paged } = require("../utils/http");
const { assertSuperadmin, assertOperations } = require("./access");
const audit = require("../audit/service");

const FIRST_NAMES = ["Ana", "Luis", "María", "Jorge", "Sofía", "Diego", "Paula", "Iván", "Elena", "Raúl",
  "Carmen", "Mario", "Lucía", "Andrés", "Nora", "Hugo", "Irene", "Pablo", "Rita", "Óscar"];
const LAST_NAMES = ["Hernández", "García", "Ramírez", "López", "Martínez", "Sánchez", "Pérez", "Gómez",
  "Flores", "Cruz", "Morales", "Ortiz", "Castillo", "Vargas", "Rojas", "Mendoza", "Silva", "Torres"];
const PRODUCT_NAMES = ["Monitor", "Teclado", "Mouse", "Audífonos", "Cargador", "Mochila", "Lámpara",
  "Silla", "Mesa", "Reloj", "Bocina", "Cámara", "Tablet", "Libro", "Balón", "Tenis", "Chamarra", "Taza"];
const CITIES = ["Xicotepec de Juárez", "Puebla", "Ciudad de México", "Monterrey", "Guadalajara", "Veracruz"];
const STREETS = ["Av. Juárez", "Calle Hidalgo", "Privada Reforma", "Av. Universidad", "Calle 5 de Mayo"];
const CARRIERS = ["Paquetería Demo", "Envíos UTXJ", "Ruta Local", "Express Centro"];
const TRACKING_STATUSES = ["pending", "preparing", "in_transit", "delivered", "returned"];
const ORDER_STATUS_BY_TRACKING = {
  pending: "Pending",
  preparing: "Preparing",
  in_transit: "Sent",
  delivered: "Delivered",
  canceled: "Canceled",
  returned: "Returned"
};

function mulberry32(seed) {
  let value = seed >>> 0;
  return function random() {
    value += 0x6D2B79F5;
    let t = value;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pick(random, array) {
  return array[Math.floor(random() * array.length)];
}

function intBetween(random, min, max) {
  return min + Math.floor(random() * (max - min + 1));
}

function runToken() {
  return randomUUID().slice(0, 8);
}

function auditEvent(context, event) {
  const eventId = randomUUID();
  const payload = {
    eventId,
    requestId: context.requestId,
    jobId: context.jobId,
    actorId: context.actor?.id,
    actorEmail: context.actor?.email,
    actorRole: context.actor?.role || "superadmin",
    ip: context.ip,
    engine: "simulation",
    operation: event.operation || "SIMULATION",
    outcome: event.outcome || "SUCCESS",
    resource: event.resource || "simulation",
    recordId: event.recordId,
    description: event.description,
    source: "simulation",
    durationMs: event.durationMs,
    after: event.after
  };
  const writes = [audit.recordSqlEvent(payload)];
  if (["col_users_adress", "col_products_reviews", "col_shipment_tracking"].includes(event.resource)) {
    writes.push(audit.recordMongoEvent({
      ...payload,
      operation: "Create",
      collection: event.resource,
      status: payload.outcome.toLowerCase()
    }));
  }
  return Promise.all(writes);
}

function planFor(type, params) {
  const map = {
    users: ["users"],
    products: ["products"],
    orders: ["orders"],
    addresses: ["addresses"],
    reviews: ["reviews"],
    tracking: ["tracking"],
    full: ["users", "products", "orders", "addresses", "reviews", "tracking"]
  };
  const keys = map[type] || [];
  return keys.reduce((acc, key) => {
    acc[key] = Number(params[key] || 0);
    return acc;
  }, {});
}

function totalOf(plan) {
  return Object.values(plan).reduce((sum, value) => sum + value, 0);
}

function effectiveBatchSize(params = {}) {
  const configured = Math.max(1, Math.min(Number(config.simulation.batchSize) || 200, 500));
  const requested = Number(params.batchSize);
  return Number.isInteger(requested) && requested > 0
    ? Math.max(1, Math.min(requested, configured, 500))
    : configured;
}

async function insertManyInBatches(collection, documents, batchSize) {
  let insertedCount = 0;
  for (let start = 0; start < documents.length; start += batchSize) {
    const batch = documents.slice(start, start + batchSize);
    const result = await collection.insertMany(batch, { ordered: false });
    insertedCount += result.insertedCount;
  }
  return { insertedCount };
}

function assertPlanWithinLimits(plan, limits = config.simulation) {
  const limitKeys = {
    users: "maxUsers",
    products: "maxProducts",
    orders: "maxOrders",
    addresses: "maxAddresses",
    reviews: "maxReviews",
    tracking: "maxTracking"
  };
  const exceeded = Object.entries(limitKeys)
    .filter(([key, limitKey]) => Number(plan[key] || 0) > Number(limits[limitKey]))
    .map(([key, limitKey]) => `${key}=${plan[key]} (max ${limits[limitKey]})`);
  if (exceeded.length) throw errors.unprocessable(`Límites de simulación excedidos: ${exceeded.join(", ")}`);
}

async function createJob(type, params, actor, requestId) {
  const rows = await query(
    `INSERT INTO tb_u3_simulation_jobs (job_type, parameters, status, requested_by, request_id)
     VALUES (:type, CAST(:parameters AS jsonb), 'RUNNING', :actorId, :requestId)
     RETURNING *`,
    { type, parameters: JSON.stringify(params), actorId: actor.id, requestId }
  );
  return rows[0];
}

async function finishJob(jobId, status, counts, errorsList, startedAt) {
  const duration = Date.now() - startedAt;
  const rows = await query(
    `UPDATE tb_u3_simulation_jobs
        SET status = :status, counts = CAST(:counts AS jsonb), errors = CAST(:errors AS jsonb),
            finished_at = now(), duration_ms = :duration
      WHERE id = :jobId
      RETURNING *`,
    {
      jobId,
      status,
      counts: JSON.stringify(counts),
      errors: JSON.stringify(errorsList),
      duration
    }
  );
  return rows[0];
}

async function simulateUsers(count, random, run, context) {
  if (!count) return { requested: 0, inserted: 0, people: 0 };
  const batchPassword = process.env.SIMULATION_DEFAULT_PASSWORD || `Sim#${randomUUID().slice(0, 12)}`;
  const passwordHash = await bcrypt.hash(batchPassword, Math.min(config.bcryptRounds, 12));
  const users = [];
  const used = new Set();
  for (let i = 0; i < count; i += 1) {
    let email;
    do {
      email = `sim_${run}_${i}_${intBetween(random, 100, 999)}@demo.local`;
    } while (used.has(email));
    used.add(email);
    const role = random() < 0.2 ? "seller" : random() < 0.35 ? "common" : "buyer";
    const given = pick(random, FIRST_NAMES);
    const family = pick(random, LAST_NAMES);
    users.push({
      email,
      nickname: `sim_${run}_${i}`,
      role,
      given,
      family,
      phone: `77${intBetween(random, 10000000, 99999999)}`,
      status: random() < 0.92
    });
  }

  let inserted = 0;
  let people = 0;
  const batchSize = effectiveBatchSize(context);
  for (let start = 0; start < users.length; start += batchSize) {
    const batch = users.slice(start, start + batchSize);
    const result = await withContext(
      { actorId: context.actor.id, actorRole: context.actor.role, requestId: context.requestId, clientIp: context.ip },
      async (transaction) => {
        let localUsers = 0;
        let localPeople = 0;
        for (const user of batch) {
          const rows = await query(
            `INSERT INTO tb_users (email, nickname, password_hash, password_algo, role, status)
             VALUES (:email, :nickname, :hash, 'bcrypt', :role, :status)
             ON CONFLICT (email) DO NOTHING
             RETURNING id`,
            { ...user, hash: passwordHash },
            transaction
          );
          if (!rows.length) continue;
          localUsers += 1;
          await query(
            `INSERT INTO tb_people (user_id, given_names, family_names, phone, country_code)
             VALUES (:id, :given, :family, :phone, 'MX')`,
            { id: rows[0].id, given: user.given, family: user.family, phone: user.phone },
            transaction
          );
          localPeople += 1;
        }
        return { users: localUsers, people: localPeople };
      }
    );
    inserted += result.users;
    people += result.people;
    await auditEvent(context, {
      description: `Lote de usuarios simulado (${start + batch.length}/${users.length})`,
      after: { inserted: result.users }
    });
  }
  return { requested: count, inserted, people, password_policy: "random_per_batch_bcrypt" };
}

async function simulateProducts(count, random, run, context) {
  if (!count) return { requested: 0, inserted: 0, links: 0 };
  const sellers = await query(
    `SELECT id FROM tb_users
      WHERE role IN ('seller','admin') AND status = true
      ORDER BY id LIMIT 250`
  );
  if (!sellers.length) throw errors.conflict("No hay vendedores activos para asociar productos");
  const categories = await query("SELECT id FROM tbc_categories WHERE status = true ORDER BY id");
  if (!categories.length) throw errors.conflict("No hay categorías activas");

  let inserted = 0;
  let links = 0;
  const batchSize = effectiveBatchSize(context);
  for (let start = 0; start < count; start += batchSize) {
    const stop = Math.min(start + batchSize, count);
    const result = await withContext(
      { actorId: context.actor.id, actorRole: context.actor.role, requestId: context.requestId, clientIp: context.ip },
      async (transaction) => {
        let localProducts = 0;
        let localLinks = 0;
        for (let i = start; i < stop; i += 1) {
          const seller = pick(random, sellers);
          const rows = await query(
            `INSERT INTO tb_products (sku, name, description, current_price, current_stock, status)
             VALUES (:sku, :name, :description, :price, :stock, :status)
             ON CONFLICT (sku) DO NOTHING
             RETURNING id`,
            {
              sku: `SIM-${run}-${i}`,
              name: `${pick(random, PRODUCT_NAMES)} ${run}-${i}`,
              description: "Producto sintético generado por el endpoint de simulación",
              price: Number((intBetween(random, 49, 4999) + random()).toFixed(2)),
              stock: intBetween(random, 5, 500),
              status: random() < 0.95
            },
            transaction
          );
          if (!rows.length) continue;
          localProducts += 1;
          await query(
            `INSERT INTO tbd_products_users_providers (user_id, product_id, type_ownership, status)
             VALUES (:sellerId, :productId, 'Owner', true)
             ON CONFLICT (user_id, product_id) DO NOTHING`,
            { sellerId: seller.id, productId: rows[0].id },
            transaction
          );
          const category = pick(random, categories);
          await query(
            `INSERT INTO tbd_products_categories (category_id, product_id)
             VALUES (:categoryId, :productId) ON CONFLICT (category_id, product_id) DO NOTHING`,
            { categoryId: category.id, productId: rows[0].id },
            transaction
          );
          localLinks += 2;
        }
        return { products: localProducts, links: localLinks };
      }
    );
    inserted += result.products;
    links += result.links;
    await auditEvent(context, {
      description: `Lote de productos simulado (${stop}/${count})`,
      after: { inserted: result.products }
    });
  }
  return { requested: count, inserted, links };
}

async function simulateOrders(count, random, run, context) {
  if (!count) return { requested: 0, inserted: 0, items: 0 };
  const buyers = await query(
    `SELECT id FROM tb_users WHERE role IN ('buyer','common') AND status = true ORDER BY id LIMIT 500`
  );
  if (!buyers.length) throw errors.conflict("No hay compradores activos para generar pedidos");
  const products = await query(
    `SELECT p.id, p.name, p.current_price, p.current_stock, p.status,
            (SELECT pup.user_id FROM tbd_products_users_providers pup
              WHERE pup.product_id = p.id AND pup.status = true
              ORDER BY CASE pup.type_ownership WHEN 'Owner' THEN 0 ELSE 1 END LIMIT 1) AS provider_id
       FROM tb_products p
      WHERE p.status = true AND p.current_stock > 0
      ORDER BY p.id LIMIT 500`
  );
  const available = products.filter((product) => product.provider_id != null);
  if (!available.length) throw errors.conflict("No hay productos con proveedor activo y existencia");

  const stock = new Map(available.map((product) => [product.id, product.current_stock]));
  let inserted = 0;
  let items = 0;
  const batchSize = effectiveBatchSize(context);

  for (let start = 0; start < count; start += batchSize) {
    const stop = Math.min(start + batchSize, count);
    const result = await withContext(
      { actorId: context.actor.id, actorRole: context.actor.role, requestId: context.requestId, clientIp: context.ip },
      async (transaction) => {
        let localOrders = 0;
        let localItems = 0;
        for (let i = start; i < stop; i += 1) {
          const buyer = pick(random, buyers);
          const lineCount = intBetween(random, 1, 3);
          const chosen = [];
          for (let attempt = 0; attempt < lineCount * 3 && chosen.length < lineCount; attempt += 1) {
            const product = pick(random, available);
            if (chosen.some((line) => line.product.id === product.id)) continue;
            const current = stock.get(product.id);
            if (current <= 0) continue;
            const quantity = Math.min(intBetween(random, 1, 3), current);
            if (quantity < 1) continue;
            chosen.push({ product, quantity });
          }
          if (!chosen.length) continue;

          const key = `SIM-${run}-${i}`;
          const orders = await query(
            `INSERT INTO tb_orders
               (key, user_id, total_products, total_cost, status_string, subtotal, shipping_cost,
                fulfillment_status, idempotency_key, request_id, hybrid_status)
             VALUES (:key, :buyerId, 0, 0, 'Registered', 0, :shipping, 'Pending', :idempotency, :requestId, 'PENDING')
             ON CONFLICT (idempotency_key) WHERE idempotency_key IS NOT NULL DO NOTHING
             RETURNING id`,
            {
              key,
              buyerId: buyer.id,
              shipping: intBetween(random, 0, 150),
              idempotency: `sim-order:${run}:${i}`,
              requestId: context.requestId
            },
            transaction
          );
          if (!orders.length) continue;
          const orderId = orders[0].id;
          localOrders += 1;
          for (const line of chosen) {
            await query(
              `INSERT INTO tbd_order_items (buyer_order_id, product_id, provider_id, product_name, quantity, unit_price)
               VALUES (:orderId, :productId, :providerId, :name, :quantity, :price)`,
              {
                orderId,
                productId: line.product.id,
                providerId: line.product.provider_id,
                name: line.product.name,
                quantity: line.quantity,
                price: line.product.current_price
              },
              transaction
            );
            await query(
              "UPDATE tb_products SET current_stock = current_stock - :quantity WHERE id = :id",
              { quantity: line.quantity, id: line.product.id },
              transaction
            );
            stock.set(line.product.id, stock.get(line.product.id) - line.quantity);
            localItems += 1;
          }
        }
        return { orders: localOrders, items: localItems };
      }
    );
    inserted += result.orders;
    items += result.items;
    await auditEvent(context, {
      description: `Lote de pedidos simulado (${stop}/${count})`,
      after: { inserted: result.orders, items: result.items }
    });
  }
  return { requested: count, inserted, items };
}

async function simulateAddresses(count, random, run, context) {
  if (!count) return { requested: 0, inserted: 0 };
  if (!isMongoReady()) throw errors.unavailable("MongoDB no disponible para simular domicilios");
  const users = await query("SELECT id FROM tb_users WHERE status = true ORDER BY id LIMIT 3000");
  if (!users.length) throw errors.conflict("No hay usuarios para asociar domicilios");
  const now = new Date();
  const docs = [];
  for (let i = 0; i < count; i += 1) {
    const user = pick(random, users);
    docs.push({
      _id: randomUUID(),
      user_id: Number(user.id),
      address_id: `SIM-ADR-${run}-${i}`,
      street: pick(random, STREETS),
      exterior_number: String(intBetween(random, 1, 999)),
      interior_number: random() < 0.3 ? String(intBetween(random, 1, 20)) : null,
      neighborhood: `Colonia ${intBetween(random, 1, 50)}`,
      city: pick(random, CITIES),
      state: pick(random, ["Puebla", "CDMX", "Nuevo León", "Jalisco", "Veracruz"]),
      postal_code: String(intBetween(random, 10000, 99999)),
      country: "MX",
      status: true,
      source: "simulation",
      demo: true,
      creation_date: now,
      last_update: now
    });
  }
  const result = await insertManyInBatches(getDb().collection("col_users_adress"), docs, effectiveBatchSize(context));
  await auditEvent(context, {
    description: `Simulación NoSQL: ${result.insertedCount} domicilios`,
    resource: "col_users_adress", after: { inserted: result.insertedCount }
  });
  return { requested: count, inserted: result.insertedCount };
}

async function simulateReviews(count, random, run, context) {
  if (!count) return { requested: 0, inserted: 0 };
  if (!isMongoReady()) throw errors.unavailable("MongoDB no disponible para simular reseñas");
  const users = await query("SELECT id FROM tb_users WHERE status = true ORDER BY id LIMIT 3000");
  const products = await query(
    `SELECT p.id, p.sku,
            (SELECT pup.user_id FROM tbd_products_users_providers pup
              WHERE pup.product_id = p.id AND pup.status = true LIMIT 1) AS seller_id
       FROM tb_products p WHERE p.status = true ORDER BY p.id LIMIT 1000`
  );
  if (!users.length || !products.length) throw errors.conflict("Faltan usuarios o productos para reseñas");
  const now = new Date();
  const docs = [];
  for (let i = 0; i < count; i += 1) {
    const product = pick(random, products);
    const user = pick(random, users);
    docs.push({
      _id: randomUUID(),
      review_id: `SIM-REV-${run}-${i}`,
      user_id: Number(user.id),
      product_id: Number(product.id),
      product_sku: product.sku,
      seller_user_id: product.seller_id ?? null,
      rating: intBetween(random, 1, 5),
      comment: `Reseña sintética ${i} generada con semilla reproducible.`,
      verified_purchase: random() < 0.6,
      status: random() < 0.95,
      source: "simulation",
      demo: true,
      creation_date: now,
      last_update: now
    });
  }
  const result = await insertManyInBatches(getDb().collection("col_products_reviews"), docs, effectiveBatchSize(context));
  await auditEvent(context, {
    description: `Simulación NoSQL: ${result.insertedCount} reseñas`,
    resource: "col_products_reviews", after: { inserted: result.insertedCount }
  });
  return { requested: count, inserted: result.insertedCount };
}

async function simulateTracking(count, random, run, context) {
  if (!count) return { requested: 0, inserted: 0 };
  if (!isMongoReady()) throw errors.unavailable("MongoDB no disponible para simular seguimientos");
  const orders = await query(
    `SELECT o.id, o.key,
            (SELECT i.provider_id FROM tbd_order_items i WHERE i.buyer_order_id = o.id LIMIT 1) AS seller_id
       FROM tb_orders o WHERE o.status = true ORDER BY o.id DESC LIMIT 2000`
  );
  if (!orders.length) throw errors.conflict("No hay pedidos para generar seguimientos");
  const now = new Date();
  const docs = [];
  for (let i = 0; i < count; i += 1) {
    const order = pick(random, orders);
    const status = pick(random, TRACKING_STATUSES);
    const eventCount = intBetween(random, 1, 4);
    const events = [];
    let time = now.getTime() - eventCount * 86400000;
    for (let e = 0; e < eventCount; e += 1) {
      events.push({
        sequence_no: e + 1,
        occurred_at: new Date(time),
        status: e === eventCount - 1 ? status : "preparing",
        description: `Evento sintético ${e + 1}`
      });
      time += 86400000;
    }
    docs.push({
      _id: randomUUID(),
      shipment_id: `SIM-SHIP-${run}-${i}`,
      order_id: Number(order.id),
      seller_user_id: order.seller_id ?? null,
      tracking_number: `SIM-TRK-${run}-${i}`,
      carrier: pick(random, CARRIERS),
      package_no: 1,
      simulation_only: true,
      order_status: ORDER_STATUS_BY_TRACKING[status],
      status,
      estimated_delivery: new Date(now.getTime() + 5 * 86400000),
      events,
      source: "simulation",
      demo: true,
      creation_date: now,
      last_update: now
    });
  }
  const result = await insertManyInBatches(getDb().collection("col_shipment_tracking"), docs, effectiveBatchSize(context));
  await auditEvent(context, {
    description: `Simulación NoSQL: ${result.insertedCount} seguimientos`,
    resource: "col_shipment_tracking", after: { inserted: result.insertedCount }
  });
  return { requested: count, inserted: result.insertedCount };
}

async function execute(type, plan, params, context) {
  const seed = params.seed || Math.floor(Math.random() * 2147483646) + 1;
  const random = mulberry32(seed);
  const run = runToken();
  const batchSize = effectiveBatchSize(params);
  const runContext = { ...context, batchSize };
  const counts = { seed, run, batchSize };
  const errorsList = [];

  const steps = type === "full"
    ? planFor("full", plan)
    : { [type]: plan[type] || 0 };

  if (steps.users) {
    try { counts.users = await simulateUsers(steps.users, random, run, runContext); }
    catch (error) { errorsList.push({ step: "users", message: error.message }); }
  }
  if (steps.products) {
    try { counts.products = await simulateProducts(steps.products, random, run, runContext); }
    catch (error) { errorsList.push({ step: "products", message: error.message }); }
  }
  if (steps.orders) {
    try { counts.orders = await simulateOrders(steps.orders, random, run, runContext); }
    catch (error) { errorsList.push({ step: "orders", message: error.message }); }
  }
  if (steps.addresses) {
    try { counts.addresses = await simulateAddresses(steps.addresses, random, run, runContext); }
    catch (error) { errorsList.push({ step: "addresses", message: error.message }); }
  }
  if (steps.reviews) {
    try { counts.reviews = await simulateReviews(steps.reviews, random, run, runContext); }
    catch (error) { errorsList.push({ step: "reviews", message: error.message }); }
  }
  if (steps.tracking) {
    try { counts.tracking = await simulateTracking(steps.tracking, random, run, runContext); }
    catch (error) { errorsList.push({ step: "tracking", message: error.message }); }
  }

  return {
    counts,
    errors: errorsList,
    status: errorsList.length ? "PARTIAL" : "COMPLETED"
  };
}

async function executeJob(job, type, params, actor, requestId, ip) {
  const startedAt = Date.now();
  const context = {
    requestId,
    jobId: job.id,
    actor,
    ip,
    audit: null
  };
  try {
    const result = await execute(type, planFor(type, params), params, context);
    const finished = await finishJob(job.id, result.status, result.counts, result.errors, startedAt);
    await auditEvent(context, {
      description: `Simulación ${type} ${result.status}`,
      recordId: job.id,
      outcome: result.status === "COMPLETED" ? "SUCCESS" : "ERROR",
      durationMs: Date.now() - startedAt,
      after: result.counts
    });
    return finished;
  } catch (error) {
    const finished = await finishJob(job.id, "FAILED", {}, [{ step: "global", message: error.message }], startedAt);
    await auditEvent(context, {
      description: `Simulación ${type} falló: ${error.message}`,
      recordId: job.id,
      outcome: "ERROR",
      durationMs: Date.now() - startedAt
    });
    return finished;
  }
}

async function run(type, params, actor, context) {
  assertSuperadmin(actor);
  const plan = planFor(type, params);
  assertPlanWithinLimits(plan);
  const total = totalOf(plan);
  if (total === 0) throw errors.unprocessable("Debe solicitar al menos un registro a generar");
  if (params.dryRun) {
    return {
      accepted: false, dryRun: true, type, parameters: { ...params }, plan, total,
      effectiveBatchSize: effectiveBatchSize(params), limits: config.simulation
    };
  }

  const job = await createJob(type, { ...params, plan }, actor, context.requestId);
  await auditEvent({ requestId: context.requestId, jobId: job.id, actor, ip: context.ip }, {
    description: `Solicitud de simulación ${type} aceptada`,
    recordId: job.id,
    after: { parameters: params, plan, total }
  });

  if (total > config.simulation.syncLimit || params.async === true) {
    setImmediate(() => {
      executeJob(job, type, params, actor, context.requestId, context.ip)
        .catch((error) => console.error("Simulación en segundo plano:", error.message));
    });
    return { accepted: true, status: 202, job: { ...job, status: "RUNNING" }, plan, total };
  }

  const finished = await executeJob(job, type, params, actor, context.requestId, context.ip);
  return { accepted: true, status: 200, job: finished, plan, total };
}

async function getJob(id, actor) {
  assertOperations(actor);
  const rows = await query("SELECT * FROM tb_u3_simulation_jobs WHERE id = :id", { id });
  if (!rows.length) throw errors.notFound("Trabajo de simulación no encontrado");
  return rows[0];
}

async function listJobs(queryParams, actor) {
  assertOperations(actor);
  const { page, limit } = pageParams(queryParams, 100);
  const offset = (page - 1) * limit;
  const totalRows = await query("SELECT count(*)::int AS total FROM tb_u3_simulation_jobs");
  const rows = await query(
    `SELECT * FROM tb_u3_simulation_jobs ORDER BY created_at DESC LIMIT :limit OFFSET :offset`,
    { limit, offset }
  );
  return paged(rows, totalRows[0].total, { page, limit });
}

async function statistics(actor) {
  assertOperations(actor);
  const tables = [
    "tb_users", "tb_people", "tbc_categories", "tb_products", "tb_orders", "tbd_order_items",
    "tb_carts", "tbd_cart_items", "tb_user_addresses", "tb_shipments", "tb_payments",
    "tb_refunds", "tb_returns", "tb_order_cancellations", "tb_logs"
  ];
  const sqlCounts = {};
  for (const table of tables) {
    const rows = await query(`SELECT count(*)::int AS total FROM ${table}`);
    sqlCounts[table] = rows[0].total;
  }
  const roles = await query(
    "SELECT role, count(*)::int AS total FROM tb_users GROUP BY role ORDER BY role"
  );
  const orderStatuses = await query(
    "SELECT status_string AS status, count(*)::int AS total FROM tb_orders GROUP BY status_string ORDER BY total DESC"
  );
  const jobs = await query(
    `SELECT status, count(*)::int AS total, COALESCE(avg(duration_ms), 0)::int AS avg_duration_ms
       FROM tb_u3_simulation_jobs GROUP BY status ORDER BY status`
  );

  const nosql = { collections: {}, unavailable: false, invalid_references: {} };
  if (isMongoReady()) {
    const db = getDb();
    for (const name of ["col_users_adress", "col_products_reviews", "col_shipment_tracking", "col_logs"]) {
      nosql.collections[name] = await db.collection(name).countDocuments();
    }
    const userIds = await db.collection("col_users_adress").distinct("user_id", u3Documents);
    const reviewUserIds = await db.collection("col_products_reviews").distinct("user_id", u3Documents);
    const productIds = await db.collection("col_products_reviews").distinct("product_id", u3Documents);
    const orderIds = await db.collection("col_shipment_tracking").distinct("order_id", u3Documents);
    const allUserIds = [...new Set([...userIds, ...reviewUserIds])].filter(Boolean);
    const validUsers = allUserIds.length
      ? await query("SELECT id FROM tb_users WHERE id IN (:ids)", { ids: allUserIds })
      : [];
    const validProducts = productIds.length
      ? await query("SELECT id FROM tb_products WHERE id IN (:ids)", { ids: productIds })
      : [];
    const validOrders = orderIds.length
      ? await query("SELECT id FROM tb_orders WHERE id IN (:ids)", { ids: orderIds })
      : [];
    const validUserSet = new Set(validUsers.map((row) => Number(row.id)));
    const validProductSet = new Set(validProducts.map((row) => Number(row.id)));
    const validOrderSet = new Set(validOrders.map((row) => Number(row.id)));
    nosql.invalid_references = {
      addresses_orphan_users: userIds.filter((id) => !validUserSet.has(Number(id))).length,
      reviews_orphan_users: reviewUserIds.filter((id) => !validUserSet.has(Number(id))).length,
      reviews_orphan_products: productIds.filter((id) => !validProductSet.has(Number(id))).length,
      tracking_orphan_orders: orderIds.filter((id) => !validOrderSet.has(Number(id))).length
    };
  } else {
    nosql.unavailable = true;
  }

  return {
    sql: { tables: sqlCounts, roles, order_statuses: orderStatuses },
    nosql,
    jobs: { by_status: jobs, recent: await query("SELECT id, job_type, status, counts, created_at, duration_ms FROM tb_u3_simulation_jobs ORDER BY created_at DESC LIMIT 10") }
  };
}

module.exports = {
  run,
  getJob,
  listJobs,
  statistics,
  executeJob,
  planFor,
  totalOf,
  effectiveBatchSize,
  insertManyInBatches,
  assertPlanWithinLimits,
  simulateUsers,
  simulateProducts,
  simulateOrders,
  simulateAddresses,
  simulateReviews,
  simulateTracking
};
