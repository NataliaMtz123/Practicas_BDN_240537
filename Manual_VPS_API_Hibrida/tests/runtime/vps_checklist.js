"use strict";

/**
 * Checklist reproducible del VPS (VPS-01, VPS-02, VPS-03).
 *
 * Reglas de seguridad:
 *   - No ejecuta SSH.
 *   - No ejecuta docker ni docker compose.
 *   - No borra volúmenes ni usa `docker compose down -v`.
 *   - Sin U3_VPS_URL y U3_VPS_AUTHORIZED=true todo queda "pending" y no se
 *     presenta como evidencia real.
 *
 * Uso:
 *   node tests/runtime/vps_checklist.js            # pendiente si falta entorno
 *   node tests/runtime/vps_checklist.js --strict   # sale con 2 si queda pendiente
 *
 * Variables:
 *   U3_VPS_URL             URL pública HTTPS (ej. https://api.xicode.site)
 *   U3_VPS_AUTHORIZED      "true" para ejecutar verificaciones web reales
 *   U3_VPS_HEALTH_URL      opcional; por omisión U3_VPS_URL + /health
 *   U3_VPS_DOCS_URL        opcional; por omisión U3_VPS_URL + /docs/
 *   U3_VPS_GRAPHQL_URL     opcional; por omisión U3_VPS_URL + /graphql
 */

const fs = require("node:fs");
const path = require("node:path");

const OUT_DIR = path.resolve(__dirname, "..", ".artifacts");
const OUT_FILE = path.join(OUT_DIR, "vps-results.json");
const STRICT = process.argv.includes("--strict");

const VPS_URL = String(process.env.U3_VPS_URL || "").trim().replace(/\/+$/, "");
const AUTHORIZED = String(process.env.U3_VPS_AUTHORIZED || "") === "true";

const HEALTH_URL = String(process.env.U3_VPS_HEALTH_URL || (VPS_URL ? `${VPS_URL}/health` : "")).trim();
const DOCS_URL = String(process.env.U3_VPS_DOCS_URL || (VPS_URL ? `${VPS_URL}/docs/` : "")).trim();
const GRAPHQL_URL = String(process.env.U3_VPS_GRAPHQL_URL || (VPS_URL ? `${VPS_URL}/graphql` : "")).trim();

/**
 * Comandos de verificación para el operador. Se imprimen, nunca se ejecutan.
 * `restart` conserva los volúmenes nombrados; se prohíbe `down -v`.
 */
const MANUAL_STEPS = [
  {
    id: "VPS-01",
    title: "Swagger desde red externa con HTTPS",
    steps: [
      "Abrir en un equipo externo: " + (DOCS_URL || "<U3_VPS_URL>/docs/"),
      "Adjuntar captura con la URL visible, el candado HTTPS y /openapi.json respondiendo 200.",
      "Registrar la fecha, el navegador y la red utilizada; no editar la captura."
    ]
  },
  {
    id: "VPS-02",
    title: "Reiniciar/recrear sin borrar volúmenes",
    steps: [
      "En el VPS: docker compose -f docker-compose.u3.yml ps",
      "Guardar salida con volumen(es) y estado (running) antes del reinicio.",
      "docker compose -f docker-compose.u3.yml restart api graphql",
      "docker compose -f docker-compose.u3.yml ps",
      "Consultar /health/ready y verificar que las filas/documentos previos siguen existiendo.",
      "PROHIBIDO: docker compose down -v, docker volume rm o cualquier borrado de datos.",
      "No se ejecuta desde este equipo porque no hay acceso/orden de trabajo autorizada."
    ]
  },
  {
    id: "VPS-03",
    title: "Health, GraphQL y administradores web",
    steps: [
      "Abrir " + (HEALTH_URL || "<U3_VPS_URL>/health") + " y guardar el JSON.",
      "Abrir " + (GRAPHQL_URL || "<U3_VPS_URL>/graphql") + " y ejecutar { serviceInfo { service version engines } }.",
      "Verificar que los paneles administrativos exigen autenticación y no exponen credenciales.",
      "Registrar las cuentas usadas por rol sin incluir contraseñas ni tokens completos."
    ]
  }
];

function writeSummary(summary) {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  fs.writeFileSync(OUT_FILE, `${JSON.stringify(summary, null, 2)}\n`, "utf8");
  console.log(`\nEvidencia local: ${path.relative(process.cwd(), OUT_FILE)}`);
}

async function fetchText(url, options = {}) {
  const response = await fetch(url, {
    ...options,
    redirect: "follow",
    signal: AbortSignal.timeout(20000)
  });
  const text = await response.text();
  let json = null;
  try { json = text ? JSON.parse(text) : null; } catch { json = null; }
  return { status: response.status, url: response.url, headers: response.headers, text, json };
}

