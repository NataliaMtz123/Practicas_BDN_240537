"use strict";

const {
  assert, fs, path, projectPath, loadApi
} = require("./helpers");

const { cases } = require("./test_cases");

const EXPECTED_IDS = [
  "AU-01", "AU-02", "AU-03", "AU-04", "AU-05", "AU-06", "AU-07", "AU-08",
  "SQL-01", "SQL-02", "SQL-03", "SQL-04", "SQL-05", "SQL-06", "SQL-07", "SQL-08", "SQL-09", "SQL-10",
  "NS-01", "NS-02", "NS-03", "NS-04", "NS-05", "NS-06", "NS-07", "NS-08", "NS-09", "NS-10", "NS-11", "NS-12",
  "INT-01", "INT-02", "INT-03", "INT-04", "INT-05",
  "GQL-01", "GQL-02",
  "SIM-01", "SIM-02", "SIM-03", "SIM-04", "SIM-05",
  "LOG-01", "LOG-02", "LOG-03", "LOG-04", "LOG-05", "LOG-06",
  "VAL-01", "VAL-02",
  "VPS-01", "VPS-02", "VPS-03"
];

module.exports = {
  suite: "00 · Manifiesto de los 53 casos",
  tests: {
    "el catálogo contiene exactamente los 53 IDs de la guía": () => {
      assert.equal(cases.length, 53);
      const ids = cases.map((item) => item.id);
      assert.equal(new Set(ids).size, ids.length, "Hay IDs duplicados");
      assert.deepEqual([...ids].sort(), [...EXPECTED_IDS].sort());
    },

    "todos los casos declaran área, título, actor, resultado y evidencia": () => {
      for (const item of cases) {
        assert.match(item.id, /^[A-Z]{2,3}-\d{2}$/, `ID inválido: ${item.id}`);
        for (const key of ["area", "title", "actor", "expected", "automation", "test", "evidence"]) {
          assert.equal(typeof item[key], "string", `${item.id} sin ${key}`);
          assert.ok(item[key].trim().length > 0, `${item.id} con ${key} vacío`);
        }
      }
    },

    "la clasificación de automatización es válida": () => {
      const allowed = new Set(["automated", "hybrid", "runtime"]);
      for (const item of cases) {
        assert.ok(allowed.has(item.automation), `${item.id}: automation=${item.automation}`);
      }
      assert.ok(cases.some((item) => item.automation === "automated"));
      assert.ok(cases.some((item) => item.automation === "hybrid"));
      assert.ok(cases.some((item) => item.automation === "runtime"));
    },

    "los casos runtime declaran motivo de pendiente": () => {
      for (const item of cases.filter((entry) => entry.automation === "runtime")) {
        assert.ok(item.pending && item.pending.length > 5, `${item.id} sin justificación de pendiente`);
      }
    },

    "los casos híbridos documentan qué falta para la persistencia real": () => {
      for (const item of cases.filter((entry) => entry.automation === "hybrid")) {
        assert.ok(item.pending && item.pending.length > 5, `${item.id} híbrido sin pendiente explícito`);
      }
    },

    "cada referencia a una suite numerada existe en tests": () => {
      const referenced = new Set();
      for (const item of cases) {
        for (const match of item.test.matchAll(/(\d{2}_[a-z0-9_]+)/g)) referenced.add(match[1]);
      }
      assert.ok(referenced.size >= 8, `Solo ${referenced.size} suites referenciadas`);
      for (const name of referenced) {
        const file = projectPath("tests", `${name}.test.js`);
        assert.ok(fs.existsSync(file), `Falta tests/${name}.test.js`);
      }
    },

    "las áreas cubren identidad, SQL, NoSQL, integración, GraphQL, simulación, auditoría y VPS": () => {
      const areas = new Set(cases.map((item) => item.area));
      for (const area of ["Autenticación", "SQL", "NoSQL", "Integración", "GraphQL", "Simulación", "Auditoría", "Validación", "VPS"]) {
        assert.ok(areas.has(area), `Falta el área ${area}`);
      }
    },

    "la distribución por área coincide con la guía (8/10/12/5/2/5/6/2/3)": () => {
      const count = (area) => cases.filter((item) => item.area === area).length;
      assert.equal(count("Autenticación"), 8);
      assert.equal(count("SQL"), 10);
      assert.equal(count("NoSQL"), 12);
      assert.equal(count("Integración"), 5);
      assert.equal(count("GraphQL"), 2);
      assert.equal(count("Simulación"), 5);
      assert.equal(count("Auditoría"), 6);
      assert.equal(count("Validación"), 2);
      assert.equal(count("VPS"), 3);
    },

    "los siete roles aparecen al menos una vez en los actores": () => {
      const blob = cases.map((item) => `${item.actor} ${item.title}`).join(" ").toLowerCase();
      for (const role of ["superadmin", "admin", "seller", "buyer", "support", "common", "not_registered"]) {
        assert.ok(blob.includes(role), `El rol ${role} no aparece en el catálogo`);
      }
    },

    "el catálogo es consumible por CommonJS y no depende de motores": () => {
      const relative = path.relative(projectPath(), projectPath("tests/test_cases.js")).replace(/\\/g, "/");
      assert.equal(relative, "tests/test_cases.js");
      const again = require("./test_cases");
      assert.strictEqual(again.cases, cases);
      assert.equal(typeof loadApi("config/constants").ROLES.BUYER, "string");
    }
  }
};
