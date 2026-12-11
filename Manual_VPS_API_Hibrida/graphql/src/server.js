"use strict";

const { randomUUID } = require("node:crypto");
const express = require("express");
const { createHandler } = require("graphql-http/lib/use/express");
const { MongoClient } = require("mongodb");
const { Pool } = require("pg");

const config = require("./config");
const pkg = require("../package.json");
const { verifyToken } = require("./auth");
const { createAudit } = require("./audit");
const { createSqlGateway } = require("./data");
const { createSchema } = require("./schema");

if (!config.mongoUri) {
  console.error("ERROR: falta GRAPHQL_MONGO_URI o MONGO_URI");
  process.exit(1);
}

const mongoClient = new MongoClient(config.mongoUri, {
  maxPoolSize: 10,
  serverSelectionTimeoutMS: 5000
});
const pgPool = config.postgresUrl
  ? new Pool({ connectionString: config.postgresUrl, max: 5, connectionTimeoutMillis: 5000 })
  : null;

const db = mongoClient.db(config.mongoDb);
const sql = createSqlGateway(pgPool);
const audit = createAudit(db);
const schema = createSchema({ db, sql, audit, version: pkg.version });

const app = express();
app.disable("x-powered-by");
// TRUST_PROXY se documenta para el despliegue detrás de Nginx; Express 4 usa
// el valor de la variable o "loopback" por omisión.
if (config.trustProxy && config.trustProxy !== "0") {
  const value = /^\d+$/.test(config.trustProxy) ? Number(config.trustProxy) : config.trustProxy;
  app.set("trust proxy", value);
}

function sourceIp(raw) {
  const forwarded = raw.headers["x-real-ip"] || raw.headers["x-forwarded-for"];
  if (typeof forwarded === "string" && forwarded.trim()) {
    return forwarded.split(",")[0].trim().slice(0, 64);
  }
  return raw.socket?.remoteAddress?.replace(/^::ffff:/, "") || null;
}

const handler = createHandler({
  schema,
  context: (request) => {
    const raw = request.raw;
    const { claims, error } = verifyToken(raw.headers.authorization);
    return {
      authorization: raw.headers.authorization,
      claims,
      authError: error,
      requestId: raw.requestId,
      sourceIp: sourceIp(raw),
      pg: pgPool
    };
  }
});

const SANDBOX_EXAMPLE = `# Agrega el JWT en HTTP Headers:
# { "Authorization": "Bearer <token>" }
query ReseñasDelProducto {
  reviewsByProduct(productId: 1, limit: 10) {
    rating
    comment
    verified_purchase
  }
  reviewSummary(productId: 1) {
    average_rating
    total_reviews
  }
}`;

const SANDBOX_TRACKING = `query SeguimientoDelPedido {
  trackingByOrder(orderId: 1) {
    order_id
    total_shipments
    tracking {
      carrier
      tracking_number
      status
      order_status
      simulation_only
      events {
        sequence_no
        occurred_at
        status
      }
    }
  }
}`;

function sandboxHtml(endpoint, example) {
  return `<!DOCTYPE html>
<html lang="es">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="color-scheme" content="light dark" />
    <title>Apollo Sandbox · GraphQL Unidad 3</title>
    <style>
      html, body { margin: 0; height: 100%; overflow: hidden; background: #ffffff; }
      #sandbox { position: fixed; inset: 0; }
    </style>
  </head>
  <body>
    <div id="sandbox"></div>
    <script src="https://embeddable-sandbox.cdn.apollographql.com/_latest/embeddable-sandbox.umd.production.min.js"></script>
    <script>
      new window.EmbeddedSandbox({
        target: "#sandbox",
        initialEndpoint: window.location.origin + ${JSON.stringify(endpoint)},
        endpointIsEditable: false,
        hideCookieToggle: true,
        initialState: { document: ${JSON.stringify(example)} }
      });
    </script>
  </body>
</html>`;
}

app.get("/", (req, res) => res.redirect("/graphql"));

app.get("/graphql", (req, res, next) => {
  const example = req.query.example === "tracking" ? SANDBOX_TRACKING : SANDBOX_EXAMPLE;
  if (req.query.query || req.query.extensions || req.accepts(["json", "html"]) !== "html") {
    return next();
  }
  res.set("Cache-Control", "no-cache").type("html").send(sandboxHtml("/graphql", example));
});

app.get("/health", async (req, res) => {
  let mongo = false;
  let postgres = !pgPool;
  try {
    await db.command({ ping: 1 });
    mongo = true;
  } catch {
    mongo = false;
  }
  if (pgPool) {
    try {
      await pgPool.query("SELECT 1");
      postgres = true;
    } catch {
      postgres = false;
    }
  }
  const healthy = mongo;
  res.status(healthy ? 200 : 503).json({
    status: healthy ? "ok" : "degraded",
    service: "graphql",
    version: pkg.version,
    database: config.mongoDb,
    dependencies: { mongodb: mongo, postgresql: postgres }
  });
});

app.all("/graphql", (req, res, next) => {
  const supplied = req.get("x-request-id");
  req.requestId = supplied && /^[A-Za-z0-9_.-]{1,80}$/.test(supplied) ? supplied : randomUUID();
  res.set("x-request-id", req.requestId);
  return handler(req, res, next);
});

app.use((req, res) => res.status(404).json({ error: "Ruta no encontrada" }));

let server;
let shuttingDown = false;

async function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`[graphql] ${signal}: cerrando servicio`);
  if (server) await new Promise((resolve) => server.close(resolve));
  await mongoClient.close().catch(() => {});
  if (pgPool) await pgPool.end().catch(() => {});
  process.exit(0);
}

async function start() {
  await mongoClient.connect();
  await db.command({ ping: 1 });
  console.log(`[graphql] MongoDB conectado a ${config.mongoDb}`);
  if (pgPool) {
    try {
      await pgPool.query("SELECT 1");
      console.log("[graphql] PostgreSQL disponible para validaciones de escritura");
    } catch (error) {
      console.warn(`[graphql] PostgreSQL no disponible: ${error.message}. Solo lecturas.`);
    }
  } else {
    console.warn("[graphql] Sin DATABASE_URL: las mutaciones quedarán deshabilitadas.");
  }

  server = app.listen(config.port, "0.0.0.0", () => {
    console.log(`[graphql] Servicio escuchando en el puerto ${config.port}`);
  });
}

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));

start().catch(async (error) => {
  console.error("[graphql] Error al iniciar:", error.message);
  await mongoClient.close().catch(() => {});
  if (pgPool) await pgPool.end().catch(() => {});
  process.exit(1);
});
