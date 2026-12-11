"use strict";

/**
 * Exporta el mismo contrato OpenAPI fuente a YAML 1.2 sin dependencias.
 * Uso: node src/docs/export-openapi-yaml.js [ruta-de-salida]
 */
const fs = require("node:fs");
const path = require("node:path");
const document = require("./openapi");

function scalar(value) {
  if (value === null) return "null";
  if (typeof value === "string") return JSON.stringify(value);
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  throw new TypeError(`Valor YAML escalar no soportado: ${typeof value}`);
}

function serialize(value, depth = 0) {
  const indent = "  ".repeat(depth);
  if (Array.isArray(value)) {
    if (value.length === 0) return `${indent}[]`;
    return value.map((item) => {
      if (item !== null && typeof item === "object") {
        const nested = serialize(item, depth + 1);
        return `${indent}-\n${nested}`;
      }
      return `${indent}- ${scalar(item)}`;
    }).join("\n");
  }
  if (value !== null && typeof value === "object") {
    const entries = Object.entries(value);
    if (entries.length === 0) return `${indent}{}`;
    return entries.map(([key, item]) => {
      const yamlKey = JSON.stringify(key);
      if (item !== null && typeof item === "object") {
        return `${indent}${yamlKey}:\n${serialize(item, depth + 1)}`;
      }
      return `${indent}${yamlKey}: ${scalar(item)}`;
    }).join("\n");
  }
  return `${indent}${scalar(value)}`;
}

function exportYaml(output = path.resolve(__dirname, "../../../docs/openapi.yaml")) {
  const target = path.resolve(output);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, `---\n${serialize(document)}\n`, "utf8");
  return target;
}

if (require.main === module) {
  const output = process.argv[2]
    ? path.resolve(process.cwd(), process.argv[2])
    : path.resolve(__dirname, "../../../docs/openapi.yaml");
  console.log(`OpenAPI YAML exportado en ${exportYaml(output)}`);
}

module.exports = { serialize, exportYaml };
