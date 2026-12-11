"use strict";

/**
 * Pruebas del servicio GraphQL de continuidad (Unidad 3).
 *
 * No abren conexiones: construyen el esquema con dobles de MongoDB,
 * PostgreSQL y auditoría, y ejecutan resolvers que no dependen de motores.
 * Los casos GQL-01/GQL-02 que requieren persistencia real quedan en
 * tests/runtime y en el catálogo como pendientes de ejecución autorizada.
 */

const {
  assert, loadGraphql, loadGraphqlPackage, signToken, readText
} = require("./helpers");

const { graphql, validateSchema, printSchema, GraphQLSchema } = loadGraphqlPackage("graphql");
const auth = loadGraphql("auth");
const gqlAccess = loadGraphql("access");
const { redact } = loadGraphql("audit");
const { normalizeMongoError } = loadGraphql("errors");
const config = loadGraphql("config");
const { createSchema, ORDER_STATUS_TO_EVENT, EVENT_STATUSES } = loadGraphql("schema");

const BAD_INPUT = "BAD_USER_INPUT";
const UNAUTHENTICATED = "UNAUTHENTICATED";
const FORBIDDEN = "FORBIDDEN";
const UNAVAILABLE = "DATA_SOURCE_UNAVAILABLE";

const ACTORS = {
  superadmin: { id: 1, subject: "1", role: "superadmin", email: "superadmin@xicode.com", authenticated: true },
  admin: { id: 2, subject: "2", role: "admin", email: "admin@xicode.com", authenticated: true },
  support: { id: 3, subject: "3", role: "support", email: "support@xicode.com", authenticated: true },
  seller: { id: 10, subject: "10", role: "seller", email: "seller@demo.local", authenticated: true },
  buyer: { id: 20, subject: "20", role: "buyer", email: "buyer@demo.local", authenticated: true },
  common: { id: 30, subject: "30", role: "common", email: "common@xicode.com", authenticated: true },
  anonymous: auth.ANONYMOUS
};

// ---------------------------------------------------------------------------
// Dobles de infraestructura
// ---------------------------------------------------------------------------

function chain(result) {
  // Doble funcional de cursor: respeta skip/limit para probar la paginación.
  let items = [...result];
  const cursor = {
    sort: () => cursor,
    skip: (count) => { items = items.slice(count); return cursor; },
    limit: (count) => { items = items.slice(0, count); return cursor; },
    maxTimeMS: () => cursor,
    toArray: async () => items
  };
  return cursor;
}

function fakeCollection(documents = []) {
  const state = {
    documents,
    inserted: [],
    updates: [],
    deletes: []
  };
  return {
    state,
    find: (filter) => chain(documents.filter((document) => matches(document, filter))),
    findOne: async (filter) => documents.find((document) => matches(document, filter)) || null,
    countDocuments: async (filter) => documents.filter((document) => matches(document, filter)).length,
    aggregate: () => ({ toArray: async () => [] }),
    insertOne: async (document) => { state.inserted.push(document); documents.push(document); return { insertedId: document._id }; },
    updateOne: async (filter, update) => {
      state.updates.push({ filter, update });
      const document = documents.find((item) => matches(item, filter));
      if (document && update.$set) Object.assign(document, update.$set);
      return { modifiedCount: document ? 1 : 0 };
    },
    deleteOne: async (filter) => {
      state.deletes.push(filter);
      return { deletedCount: 1 };
    }
  };
}

function matches(document, filter) {
  if (!filter || typeof filter !== "object") return true;
  return Object.entries(filter).every(([key, value]) => {
    if (key === "$or") return value.some((clause) => matches(document, clause));
    if (Array.isArray(value?.$in)) return value.$in.includes(document[key]);
    return document[key] === value;
  });
}

function fakeDb({ reviews = [], addresses = [], shipments = [] } = {}) {
  const collections = {
    col_products_reviews: fakeCollection(reviews),
    col_users_adress: fakeCollection(addresses),
    col_shipment_tracking: fakeCollection(shipments),
    col_logs: fakeCollection([])
  };
  return { collections, collection: (name) => collections[name] || fakeCollection() };
}

function fakeAudit() {
  const events = [];
  return {
    events,
    async record(context, event) { events.push({ status: event.status || "success", ...event }); },
    async read(context, collection, description, action) {
      events.push({ operation: "Read", collection, description });
      return action();
    },
    async write(context, event, action) {
      events.push({ status: "pending", ...event });
      const result = await action();
      events.push({ status: "success", ...event });
      return result;
    }
  };
}

