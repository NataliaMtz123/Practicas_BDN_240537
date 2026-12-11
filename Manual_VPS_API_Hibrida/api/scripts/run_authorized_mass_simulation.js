"use strict";

// One-time supervised U3 evaluation harness. It generates the account password
// and JWT in memory only, provisions through the project's SQL procedures,
// executes the public REST simulation workflow, then deactivates the account.
// It prints sanitized evidence only; do not add password/token output here.

const { randomBytes, randomUUID } = require("node:crypto");
const path = require("node:path");
const readline = require("node:readline/promises");

const appRoot = process.env.U3_APP_ROOT || process.cwd();
const resolveApp = (name) => require(path.join(appRoot, "src", name));
const { query, withContext, close: closePostgres } = resolveApp("db/postgres");
const { connectMongo, getDb, closeMongo } = resolveApp("db/mongo");
const bcrypt = require(require.resolve("bcryptjs", { paths: [appRoot] }));
const jwt = require(require.resolve("jsonwebtoken", { paths: [appRoot] }));
const config = resolveApp("config/env");

const defaultPlan = {
  users: 200,
  products: 300,
  orders: 150,
  addresses: 200,
  reviews: 400,
  tracking: 150,
  seed: 240537,
  batchSize: 50
};
const overridePlan = process.env.U3_SIMULATION_PLAN_JSON
  ? JSON.parse(process.env.U3_SIMULATION_PLAN_JSON)
  : {};
const plan = Object.freeze({ ...defaultPlan, ...overridePlan });
const entityKeys = ["users", "products", "orders", "addresses", "reviews", "tracking"];
if (Object.keys(overridePlan).some((key) => ![...entityKeys, "seed", "batchSize"].includes(key))
  || entityKeys.some((key) => !Number.isInteger(plan[key]) || plan[key] < 0)) {
  throw new Error("Simulation plan contains invalid or unsupported parameters.");
}
const requestedTotal = entityKeys.reduce((sum, key) => sum + plan[key], 0);
const baseUrl = process.env.U3_TEST_API_URL || "http://127.0.0.1:3000";
const terminal = readline.createInterface({ input: process.stdin, output: process.stderr });
const report = {
  schema_version: 1,
  date_utc: new Date().toISOString(),
  requirement: "Guide U3, phase F p. 9; phases C, G and I supporting checks",
  method: "Authenticated REST calls to the U3 API from its container. Temporary superadmin created with the existing sp_registrar_usuario procedure using the application DB login; a cryptographically random password and JWT remain in process memory only.",
  plan,
  requested_total: requestedTotal,
  steps: {},
  account: { role: "superadmin", password_stored_or_printed: false, database_superuser: false },
  result: "RUNNING"
};

function requestId() { return randomUUID(); }
function delay(ms) { return new Promise((resolve) => setTimeout(resolve, ms)); }

