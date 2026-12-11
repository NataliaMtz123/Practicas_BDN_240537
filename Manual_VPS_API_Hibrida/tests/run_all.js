"use strict";

/**
 * Ejecutor de la suite de pruebas de la Unidad 3.
 *
 *   node tests/run_all.js            # suite completa (sin motores)
 *   node tests/run_all.js --filter auth
 *
 * No requiere PostgreSQL ni MongoDB. Los casos que dependen de motores o del
 * VPS están en tests/runtime y se ejecutan aparte con variables U3_*.
 */

const fs = require("node:fs");
const path = require("node:path");

const TESTS_DIR = __dirname;
const RESULTS_DIR = path.join(TESTS_DIR, ".artifacts");

function discover() {
  return fs.readdirSync(TESTS_DIR)
    .filter((name) => /^\d{2}_.+\.test\.js$/.test(name))
    .sort();
}

function formatDuration(ms) {
  return `${ms} ms`;
}

async function main() {
  const args = process.argv.slice(2);
  const filterIndex = args.indexOf("--filter");
  const filter = filterIndex >= 0 ? args[filterIndex + 1] : null;

  const files = discover().filter((name) => !filter || name.includes(filter));
  if (!files.length) {
    console.error("No se encontraron archivos de prueba para el filtro indicado.");
    process.exitCode = 2;
    return;
  }

  const startedAt = new Date();
  const suites = [];
  let passed = 0;
  let failed = 0;
  const failures = [];

  for (const file of files) {
    let suite;
    try {
      suite = require(path.join(TESTS_DIR, file));
    } catch (error) {
      failed += 1;
      failures.push({ file, name: "(carga del archivo)", error: error.stack || error.message });
      console.log(`[FAIL] ${file} no se pudo cargar: ${error.message}`);
      continue;
    }

    const tests = suite.tests || {};
    const suiteName = suite.suite || file;
    const suiteStarted = Date.now();
    let suitePassed = 0;
    let suiteFailed = 0;
    console.log(`\n== ${suiteName} (${file}) ==`);

    for (const [name, definition] of Object.entries(tests)) {
      const fn = typeof definition === "function" ? definition : definition.fn;
      const cases = typeof definition === "function" ? [] : (definition.cases || []);
      if (typeof fn !== "function") continue;
      const testStarted = Date.now();
      try {
        await fn();
        passed += 1;
        suitePassed += 1;
        const suffix = cases.length ? ` [${cases.join(", ")}]` : "";
        console.log(`  [OK]   ${name}${suffix} (${formatDuration(Date.now() - testStarted)})`);
      } catch (error) {
        failed += 1;
        suiteFailed += 1;
        const entry = { file, suite: suiteName, name, cases, error: error.stack || error.message };
        failures.push(entry);
        console.log(`  [FAIL] ${name} (${formatDuration(Date.now() - testStarted)})`);
        console.log(String(error.message || error).split("\n").map((line) => `         ${line}`).join("\n"));
      }
    }

    suites.push({
      file,
      suite: suiteName,
      passed: suitePassed,
      failed: suiteFailed,
      duration_ms: Date.now() - suiteStarted
    });
  }

  const finishedAt = new Date();
  const summary = {
    status: failed ? "failed" : "passed",
    started_at: startedAt.toISOString(),
    finished_at: finishedAt.toISOString(),
    duration_ms: finishedAt - startedAt,
    files: suites.length,
    tests: passed + failed,
    passed,
    failed,
    failures,
    suites
  };

  const resultFile = process.env.U3_UNIT_RESULTS_FILE
    ? path.resolve(process.env.U3_UNIT_RESULTS_FILE)
    : path.join(RESULTS_DIR, "unit-results.json");
  fs.mkdirSync(path.dirname(resultFile), { recursive: true });
  fs.writeFileSync(resultFile, `${JSON.stringify(summary, null, 2)}\n`, "utf8");

  console.log("\n============================================================");
  console.log(`Resultado: ${passed} aprobadas, ${failed} fallidas, ${passed + failed} total.`);
  console.log(`Duración: ${formatDuration(summary.duration_ms)}`);
  console.log(`Evidencia local: ${path.relative(process.cwd(), resultFile)}`);
  console.log("============================================================");

  if (failed) process.exitCode = 1;
}

main().catch((error) => {
  console.error("Fallo del ejecutor de pruebas:", error);
  process.exitCode = 1;
});
