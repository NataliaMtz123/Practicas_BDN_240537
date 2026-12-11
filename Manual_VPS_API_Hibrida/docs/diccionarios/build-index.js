"use strict";

const fs = require("node:fs");
const path = require("node:path");

const root = __dirname;
const inputs = [
  { file: "Diccionario_SQL.md", kind: "PostgreSQL", selector: /^##\s+(`?)(tb_|tbc_|tbd_)[^`\s]*\1\s*$/gm },
  { file: "Diccionario_NoSQL.md", kind: "MongoDB", selector: /^##\s+(`?)(col_)[^`\s]*\1\s*$/gm }
];

function escapeHtml(value) {
  return value.replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);
}

function slug(value) {
  return value.toLowerCase().replace(/[^\p{L}\p{N} -]/gu, "").trim().replace(/\s+/g, "-");
}

const entries = [];
for (const input of inputs) {
  const markdown = fs.readFileSync(path.join(root, input.file), "utf8");
  for (const match of markdown.matchAll(input.selector)) {
    const title = match[0].replace(/^##\s+/, "").replaceAll("`", "").trim();
    const after = markdown.slice(match.index + match[0].length).split("\n").filter(Boolean).slice(0, 5);
    const description = after.find((line) => /^\*\*Descripci.n:\*\*|^Fuente:|^Trazabilidad|^Referencia/i.test(line)) || "Consulta el diccionario para campos, tipos, validaciones e índices.";
    const resource = after.find((line) => /Endpoints?\/servicios|REST `|GraphQL `/.test(line)) || "Revisa en el recurso API relacionado.";
    const descriptionText = description.replace(/^\*\*Descripci.n:\*\*\s*/i, "").replace(/^Fuente:\s*/i, "").replace(/\*\*/g, "");
    const resourceText = resource.replace(/^\*\*Endpoints?\/servicios relacionados:\*\*\s*/i, "").replace(/`/g, "").replace(/\*\*/g, "");
    entries.push({ kind: input.kind, title, file: input.file, anchor: slug(title), description: descriptionText, resource: resourceText });
  }
}

const cards = entries.map((entry) => `
      <article class="entry" data-search="${escapeHtml(`${entry.kind} ${entry.title} ${entry.description} ${entry.resource}`.toLowerCase())}">
        <div class="entry-top"><span class="badge ${entry.kind === "PostgreSQL" ? "sql" : "mongo"}">${entry.kind}</span><code>${escapeHtml(entry.title)}</code></div>
        <p>${escapeHtml(entry.description)}</p>
        <small>${escapeHtml(entry.resource)}</small>
        <a href="${encodeURIComponent(entry.file)}#${encodeURIComponent(entry.anchor)}">Abrir definición completa →</a>
      </article>`).join("");

const html = `<!doctype html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Diccionario de datos · API Híbrida U3</title>
<style>
:root{color-scheme:light;--ink:#173b37;--muted:#526d68;--line:#d7e5e1;--wash:#f3f8f6;--accent:#126653}
*{box-sizing:border-box}body{margin:0;background:#f7faf9;color:var(--ink);font:16px/1.55 "Segoe UI",Arial,sans-serif}
header{padding:2.5rem max(1rem,calc((100vw - 1100px)/2));background:#eaf4f1;border-bottom:1px solid var(--line)}
main{max-width:1100px;margin:2rem auto;padding:0 1rem}h1{margin:.2rem 0;color:#12483d}h2{margin-top:2.4rem}.kicker{color:var(--accent);font-weight:700;letter-spacing:.08em;text-transform:uppercase;font-size:.8rem}
.links{display:flex;flex-wrap:wrap;gap:.8rem;margin-top:1rem}.links a,.entry a{color:var(--accent);font-weight:650}.search{width:100%;max-width:640px;padding:.8rem 1rem;border:1px solid #9dbbb3;border-radius:.5rem;font:inherit;background:white}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(270px,1fr));gap:1rem;margin-top:1rem}.entry{background:white;border:1px solid var(--line);border-radius:.7rem;padding:1rem;box-shadow:0 2px 8px #173b3708}.entry p{margin:.8rem 0 .4rem}.entry small{display:block;color:var(--muted);min-height:2.6em;margin-bottom:.7rem}.entry-top{display:flex;align-items:center;gap:.65rem;flex-wrap:wrap}.badge{border-radius:20px;padding:.15rem .55rem;font-size:.76rem;font-weight:700}.sql{background:#e4f3ed;color:#135843}.mongo{background:#e9effb;color:#294b83}code{overflow-wrap:anywhere}.note{color:var(--muted)}
@media print{body{background:white}.search{display:none}.entry{break-inside:avoid;box-shadow:none}}
</style></head><body>
<header><main style="margin:0 auto;padding:0"><div class="kicker">UTXJ · Unidad III · Equipo 7A-IDGDS</div><h1>Diccionario de datos</h1>
<p>Índice consultable de las estructuras PostgreSQL y MongoDB de la API Híbrida E-Commerce. Los ejemplos del diccionario son sintéticos.</p>
<nav class="links"><a href="../archify/README.md">Modelos Archify</a><a href="../schemas/Schemas_NoSQL.md">Schemas NoSQL</a><a href="../matrices/Matriz_Referencias_SQL_NoSQL.md">Correspondencia SQL–NoSQL</a><a href="../openapi.json">Contrato OpenAPI JSON</a><a href="../openapi.yaml">Contrato OpenAPI YAML</a></nav></main></header>
<main><p class="note">${entries.filter((entry) => entry.kind === "PostgreSQL").length} entidades SQL documentadas · ${entries.filter((entry) => entry.kind === "MongoDB").length} colecciones documentadas. Usa el filtro para localizar una tabla, colección, campo, endpoint o regla; abre la definición para consultar todos sus campos y restricciones.</p>
<label for="filter">Buscar</label><br><input id="filter" class="search" type="search" placeholder="Ejemplo: pedidos, tb_orders, BSON, /api/v1/...">
<h2>Índice de entidades</h2><section class="grid" id="entries">${cards}</section><p id="empty" hidden>No hay coincidencias.</p></main>
<script>const input=document.querySelector('#filter'),cards=[...document.querySelectorAll('.entry')],empty=document.querySelector('#empty');input.addEventListener('input',()=>{const q=input.value.trim().toLowerCase();let shown=0;for(const card of cards){const visible=card.dataset.search.includes(q);card.hidden=!visible;if(visible)shown++}empty.hidden=shown>0});</script>
</body></html>`;

const output = path.join(root, "index.html");
fs.writeFileSync(output, html, "utf8");
console.log(`Índice HTML generado: ${entries.length} entidades (${entries.filter((entry) => entry.kind === "PostgreSQL").length} SQL, ${entries.filter((entry) => entry.kind === "MongoDB").length} MongoDB)`);