function record(results, id, title, status, evidence) {
  results.push({ id, title, status, evidence: evidence || {}, at: new Date().toISOString() });
  console.log(`[${status === "passed" ? "OK" : status.toUpperCase()}] ${id} · ${title}`);
}

async function main() {
  const startedAt = new Date();

  if (!VPS_URL || !AUTHORIZED) {
    const reason = !VPS_URL
      ? "Falta U3_VPS_URL; no hay evidencia remota que registrar."
      : "Falta U3_VPS_AUTHORIZED=true; no se ejecutan verificaciones contra el VPS.";
    const summary = {
      status: "pending",
      reason,
      started_at: startedAt.toISOString(),
      finished_at: new Date().toISOString(),
      remote: { vps_url: VPS_URL || null, authorized: AUTHORIZED },
      cases: [
        { id: "VPS-01", title: "Swagger desde red externa con HTTPS", status: "pending", reason },
        { id: "VPS-02", title: "Reiniciar/recrear sin borrar volúmenes", status: "pending", reason: "Requiere operador con acceso SSH" },
        { id: "VPS-03", title: "Health, GraphQL y administradores web", status: "pending", reason }
      ],
      manual_steps: MANUAL_STEPS,
      safety: [
        "No se ejecutó docker.",
        "No se ejecutó docker compose down -v.",
        "No se modificaron volúmenes ni datos."
      ]
    };
    writeSummary(summary);
    console.log(`[PENDING] ${reason}`);
    console.log("Pasos manuales registrados en el archivo de resultados.");
    process.exitCode = STRICT ? 2 : 0;
    return;
  }

  if (!/^https:\/\//i.test(VPS_URL)) {
    console.error("U3_VPS_URL debe usar HTTPS para VPS-01.");
    process.exitCode = 1;
    return;
  }

  const results = [];
  try {
    const health = await fetchText(HEALTH_URL);
    record(results, "VPS-03/health", "Health remoto por HTTPS",
      health.status === 200 && health.json ? "passed" : "failed",
      { status: health.status, status_field: health.json?.status ?? null, service: health.json?.service ?? null });

    const openapi = await fetchText(`${VPS_URL}/openapi.json`);
    record(results, "VPS-01/openapi", "OpenAPI remoto por HTTPS",
      openapi.status === 200 && openapi.json?.openapi ? "passed" : "failed",
      { status: openapi.status, openapi: openapi.json?.openapi ?? null });

    const docs = await fetchText(DOCS_URL);
    const isHtml = /text\/html/i.test(docs.headers.get("content-type") || "");
    record(results, "VPS-01/docs", "Swagger UI remoto por HTTPS",
      docs.status === 200 && isHtml ? "passed" : "failed",
      { status: docs.status, content_type: docs.headers.get("content-type") || null });

    const graphql = await fetchText(GRAPHQL_URL, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ query: "{ serviceInfo { service version engines } mensaje }" })
    });
    const service = graphql.json?.data?.serviceInfo?.service;
    record(results, "VPS-03/graphql", "GraphQL remoto responde serviceInfo",
      graphql.status === 200 && Boolean(service) ? "passed" : "failed",
      { status: graphql.status, service: service || null, errors: graphql.json?.errors?.length ?? null });

    record(results, "VPS-02", "Reiniciar/recrear sin borrar volúmenes", "pending",
      { reason: "Requiere operador con acceso SSH; no se ejecuta docker desde este equipo" });
  } catch (error) {
    record(results, "VPS", "Alcanzar el VPS", "failed", { message: error.message });
  }

  const failed = results.filter((item) => item.status === "failed").length;
  const pending = results.filter((item) => item.status === "pending").length;
  const summary = {
    status: failed ? "failed" : pending ? "partial" : "passed",
    started_at: startedAt.toISOString(),
    finished_at: new Date().toISOString(),
    remote: { vps_url: VPS_URL, authorized: AUTHORIZED },
    totals: {
      passed: results.filter((item) => item.status === "passed").length,
      failed,
      pending
    },
    cases: results,
    manual_steps: MANUAL_STEPS,
    safety: [
      "No se ejecutó docker.",
      "No se ejecutó docker compose down -v.",
      "No se modificaron volúmenes ni datos."
    ]
  };
  writeSummary(summary);
  console.log(`\nVPS: ${summary.totals.passed} aprobadas, ${failed} fallidas, ${pending} pendientes.`);
  if (failed) process.exitCode = 1;
  else if (pending && STRICT) process.exitCode = 2;
}

main().catch((error) => {
  console.error("Fallo del checklist VPS:", error);
  process.exitCode = 1;
});
