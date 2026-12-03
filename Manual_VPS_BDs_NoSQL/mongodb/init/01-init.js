// Ejecutar desde la ra?z del proyecto en un entorno autorizado.
for (const script of ["02_collections_schemas.js", "04_indexes.js", "05_views.js", "07_roles_etl.js"]) {
  load("mongodb/" + script);
}