async function api(method, route, { token, body, id } = {}) {
  const correlationId = id || requestId();
  const headers = { "x-request-id": correlationId };
  if (token) headers.authorization = `Bearer ${token}`;
  if (body !== undefined) headers["content-type"] = "application/json";
  const response = await fetch(`${baseUrl}/api/v1${route}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  const raw = await response.text();
  let data;
  try { data = raw ? JSON.parse(raw) : null; } catch { data = { parse_error: true }; }
  return { status: response.status, requestId: response.headers.get("x-request-id") || correlationId, data };
}

async function currentCounts() {
  const sql = await query(`SELECT
    (SELECT count(*)::int FROM tb_users) AS users,
    (SELECT count(*)::int FROM tb_people) AS people,
    (SELECT count(*)::int FROM tb_products) AS products,
    (SELECT count(*)::int FROM tbd_products_categories) AS product_categories,
    (SELECT count(*)::int FROM tbd_products_users_providers) AS product_providers,
    (SELECT count(*)::int FROM tb_orders) AS orders,
    (SELECT count(*)::int FROM tbd_order_items) AS order_items,
    (SELECT count(*)::int FROM tb_logs) AS sql_logs,
    (SELECT count(*)::int FROM tb_u3_simulation_jobs) AS simulation_jobs`);
  const db = getDb();
  const mongo = {};
  for (const name of ["col_users_adress", "col_products_reviews", "col_shipment_tracking", "col_logs"]) {
    mongo[name] = await db.collection(name).countDocuments();
  }
  const synthetic = {};
  for (const name of ["col_users_adress", "col_products_reviews", "col_shipment_tracking"]) {
    synthetic[name] = await db.collection(name).countDocuments({ source: "simulation", demo: true });
  }
  return { sql: sql[0], mongo, mongo_simulation: synthetic };
}

async function queryIds(sql, ids, replacementName = "ids") {
  if (!ids.length) return [];
  return query(sql, { [replacementName]: ids });
}

async function verifyRun(run) {
  const userPattern = `sim_${run}_%`;
  const productPattern = `SIM-${run}-%`;
  const orderPattern = `SIM-${run}-%`;
  const addressPrefix = `SIM-ADR-${run}-`;
  const reviewPrefix = `SIM-REV-${run}-`;
  const shipmentPrefix = `SIM-SHIP-${run}-`;
  const sqlRows = await query(`WITH selected_orders AS (
      SELECT id, total_products, subtotal, shipping_cost, total_cost
        FROM tb_orders WHERE key LIKE :orderPattern
    ), item_totals AS (
      SELECT buyer_order_id, count(*)::int AS item_rows, COALESCE(sum(subtotal),0)::numeric AS calculated_subtotal
        FROM tbd_order_items GROUP BY buyer_order_id
    )
    SELECT
      (SELECT count(*)::int FROM tb_users WHERE nickname LIKE :userPattern) AS users,
      (SELECT count(*)::int FROM tb_people p JOIN tb_users u ON u.id=p.user_id WHERE u.nickname LIKE :userPattern) AS people,
      (SELECT count(*)::int FROM tb_products WHERE sku LIKE :productPattern) AS products,
      (SELECT count(*)::int FROM tbd_products_categories pc JOIN tb_products p ON p.id=pc.product_id WHERE p.sku LIKE :productPattern) AS product_category_links,
      (SELECT count(*)::int FROM tbd_products_users_providers pp JOIN tb_products p ON p.id=pp.product_id WHERE p.sku LIKE :productPattern) AS product_provider_links,
      (SELECT count(*)::int FROM selected_orders) AS orders,
      (SELECT count(*)::int FROM selected_orders o JOIN item_totals i ON i.buyer_order_id=o.id) AS orders_with_items,
      (SELECT count(*)::int FROM tbd_order_items i JOIN selected_orders o ON o.id=i.buyer_order_id) AS order_items,
      (SELECT count(*)::int FROM selected_orders o LEFT JOIN item_totals i ON i.buyer_order_id=o.id
        WHERE i.buyer_order_id IS NULL OR o.total_products <> i.item_rows
          OR abs(o.subtotal-i.calculated_subtotal) > 0.01
          OR abs(o.total_cost-(o.subtotal+o.shipping_cost)) > 0.01) AS incoherent_orders`,
  { userPattern, productPattern, orderPattern });

  const db = getDb();
  const addresses = await db.collection("col_users_adress").find({
    source: "simulation", demo: true, address_id: { $regex: `^${addressPrefix}` }
  }).project({ user_id: 1, address_id: 1 }).toArray();
  const reviews = await db.collection("col_products_reviews").find({
    source: "simulation", demo: true, review_id: { $regex: `^${reviewPrefix}` }
  }).project({ user_id: 1, product_id: 1, product_sku: 1, rating: 1 }).toArray();
  const tracking = await db.collection("col_shipment_tracking").find({
    source: "simulation", demo: true, shipment_id: { $regex: `^${shipmentPrefix}` }
  }).project({ order_id: 1, seller_user_id: 1, status: 1, events: 1 }).toArray();

  const userIds = [...new Set([...addresses.map((x) => Number(x.user_id)), ...reviews.map((x) => Number(x.user_id))])];
  const productIds = [...new Set(reviews.map((x) => Number(x.product_id)))];
  const orderIds = [...new Set(tracking.map((x) => Number(x.order_id)))];
  const users = await queryIds("SELECT id FROM tb_users WHERE id IN (:ids)", userIds);
  const products = await queryIds("SELECT id, sku FROM tb_products WHERE id IN (:ids)", productIds);
  const orders = await queryIds("SELECT id FROM tb_orders WHERE id IN (:ids)", orderIds);
  const sellers = await queryIds(
    "SELECT DISTINCT provider_id AS id FROM tbd_order_items WHERE buyer_order_id IN (:ids) AND provider_id IS NOT NULL",
    orderIds
  );
  const userSet = new Set(users.map((x) => Number(x.id)));
  const productMap = new Map(products.map((x) => [Number(x.id), x.sku]));
  const orderSet = new Set(orders.map((x) => Number(x.id)));
  const sellerSet = new Set(sellers.map((x) => Number(x.id)));

  const refCheck = {
    addresses: { documents: addresses.length, unresolved_users: addresses.filter((x) => !userSet.has(Number(x.user_id))).length },
    reviews: {
      documents: reviews.length,
      unresolved_users: reviews.filter((x) => !userSet.has(Number(x.user_id))).length,
      unresolved_products_or_sku_mismatch: reviews.filter((x) => productMap.get(Number(x.product_id)) !== x.product_sku).length,
      invalid_ratings: reviews.filter((x) => !Number.isInteger(x.rating) || x.rating < 1 || x.rating > 5).length
    },
    tracking: {
      documents: tracking.length,
      unresolved_orders: tracking.filter((x) => !orderSet.has(Number(x.order_id))).length,
      invalid_seller_order_links: tracking.filter((x) => x.seller_user_id != null && !sellerSet.has(Number(x.seller_user_id))).length,
      invalid_or_nonchronological_events: tracking.filter((x) => !Array.isArray(x.events)
        || x.events.some((event, index) => event.sequence_no !== index + 1
          || (index > 0 && new Date(x.events[index - 1].occurred_at) > new Date(event.occurred_at)))).length
    }
  };

  return { sql: sqlRows[0], mongodb: { addresses: addresses.length, reviews: reviews.length, tracking: tracking.length }, references: refCheck };
}

async function auditCounts(rid) {
  const sql = await query(`SELECT outcome, count(*)::int AS total
    FROM tb_logs WHERE request_id=:rid GROUP BY outcome ORDER BY outcome`, { rid });
  const mongo = await getDb().collection("col_logs").find({ request_id: rid })
    .project({ _id: 1, event_id: 1, request_id: 1, actor_id: 1, actor_role: 1, outcome: 1, description: 1, new_data: 1, previous_data: 1 })
    .toArray();
  const containsSecret = mongo.some((event) => /password|authorization|bearer|jwt|secret/i.test(JSON.stringify(event.new_data || {}))
    && JSON.stringify(event.new_data || {}).includes("$2"));
  return { sql_outcomes: sql, mongo_events: mongo.length, mongo_request_id_preserved: mongo.every((event) => event.request_id === rid), secret_value_in_projected_audit: containsSecret };
}

async function main() {
  if (!process.stdin.isTTY) throw new Error("Execution requires an interactive terminal.");
  const answer = await terminal.question("Authorized one-time U3 account + 1,400-entity simulation. Type RUN-U3-ONE-TIME: ");
  terminal.close();
  if (answer !== "RUN-U3-ONE-TIME") throw new Error("Interactive confirmation did not match.");

  const dbIdentity = (await query(`SELECT current_user AS role_name,
      COALESCE((SELECT rolsuper FROM pg_roles WHERE rolname=current_user), true) AS is_superuser`))[0];
  if (dbIdentity.is_superuser || !/^u3_api(?:$|_)/.test(dbIdentity.role_name)) {
    throw new Error("Refusing provisioning unless connected as a non-superuser U3 API DB identity.");
  }
  const procedures = await query(`SELECT proname, has_function_privilege(current_user, oid, 'EXECUTE') AS executable
    FROM pg_proc WHERE proname IN ('sp_registrar_usuario','sp_soft_delete_user') ORDER BY proname`);
  if (procedures.length !== 2 || procedures.some((p) => !p.executable)) {
    throw new Error("The application database identity cannot execute both approved account procedures.");
  }
  report.account.database_identity = dbIdentity.role_name;
  report.account.database_superuser = dbIdentity.is_superuser;
  report.account.procedures = "sp_registrar_usuario / sp_soft_delete_user";
  await connectMongo();
  report.before = await currentCounts();

  const suffix = randomBytes(7).toString("hex");
  const email = `u3-temp-superadmin-${suffix}@example.invalid`;
  const nickname = `u3_temp_${suffix}`;
  const password = randomBytes(32).toString("base64url");
  let passwordHash = await bcrypt.hash(password, 12);
  report.account.creation_request_id = requestId();

  let created = null;
  let token = null;
  try {
    created = await withContext({ actorId: null, actorRole: "not_registered", requestId: report.account.creation_request_id, clientIp: null }, async (transaction) => {
      await query(`CALL sp_registrar_usuario(
        :email, :nickname, :hash, 'superadmin', 'Academic Temporary Account', NULL, NULL, 'MX', NULL
      )`, { email, nickname, hash: passwordHash }, transaction);
      const rows = await query("SELECT id FROM tb_users WHERE email=:email", { email }, transaction);
      if (rows.length !== 1) throw new Error("Procedure did not return exactly one new temporary account.");
      return Number(rows[0].id);
    });
    passwordHash = null;
    report.account.id = created;
    report.account.email_domain = "example.invalid";
    report.account.creation_audit = await query(`SELECT count(*)::int AS events,
        bool_or(actor_role='not_registered' AND actor_id IS NULL) AS unattributed_system_creation,
        bool_or(after_state ? 'password_hash' AND after_state->>'password_hash'='***') AS hash_redacted
      FROM tb_logs WHERE request_id=:rid AND operation='CREATE' AND resource='tb_users' AND record_id=:id`,
    { rid: report.account.creation_request_id, id: String(created) }).then((rows) => rows[0]);
    if (Number(report.account.creation_audit.events) < 1 || !report.account.creation_audit.hash_redacted) {
      throw new Error("Creation trigger audit missing or password hash redaction failed.");
    }

    const login = await api("POST", "/auth/login", { body: { identifier: email, password } });
    report.steps.login = { http: login.status, role: login.data?.user?.role, request_id: login.requestId };
    if (login.status !== 200 || login.data?.user?.role !== "superadmin" || !login.data?.token) {
      throw new Error("Temporary account login did not return an authenticated superadmin.");
    }
    token = login.data.token;
    const claims = jwt.decode(token);
    report.steps.jwt = { claims_valid: Boolean(claims?.sub && claims?.role === "superadmin" && claims?.iat && claims?.exp), role: claims?.role };
    report.steps.auth_me = await api("GET", "/auth/me", { token }).then((r) => ({ http: r.status, request_id: r.requestId, role: r.data?.actor?.role }));
    report.steps.missing_token = await api("GET", "/simulation/jobs").then((r) => ({ http: r.status, request_id: r.requestId }));
    report.steps.tampered_token = await api("GET", "/auth/me", { token: `${token.slice(0, -1)}${token.endsWith("A") ? "B" : "A"}` })
      .then((r) => ({ http: r.status, request_id: r.requestId }));
    report.steps.simulation_statistics = await api("GET", "/simulation/statistics", { token })
      .then((r) => ({ http: r.status, request_id: r.requestId, has_sql: Boolean(r.data?.sql), has_nosql: Boolean(r.data?.nosql) }));

    const dryRun = await api("POST", "/simulation/full", { token, body: { ...plan, dryRun: true } });
    report.steps.dry_run = { http: dryRun.status, total: dryRun.data?.total, plan: dryRun.data?.plan, effective_batch_size: dryRun.data?.effectiveBatchSize, limits: dryRun.data?.limits };
    const expectedBatchSize = Math.min(plan.batchSize, Number(dryRun.data?.limits?.batchSize) || plan.batchSize);
    if (dryRun.status !== 200 || dryRun.data?.total !== requestedTotal
      || dryRun.data?.effectiveBatchSize !== expectedBatchSize) {
      throw new Error("Dry run did not confirm all requested quantities and the effective batch size.");
    }

    const submitted = await api("POST", "/simulation/full", { token, body: { ...plan, async: true } });
    report.steps.submit = { http: submitted.status, request_id: submitted.requestId, accepted: submitted.data?.accepted, total: submitted.data?.total };
    if (submitted.status !== 202 || submitted.data?.accepted !== true || !submitted.data?.job?.id) {
      throw new Error("Simulation endpoint did not accept the asynchronous job with HTTP 202.");
    }
    report.simulation_request_id = submitted.requestId;
    report.job_id = submitted.data.job.id;
    let job;
    const deadline = Date.now() + 10 * 60 * 1000;
    do {
      await delay(500);
      const fetched = await api("GET", `/simulation/jobs/${encodeURIComponent(report.job_id)}`, { token });
      if (fetched.status !== 200) throw new Error(`Job polling returned HTTP ${fetched.status}.`);
      job = fetched.data;
    } while (["RUNNING", "PENDING"].includes(job.status) && Date.now() < deadline);
    report.job = {
      id: job.id,
      type: job.job_type,
      status: job.status,
      request_id: job.request_id,
      created_at: job.created_at,
      finished_at: job.finished_at,
      duration_ms: job.duration_ms,
      parameters: job.parameters,
      counts: job.counts,
      errors: Array.isArray(job.errors) ? job.errors.map((item) => ({ step: item.step, message: String(item.message || "").slice(0, 180) })) : []
    };
    report.simulation_audit_request_id_matches_job = job.request_id === submitted.requestId;
    if (job.status !== "COMPLETED") throw new Error(`Simulation job ended with ${job.status}.`);

    report.after = await currentCounts();
    report.generated = await verifyRun(job.counts.run);
    report.simulation_audit = await auditCounts(submitted.requestId);
    report.simulation_audit.pending_recorded = (report.simulation_audit.sql_outcomes || []).some((row) => row.outcome === "PENDING");
    report.steps.log_query = await api("GET", `/logs/requests/${encodeURIComponent(submitted.requestId)}`, { token })
      .then((r) => ({ http: r.status, request_id: r.requestId }));
    report.steps.superadmin_simulation_gate = { service_test: "previous SIM-05 buyer/admin denied; current superadmin dryRun and job accepted" };
  } finally {
    if (created) {
      report.account.deactivation_request_id = requestId();
      try {
        await withContext({ actorId: created, actorRole: "superadmin", requestId: report.account.deactivation_request_id, clientIp: null },
          (transaction) => query("CALL sp_soft_delete_user(:id, NULL)", { id: created }, transaction));
        const rows = await query(`SELECT status, token_version FROM tb_users WHERE id=:id`, { id: created });
        report.account.deactivated = rows.length === 1 && rows[0].status === false;
        report.account.token_version_after = Number(rows[0]?.token_version);
        report.account.deactivation_audit = await query(`SELECT count(*)::int AS events,
            bool_or(actor_id=:id AND actor_role='superadmin' AND operation='UPDATE') AS actor_and_operation
          FROM tb_logs WHERE request_id=:rid AND resource='tb_users' AND record_id=:id`,
        { id: String(created), rid: report.account.deactivation_request_id }).then((result) => result[0]);
        if (token) {
          report.steps.revoked_session = await api("GET", "/auth/me", { token })
            .then((r) => ({ http: r.status, rejected: r.status === 401 || r.status === 403, request_id: r.requestId }));
        }
        report.account.password_stored_or_printed = false;
        report.account.token_printed_or_stored = false;
      } catch (error) {
        report.account.deactivated = false;
        report.account.cleanup_error = error.message.slice(0, 200);
      }
    }
  }

  report.result = report.account.deactivated
    && report.account.deactivation_audit?.actor_and_operation
    && report.steps.revoked_session?.rejected
    && report.job?.status === "COMPLETED"
    && report.simulation_audit_request_id_matches_job
    && (report.simulation_audit?.sql_outcomes?.length || 0) > 0
    && (report.simulation_audit?.mongo_events || 0) > 0
    && !report.simulation_audit?.secret_value_in_projected_audit
    ? "PASS" : "FAIL";
}

main().catch((error) => {
  report.result = "FAIL";
  report.failure = String(error.message || "UNSPECIFIED_FAILURE").slice(0, 240);
}).finally(async () => {
  try { await closeMongo(); } catch {}
  try { await closePostgres(); } catch {}
  terminal.close();
  process.stdout.write(`${JSON.stringify(report)}\n`);
  if (report.result !== "PASS") process.exitCode = 1;
});