function fakeSql(overrides = {}) {
  return {
    available: () => true,
    user: async () => ({ id: 20, status: true, role: "buyer" }),
    product: async () => ({ id: 1, sku: "SKU-1", status: true }),
    order: async () => ({ id: 1, user_id: 20, status_string: "Payed", fulfillment_status: "Pending" }),
    productProvider: async () => null,
    purchased: async () => false,
    sellerOwnsOrder: async () => false,
    orderSellers: async () => [10],
    ...overrides
  };
}

function build(options = {}) {
  const db = options.db || fakeDb();
  const sql = options.sql || fakeSql();
  const audit = options.audit || fakeAudit();
  const schema = createSchema({ db, sql, audit, version: "test-1.0.0" });
  return { db, sql, audit, schema };
}

function firstError(result) {
  assert.ok(result.errors && result.errors.length, "Se esperaba un error GraphQL");
  return result.errors[0];
}

async function run(schema, source, actor = null, extraContext = {}) {
  const contextValue = actor ? { actor, ...extraContext } : { ...extraContext };
  return graphql({ schema, source, contextValue });
}

// ---------------------------------------------------------------------------

module.exports = {
  suite: "08 · GraphQL: esquema, RBAC y validaciones",
  tests: {
    "el esquema es válido y expone queries y mutations de continuidad": () => {
      const { schema } = build();
      assert.ok(schema instanceof GraphQLSchema);
      const problems = validateSchema(schema);
      assert.deepEqual(problems, [], `Esquema inválido: ${problems.map((problem) => problem.message).join("; ")}`);
      const printed = printSchema(schema);
      for (const query of ["serviceInfo", "mensaje", "allReviews", "activeReviews", "reviewsByProduct",
        "reviewsPaginated", "reviewSummary", "userAddresses", "activeAddresses", "sendingTracking",
        "trackingByOrder", "shipmentSummary"]) {
        assert.match(printed, new RegExp(`\\b${query}\\b`), `Falta la query ${query}`);
      }
      for (const mutation of ["createReview", "updateReview", "deleteReview", "createAddress",
        "updateAddress", "deleteAddress", "createShipmentTracking", "updateShipmentTracking",
        "appendTrackingEvent", "deleteShipmentTracking"]) {
        assert.match(printed, new RegExp(`\\b${mutation}\\b`), `Falta la mutation ${mutation}`);
      }
    },

    "serviceInfo y mensaje responden sin motores ni JWT": async () => {
      const { schema } = build();
      const result = await run(schema, `{
        serviceInfo { service version database engines auth }
        mensaje
      }`);
      assert.equal(result.errors, undefined);
      assert.equal(result.data.serviceInfo.service, "ecommerce-u3-graphql");
      assert.equal(result.data.serviceInfo.version, "test-1.0.0");
      assert.deepEqual(result.data.serviceInfo.engines, ["mongodb", "postgresql"]);
      assert.match(result.data.serviceInfo.auth, /JWT HS256/);
      assert.match(result.data.mensaje, /Unidad 3/);
    },

    "GQL-01 un limit inválido responde BAD_USER_INPUT antes de consultar MongoDB": async () => {
      const { schema, db } = build();
      for (const limit of [0, -1, config.maxLimit + 1]) {
        const result = await run(schema, `{ allReviews(limit: ${limit}) { id } }`);
        assert.equal(firstError(result).extensions.code, BAD_INPUT, `limit=${limit}`);
      }
      const page = await run(schema, `{ reviewsPaginated(page: 0) { total } }`);
      assert.equal(firstError(page).extensions.code, BAD_INPUT);
      const product = await run(schema, `{ reviewsByProduct(productId: 0) { id } }`);
      assert.equal(firstError(product).extensions.code, BAD_INPUT);
      assert.equal(db.collections.col_products_reviews.state.inserted.length, 0);
    },

    "el máximo de paginación GraphQL está acotado entre 1 y 500": () => {
      assert.ok(Number.isInteger(config.maxLimit));
      assert.ok(config.maxLimit >= 1 && config.maxLimit <= 500, `maxLimit=${config.maxLimit}`);
      const source = readText("graphql/src/schema.js");
      assert.match(source, /limitValue/);
      assert.match(source, /limit debe estar entre 1 y/);
    },

    "GQL-02 una mutation anónima se rechaza con UNAUTHENTICATED": async () => {
      const { schema, db, audit } = build();
      const result = await run(schema, `mutation {
        createAddress(input: { street: "Calle", exteriorNumber: "1", neighborhood: "Centro",
          city: "Pachuca", state: "Hidalgo", postalCode: "42000" }) { id }
      }`);
      assert.equal(firstError(result).extensions.code, UNAUTHENTICATED);
      assert.equal(db.collections.col_users_adress.state.inserted.length, 0);
      assert.deepEqual(audit.events.map(({ operation, collection, status }) => ({ operation, collection, status })), [
        { operation: "Create", collection: "col_users_adress", status: "denied" }
      ]);
    },

    "GQL-01/NS-02 los domicilios propios exigen identidad y respetan la propiedad": async () => {
      const { schema } = build();
      const anonymous = await run(schema, `{ userAddresses(userId: 20) { id } }`);
      assert.equal(firstError(anonymous).extensions.code, UNAUTHENTICATED);

      const other = await run(schema, `{ userAddresses(userId: 21) { id } }`, ACTORS.buyer);
      assert.equal(firstError(other).extensions.code, FORBIDDEN);

      const moderator = await run(schema, `{ userAddresses(userId: 21) { id } }`, ACTORS.support);
      assert.equal(moderator.errors, undefined);
      assert.deepEqual(moderator.data.userAddresses, []);
    },

    "GQL-01 activeAddresses solo lo consulta soporte o administración": async () => {
      const { schema } = build();
      for (const role of ["seller", "buyer", "common"]) {
        const result = await run(schema, `{ activeAddresses { id } }`, ACTORS[role]);
        assert.equal(firstError(result).extensions.code, FORBIDDEN, role);
      }
      for (const role of ["support", "admin", "superadmin"]) {
        const result = await run(schema, `{ activeAddresses { id } }`, ACTORS[role]);
        assert.equal(result.errors, undefined, role);
      }
    },

    "GQL-02 sendingTracking queda para el vendedor o moderación": async () => {
      const { schema } = build();
      const denied = await run(schema, `{ sendingTracking { id } }`, ACTORS.buyer);
      assert.equal(firstError(denied).extensions.code, FORBIDDEN);
      for (const role of ["seller", "support", "admin", "superadmin"]) {
        const result = await run(schema, `{ sendingTracking { id } }`, ACTORS[role]);
        assert.equal(result.errors, undefined, role);
      }
    },

    "GQL-02 trackingByOrder falla cerrado sin PostgreSQL para no moderadores": async () => {
      const { schema } = build({ sql: fakeSql({ available: () => false }) });
      const result = await run(schema, `{ trackingByOrder(orderId: 1) { total_shipments } }`, ACTORS.buyer);
      assert.equal(firstError(result).extensions.code, UNAVAILABLE);
      assert.match(firstError(result).message, /PostgreSQL/i);
    },

    "GQL-02 un vendedor no actualiza el seguimiento de otro vendedor": async () => {
      const shipments = [{
        _id: "ship-1", shipment_id: "ship-1", order_id: 1, seller_user_id: 11,
        carrier: "Paquetería", tracking_number: "TRK-1", status: "pending", source: "api",
        events: [{ sequence_no: 1, status: "pending" }]
      }];
      const { db } = build({ db: fakeDb({ shipments }) });
      const { schema } = build({ db });
      const result = await run(schema, `mutation {
        updateShipmentTracking(id: "ship-1", carrier: "Otra") { id }
      }`, ACTORS.seller);
      assert.equal(firstError(result).extensions.code, FORBIDDEN);
      assert.equal(db.collections.col_shipment_tracking.state.updates.length, 0);
    },

    "GQL-02 appendTrackingEvent valida el estado antes de escribir": async () => {
      const shipments = [{
        _id: "ship-2", shipment_id: "ship-2", order_id: 1, seller_user_id: 10,
        carrier: "Paquetería", tracking_number: "TRK-2", status: "pending", source: "api",
        events: [{ sequence_no: 1, status: "pending" }]
      }];
      const db = fakeDb({ shipments });
      const { schema } = build({ db });
      const result = await run(schema, `mutation {
        appendTrackingEvent(id: "ship-2", status: "volando") { id }
      }`, ACTORS.seller);
      assert.equal(firstError(result).extensions.code, BAD_INPUT);
      assert.match(firstError(result).message, /status debe ser uno de/);
      assert.equal(db.collections.col_shipment_tracking.state.updates.length, 0);
    },

    "GQL-02 una alta autorizada persiste y deja eventos de auditoría": async () => {
      const db = fakeDb();
      const audit = fakeAudit();
      const { schema } = build({ db, audit, sql: fakeSql() });
      const result = await run(schema, `mutation {
        createAddress(input: { street: "Av. Universidad", exteriorNumber: "100",
          neighborhood: "Centro", city: "Pachuca", state: "Hidalgo", postalCode: "42000" }) {
          address_id street city country_code status
        }
      }`, ACTORS.buyer);
      assert.equal(result.errors, undefined);
      assert.match(result.data.createAddress.address_id, /^graphql:address:/);
      assert.equal(result.data.createAddress.country_code, "MX");
      assert.equal(result.data.createAddress.status, true);
      assert.equal(db.collections.col_users_adress.state.inserted.length, 1);
      const pending = audit.events.filter((event) => event.operation === "Create");
      assert.ok(pending.some((event) => event.status === "pending"), "Falta evento pendiente");
      assert.ok(pending.some((event) => event.status === "success"), "Falta evento de éxito");
      assert.equal(pending.every((event) => event.collection === "col_users_adress"), true);
    },

    "GQL-01 reviewsPaginated calcula páginas sobre las reseñas activas": async () => {
      const reviews = Array.from({ length: 3 }, (_, index) => ({
        _id: `r-${index}`, review_id: `R-${index}`, product_id: 1, user_id: 20 + index,
        rating: 5, comment: "ok", status: true, source: "api", creation_date: new Date("2026-01-01T00:00:00Z")
      }));
      reviews.push({ _id: "legacy", product_id: 1, status: true });
      const { schema } = build({ db: fakeDb({ reviews }) });
      const result = await run(schema, `{ reviewsPaginated(page: 1, limit: 2) {
        total page limit totalPages hasNextPage hasPreviousPage items { id rating }
      } }`);
      assert.equal(result.errors, undefined);
      assert.equal(result.data.reviewsPaginated.total, 3);
      assert.equal(result.data.reviewsPaginated.totalPages, 2);
      assert.equal(result.data.reviewsPaginated.hasNextPage, true);
      assert.equal(result.data.reviewsPaginated.hasPreviousPage, false);
      assert.equal(result.data.reviewsPaginated.items.length, 2);
    },

    "verifyToken acepta HS256 válido y distingue expirado de adulterado": () => {
      const token = signToken({ id: 20, role: "buyer", token_version: 2 });
      const ok = auth.verifyToken(`Bearer ${token}`);
      assert.equal(ok.error, null);
      assert.equal(ok.claims.sub, "20");
      assert.equal(ok.claims.role, "buyer");

      assert.deepEqual(auth.verifyToken(""), { claims: null, error: null });
      assert.deepEqual(auth.verifyToken("Basic abc"), { claims: null, error: null });

      const jwt = loadGraphqlPackage("jsonwebtoken");
      const expired = jwt.sign(
        { sub: "20", role: "buyer", token_version: 2 }, config.jwt.secret,
        { expiresIn: -10, issuer: config.jwt.issuer, audience: config.jwt.audience, algorithm: "HS256" }
      );
      assert.match(auth.verifyToken(`Bearer ${expired}`).error, /expir/i);

      const forged = jwt.sign(
        { sub: "20", role: "buyer", token_version: 2 }, "secreto-de-atacante",
        { issuer: config.jwt.issuer, audience: config.jwt.audience, algorithm: "HS256" }
      );
      assert.match(auth.verifyToken(`Bearer ${forged}`).error, /inválido/i);
    },

    "claimsToActor exige sub numérico positivo y un rol de negocio": () => {
      const actor = auth.claimsToActor({ sub: "10", role: "seller", email: "s@demo.local", token_version: 3 });
      assert.deepEqual(
        { id: actor.id, subject: actor.subject, role: actor.role, tokenVersion: actor.tokenVersion, authenticated: actor.authenticated },
        { id: 10, subject: "10", role: "seller", tokenVersion: 3, authenticated: true }
      );
      assert.equal(auth.claimsToActor({ sub: "0", role: "buyer" }), null);
      assert.equal(auth.claimsToActor({ sub: "abc", role: "buyer" }), null);
      assert.equal(auth.claimsToActor({ sub: "10", role: "not_registered" }), null);
      assert.equal(auth.claimsToActor({ sub: "10", role: "root" }), null);
    },

    "loadActor: anónimo lee público, pero JWT y escritura sin PostgreSQL fallan cerrado": async () => {
      const anonymous = await auth.loadActor({});
      assert.equal(anonymous.role, "not_registered");
      assert.equal(anonymous.authenticated, false);

      let error = null;
      try { await auth.loadActor({}, { write: true }); } catch (caught) { error = caught; }
      assert.equal(error?.extensions?.code, UNAUTHENTICATED);

      const token = signToken({ id: 20, role: "buyer", token_version: 1 });
      const { claims } = auth.verifyToken(`Bearer ${token}`);
      error = null;
      try { await auth.loadActor({ claims }); } catch (caught) { error = caught; }
      assert.equal(error?.extensions?.code, UNAVAILABLE);
      assert.match(error.message, /PostgreSQL/i);

      error = null;
      try { await auth.loadActor({ claims }, { write: true }); } catch (caught) { error = caught; }
      assert.equal(error?.extensions?.code, UNAVAILABLE);
      assert.match(error.message, /PostgreSQL/i);
    },

    "regresión: consultas protegidas GraphQL sin PostgreSQL fallan cerrado y registran fallo de dependencia": async () => {
      const db = fakeDb({
        addresses: [{ _id: "a1", address_id: "a1", user_id: 20, street: "X", status: true }],
        shipments: [{ _id: "s1", shipment_id: "s1", order_id: 99, seller_order_id: 1, seller_user_id: 10, status: "pending" }],
        reviews: [{ _id: "r1", review_id: "r1", product_id: 1, user_id: 20, rating: 5, comment: "ok", status: true, source: "api" }]
      });
      const audit = fakeAudit();
      const { schema } = build({ db, audit, sql: fakeSql({ available: () => false }) });

      const token = signToken({ id: 1, role: "admin", token_version: 1 });
      const { claims } = auth.verifyToken(`Bearer ${token}`);

      // Consultas públicas siguen operando sin PostgreSQL.
      const pub = await run(schema, `{ serviceInfo { service } allReviews(limit: 5) { id rating } }`, null, {});
      assert.equal(pub.errors, undefined);
      assert.equal(pub.data.allReviews.length, 1);

      // Consultas protegidas con JWT sin PostgreSQL fallan cerrado con DATA_SOURCE_UNAVAILABLE y auditan el fallo.
      for (const query of [
        `{ userAddresses(userId: 20) { id } }`,
        `{ activeAddresses { id } }`,
        `{ sendingTracking { id } }`,
        `{ trackingByOrder(orderId: 1) { total_shipments } }`
      ]) {
        const res = await run(schema, query, null, { claims, pg: null });
        assert.equal(firstError(res).extensions.code, UNAVAILABLE, query);
      }
      const depFailures = audit.events.filter((e) => e.status === "error" && /DATA_SOURCE_UNAVAILABLE/.test(e.description));
      assert.equal(depFailures.length, 4, "Cada fallo de dependencia debe registrarse en col_logs");
    },

    "regresión: trackingByOrder no confunde seller_order_id con order_id": async () => {
      const shipments = [{
        _id: "ship-u2", shipment_id: "ship-u2", order_id: 99, seller_order_id: 1,
        seller_user_id: 10, carrier: "Demo", tracking_number: "TRK-U2", status: "pending",
        events: [{ sequence_no: 1, status: "pending" }]
      }];
      const { schema } = build({ db: fakeDb({ shipments }) });
      const res = await run(schema, `{ trackingByOrder(orderId: 1) { order_id total_shipments tracking { id } } }`, ACTORS.admin);
      assert.equal(res.errors, undefined);
      assert.equal(res.data.trackingByOrder.total_shipments, 0);
    },

    "loadActor revalida contra PostgreSQL rol, estado y token_version": async () => {
      const token = signToken({ id: 10, role: "seller", token_version: 4 });
      const { claims } = auth.verifyToken(`Bearer ${token}`);

      const okPool = {
        query: async () => ({ rows: [{ id: 10, email: "seller@demo.local", nickname: "seller", role: "seller", status: true, token_version: 4 }] })
      };
      const actor = await auth.loadActor({ claims, pg: okPool }, { write: true });
      assert.equal(actor.role, "seller");
      assert.equal(actor.email, "seller@demo.local");

      const cases = [
        { row: { id: 10, role: "buyer", status: true, token_version: 4 }, code: UNAUTHENTICATED },
        { row: { id: 10, role: "seller", status: false, token_version: 4 }, code: FORBIDDEN },
        { row: { id: 10, role: "seller", status: true, token_version: 5 }, code: UNAUTHENTICATED },
        { row: null, code: UNAUTHENTICATED }
      ];
      for (const item of cases) {
        const pg = { query: async () => ({ rows: item.row ? [item.row] : [] }) };
        let error = null;
        try { await auth.loadActor({ claims, pg }, { write: true }); } catch (caught) { error = caught; }
        assert.equal(error?.extensions?.code, item.code, JSON.stringify(item.row));
      }

      const broken = { query: async () => { throw new Error("sin conexión"); } };
      let error = null;
      try { await auth.loadActor({ claims, pg: broken }); } catch (caught) { error = caught; }
      assert.equal(error?.extensions?.code, UNAVAILABLE);
    },

    "GQL-02 las reglas de acceso de GraphQL coinciden con la matriz": () => {
      assert.equal(gqlAccess.isModerator(ACTORS.support), true);
      assert.equal(gqlAccess.isModerator(ACTORS.seller), false);
      assert.equal(gqlAccess.isElevated(ACTORS.admin), true);
      assert.equal(gqlAccess.isElevated(ACTORS.support), false);
      for (const role of ["buyer", "common"]) assert.equal(gqlAccess.REVIEW_AUTHORS.has(role), true);
      for (const role of ["superadmin", "admin", "seller"]) assert.equal(gqlAccess.TRACKING_CREATORS.has(role), true);
      assert.equal(gqlAccess.TRACKING_CREATORS.has("buyer"), false);
      assert.equal(auth.requireAuthenticated(ACTORS.buyer), ACTORS.buyer);
      let error = null;
      try { auth.requireAuthenticated(ACTORS.anonymous); } catch (caught) { error = caught; }
      assert.equal(error?.extensions?.code, UNAUTHENTICATED);
    },

    "los estados de pedido y evento se mapean sin ambigüedad": () => {
      assert.deepEqual([...EVENT_STATUSES].sort(),
        ["canceled", "delivered", "in_transit", "pending", "preparing", "returned"]);
      assert.equal(ORDER_STATUS_TO_EVENT.Sent, "in_transit");
      assert.equal(ORDER_STATUS_TO_EVENT.Delivered, "delivered");
      assert.equal(ORDER_STATUS_TO_EVENT.Pending, "pending");
      assert.equal(ORDER_STATUS_TO_EVENT.Canceled, "canceled");
      assert.equal(ORDER_STATUS_TO_EVENT.Returned, "returned");
    },

    "la auditoría GraphQL redacta datos sensibles y normaliza errores de MongoDB": () => {
      const redacted = redact({
        email: "persona@utxj.edu.mx",
        password: "Secreta#1",
        nested: { token: "abc", street: "Calle 1", city: "Pachuca" }
      });
      assert.equal(redacted.email, "[redactado]");
      assert.equal(redacted.password, "[redactado]");
      assert.equal(redacted.nested.token, "[redactado]");
      assert.equal(redacted.nested.street, "[redactado]");
      assert.equal(redacted.nested.city, "Pachuca");

      assert.equal(normalizeMongoError({ code: 121 }).extensions.code, BAD_INPUT);
      assert.equal(normalizeMongoError({ code: 11000 }).extensions.code, "CONFLICT");
      assert.equal(normalizeMongoError({ name: "MongoServerSelectionError" }).extensions.code, UNAVAILABLE);
      assert.equal(normalizeMongoError(new Error("x")).extensions.code, "INTERNAL_SERVER_ERROR");
    },

    "el contexto del servidor GraphQL verifica JWT, request_id e IP de origen": () => {
      const source = readText("graphql/src/server.js");
      assert.match(source, /verifyToken\(raw\.headers\.authorization\)/);
      assert.match(source, /x-request-id/);
      assert.match(source, /randomUUID\(\)/);
      assert.match(source, /sourceIp/);
      assert.match(source, /pg: pgPool/);
      assert.match(source, /app\.get\("\/health"/);
      assert.match(source, /\/graphql/);
      const auditSource = readText("graphql/src/audit.js");
      assert.match(auditSource, /col_logs/);
      assert.match(auditSource, /source: "graphql"/);
      assert.match(auditSource, /request_id/);
      assert.match(auditSource, /outcome/);
    }
  }
};
