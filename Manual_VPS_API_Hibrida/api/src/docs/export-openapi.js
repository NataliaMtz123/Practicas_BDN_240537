"use strict";

/**
 * Exporta el contrato OpenAPI a disco para entregarlo junto con la API.
 * Uso: node src/docs/export-openapi.js [ruta-de-salida]
 */
const fs = require("node:fs");
const path = require("node:path");
const document = require("./openapi");

const output = process.argv[2]
  ? path.resolve(process.cwd(), process.argv[2])
  : path.resolve(__dirname, "../../../docs/openapi.json");

fs.mkdirSync(path.dirname(output), { recursive: true });
fs.writeFileSync(output, `${JSON.stringify(document, null, 2)}\n`, "utf8");
console.log(`OpenAPI exportado en ${output}`);
