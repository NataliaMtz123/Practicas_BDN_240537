"use strict";

/**
 * Catálogo de los 53 casos de la Fase I de la guía (páginas 13–15).
 *
 * `automation`:
 *   - automated: se ejecuta sin PostgreSQL/MongoDB (unitario, contrato o estático).
 *   - hybrid:    la parte estática/validación se ejecuta aquí; la persistencia
 *                real requiere el entorno Docker y se marca pendiente.
 *   - runtime:   requiere PostgreSQL/MongoDB o el VPS; queda listo en
 *                tests/runtime y pendiente de ejecución autorizada.
 */
const cases = [
  // Identidad y SQL -----------------------------------------------------------
  {
    id: "AU-01", area: "Autenticación", title: "Login válido de las seis identidades autenticadas",
    actor: "superadmin, admin, seller, buyer, support, common", expected: "200; JWT con sub, role, iat y exp",
    automation: "hybrid", test: "01_auth + runtime/login", evidence: "JWT decodificado sin secreto; rol real",
    pending: "La forma y firma del JWT se validan en 01_auth; el login real exige PostgreSQL con el seed de demostración y queda en tests/runtime."
  },
  {
    id: "AU-02", area: "Autenticación", title: "Login con contraseña inválida",
    actor: "Cualquiera", expected: "401; evento DENIED/ERROR sin secretos",
    automation: "hybrid", test: "01_auth + runtime/login", evidence: "Respuesta 401 y evento en tb_logs/col_logs",
    pending: "La redacción de secretos se valida en 01_auth; el evento 401 persistido en tb_logs/col_logs requiere PostgreSQL y MongoDB del entorno runtime."
  },
  {
    id: "AU-03", area: "Autenticación", title: "Acceso sin JWT, vencido o adulterado",
    actor: "not_registered", expected: "401; sin modificación de datos",
    automation: "automated", test: "09_http_smoke", evidence: "Tres respuestas 401 consecutivas"
  },
  {
    id: "AU-04", area: "Autenticación", title: "Visitante consulta catálogo público",
    actor: "not_registered", expected: "200; solo campos públicos",
    automation: "runtime", test: "runtime/http_cases", evidence: "GET /products sin Authorization",
    pending: "Requiere PostgreSQL con catálogo cargado"
  },
  {
    id: "AU-05", area: "Autenticación", title: "common/buyer intenta modificar roles",
    actor: "common, buyer", expected: "403; sin escalamiento",
    automation: "automated", test: "02_validators + 03_rbac", evidence: "register rechaza role; guard elevado falla"
  },
  {
    id: "AU-06", area: "Autenticación", title: "seller intenta editar producto de otro seller",
    actor: "seller", expected: "403 o 404 documentado; sin cambio",
    automation: "automated", test: "03_rbac + 04_openapi", evidence: "Regla de propiedad y respuesta documentada"
  },
  {
    id: "AU-07", area: "Autenticación", title: "support consulta y falla al escribir",
    actor: "support", expected: "Lectura permitida; escritura 403",
    automation: "automated", test: "03_rbac", evidence: "assertOperations vs assertElevated"
  },
  {
    id: "AU-08", area: "Autenticación", title: "admin y superadmin en operación administrativa",
    actor: "admin, superadmin", expected: "Permisos acordes a la matriz; sin escalamiento",
    automation: "automated", test: "03_rbac", evidence: "Jerarquía admin/superadmin verificada"
  },
  {
    id: "SQL-01", area: "SQL", title: "Crear usuario autorizado",
    actor: "admin", expected: "201; fila y hash seguro",
    automation: "hybrid", test: "02_validators + 04_openapi", evidence: "POST /users y bcrypt en tb_users",
    pending: "Requiere PostgreSQL"
  },
  {
    id: "SQL-02", area: "SQL", title: "Registrar email duplicado",
    actor: "admin", expected: "409; sin duplicados",
    automation: "hybrid", test: "04_openapi + 05_sql_artifacts", evidence: "uq_users_email y respuesta 409 documentada",
    pending: "Requiere PostgreSQL"
  },
  {
    id: "SQL-03", area: "SQL", title: "Consultar usuarios con filtros y paginación",
    actor: "admin", expected: "200; datos autorizados y paginados",
    automation: "hybrid", test: "04_openapi + 05_sql_artifacts", evidence: "Parámetros page/limit y roles",
    pending: "Requiere PostgreSQL"
  },
  {
    id: "SQL-04", area: "SQL", title: "Actualizar perfil propio",
    actor: "common", expected: "200/204; cambio permitido",
    automation: "hybrid", test: "02_validators + 04_openapi", evidence: "PATCH /users/{id} con whitelist",
    pending: "Requiere PostgreSQL"
  },
  {
    id: "SQL-05", area: "SQL", title: "Baja lógica de usuario autorizado",
    actor: "admin", expected: "200/204; estado conforme a la regla",
    automation: "hybrid", test: "04_openapi + 05_sql_artifacts", evidence: "status booleano y token_version",
    pending: "Requiere PostgreSQL"
  },
  {
    id: "SQL-06", area: "SQL", title: "Crear producto con vendedor y categoría válidos",
    actor: "seller", expected: "201; vendedor y categoría válidos",
    automation: "hybrid", test: "02_validators + 05_sql_artifacts", evidence: "FK de proveedor/categoría y POST /products",
    pending: "Requiere PostgreSQL"
  },
  {
    id: "SQL-07", area: "SQL", title: "Consultar productos como visitante",
    actor: "not_registered", expected: "200; filtros y paginación",
    automation: "hybrid", test: "04_openapi", evidence: "GET /products público documentado",
    pending: "Requiere PostgreSQL"
  },
  {
    id: "SQL-08", area: "SQL", title: "Actualizar precio/existencia propia",
    actor: "seller", expected: "200/204; cambio persistido",
    automation: "hybrid", test: "03_rbac + 04_openapi", evidence: "Propiedad del producto y PATCH /products/{id}",
    pending: "Requiere PostgreSQL"
  },
  {
    id: "SQL-09", area: "SQL", title: "Producto con precio o referencia inválida",
    actor: "seller", expected: "400/422/409; sin alta",
    automation: "automated", test: "02_validators", evidence: "precio negativo y categoría inválida rechazados"
  },
  {
    id: "SQL-10", area: "SQL", title: "Desactivar producto autorizado",
    actor: "seller/admin", expected: "200/204; integridad preservada",
    automation: "hybrid", test: "04_openapi + 05_sql_artifacts", evidence: "Baja lógica y FKs sin cascada destructiva",
    pending: "Requiere PostgreSQL"
  },

  // NoSQL --------------------------------------------------------------------
  {
    id: "NS-01", area: "NoSQL", title: "Crear domicilio de usuario válido",
    actor: "buyer", expected: "201; referencia SQL existente",
    automation: "hybrid", test: "06_mongo_artifacts + 04_openapi", evidence: "Validador y POST /users/{uid}/addresses",
    pending: "Requiere MongoDB y PostgreSQL"
  },
  {
    id: "NS-02", area: "NoSQL", title: "Consultar domicilios propios",
    actor: "buyer", expected: "200; filtros y propiedad",
    automation: "hybrid", test: "03_rbac + 04_openapi", evidence: "GET /users/{uid}/addresses con assertSelfOrOperations",
    pending: "Requiere MongoDB"
  },
  {
    id: "NS-03", area: "NoSQL", title: "Actualizar domicilio propio",
    actor: "buyer", expected: "200/204; antes y después auditados",
    automation: "hybrid", test: "06_mongo_artifacts", evidence: "last_update y auditoría con previous_data/new_data",
    pending: "Requiere MongoDB"
  },
  {
    id: "NS-04", area: "NoSQL", title: "Desactivar domicilio",
    actor: "buyer", expected: "200/204; integridad histórica",
    automation: "hybrid", test: "06_mongo_artifacts + 04_openapi", evidence: "status=false sin borrar pedidos históricos",
    pending: "Requiere MongoDB"
  },
  {
    id: "NS-05", area: "NoSQL", title: "Crear reseña autorizada",
    actor: "buyer", expected: "201; autor y producto válidos",
    automation: "hybrid", test: "02_validators + 06_mongo_artifacts", evidence: "rating 1–5, producto existente, compra verificada",
    pending: "Requiere MongoDB y PostgreSQL"
  },
  {
    id: "NS-06", area: "NoSQL", title: "Consultar reseñas de producto",
    actor: "not_registered", expected: "200; filtros y paginación",
    automation: "hybrid", test: "06_mongo_artifacts + 04_openapi", evidence: "Índice product_id+status y paginación",
    pending: "Requiere MongoDB"
  },
  {
    id: "NS-07", area: "NoSQL", title: "Editar reseña propia",
    actor: "buyer", expected: "200/204; cambios persistidos",
    automation: "hybrid", test: "03_rbac + 06_mongo_artifacts", evidence: "Autor o moderador; last_update",
    pending: "Requiere MongoDB"
  },
  {
    id: "NS-08", area: "NoSQL", title: "Desactivar reseña autorizada",
    actor: "buyer/admin", expected: "200/204; conforme a política",
    automation: "hybrid", test: "03_rbac + 06_mongo_artifacts", evidence: "Baja lógica y evento de auditoría",
    pending: "Requiere MongoDB"
  },
  {
    id: "NS-09", area: "NoSQL", title: "Crear seguimiento de pedido válido",
    actor: "seller", expected: "201; referencia y estado válidos",
    automation: "hybrid", test: "02_validators + 06_mongo_artifacts", evidence: "order_id, estado y cronología",
    pending: "Requiere MongoDB y PostgreSQL"
  },
  {
    id: "NS-10", area: "NoSQL", title: "Consultar seguimiento autorizado",
    actor: "buyer/seller", expected: "200; historial ordenado",
    automation: "hybrid", test: "03_rbac + 05_sql_artifacts", evidence: "events.sequence_no y acceso por pedido",
    pending: "Requiere MongoDB"
  },
  {
    id: "NS-11", area: "NoSQL", title: "Registrar evento o actualizar estado",
    actor: "seller", expected: "200/201/204; cronología válida",
    automation: "hybrid", test: "02_validators + 06_mongo_artifacts", evidence: "trackingEventSchema y orden de eventos",
    pending: "Requiere MongoDB"
  },
  {
    id: "NS-12", area: "NoSQL", title: "Baja de seguimiento o restricción justificada",
    actor: "admin", expected: "200/204 autorizado o 403/405",
    automation: "hybrid", test: "03_rbac", evidence: "Solo administración elimina; historial protegido",
    pending: "Requiere MongoDB"
  },

  // Integración ---------------------------------------------------------------
  {
    id: "INT-01", area: "Integración", title: "Perfil SQL + domicilios NoSQL",
    actor: "buyer", expected: "200; datos propios coherentes",
    automation: "hybrid", test: "04_openapi", evidence: "GET /users/{id}/profile documentado",
    pending: "Requiere ambos motores"
  },
  {
    id: "INT-02", area: "Integración", title: "Producto SQL + reseñas NoSQL",
    actor: "not_registered", expected: "200; agregados verificables",
    automation: "hybrid", test: "04_openapi + 06_mongo_artifacts", evidence: "GET /products/{id}/detail con resumen",
    pending: "Requiere ambos motores"
  },
  {
    id: "INT-03", area: "Integración", title: "Pedido + seguimiento híbrido",
    actor: "buyer/seller", expected: "Éxito; referencias y request_id común",
    automation: "hybrid", test: "05_sql_artifacts + 08_graphql", evidence: "idempotency_key y tracking_document_id",
    pending: "Requiere ambos motores"
  },
  {
    id: "INT-04", area: "Integración", title: "Documento con ID SQL inexistente",
    actor: "buyer/seller", expected: "4xx; sin documento huérfano",
    automation: "hybrid", test: "02_validators + 06_mongo_artifacts", evidence: "Validación de referencia antes de insertar",
    pending: "Requiere ambos motores"
  },
  {
    id: "INT-05", area: "Integración", title: "Fallo controlado y recuperación",
    actor: "admin", expected: "Error o pendiente explícito; sin duplicados",
    automation: "hybrid", test: "04_openapi + 08_graphql", evidence: "hybrid_status PENDING/FAILED y reconciliación",
    pending: "Requiere simular caída de motor"
  },

  // GraphQL -------------------------------------------------------------------
  {
    id: "GQL-01", area: "GraphQL", title: "Query con filtro, vista o paginación",
    actor: "not_registered/buyer", expected: "Resultado coherente con MongoDB",
    automation: "hybrid", test: "08_graphql", evidence: "reviewsByProduct, reviewSummary y reviewsPaginated",
    pending: "Requiere MongoDB"
  },
  {
    id: "GQL-02", area: "GraphQL", title: "Mutation autorizada y denegada",
    actor: "buyer/seller", expected: "Persistencia y auditoría; error GraphQL cuando corresponda",
    automation: "hybrid", test: "08_graphql", evidence: "JWT, ownership y col_logs",
    pending: "Requiere MongoDB y PostgreSQL"
  },

  // Simulación ----------------------------------------------------------------
  {
    id: "SIM-01", area: "Simulación", title: "Simular usuarios, productos y catálogos",
    actor: "superadmin", expected: "Conteos reales; datos válidos",
    automation: "hybrid", test: "07_simulation + 04_openapi", evidence: "POST /simulation/users y /products",
    pending: "Requiere ambos motores"
  },
  {
    id: "SIM-02", area: "Simulación", title: "Simular pedidos y detalles",
    actor: "superadmin", expected: "Importes y relaciones coherentes",
    automation: "hybrid", test: "07_simulation", evidence: "Totales calculados y tbd_order_items",
    pending: "Requiere ambos motores"
  },
  {
    id: "SIM-03", area: "Simulación", title: "Simular las tres colecciones",
    actor: "superadmin", expected: "Referencias SQL válidas",
    automation: "hybrid", test: "07_simulation + 06_mongo_artifacts", evidence: "addresses, reviews y tracking",
    pending: "Requiere ambos motores"
  },
  {
    id: "SIM-04", area: "Simulación", title: "Simulación coordinada",
    actor: "superadmin", expected: "Volumen justificado; tiempos y resultados",
    automation: "hybrid", test: "07_simulation + 04_openapi", evidence: "POST /simulation/full y job UUID",
    pending: "Requiere ambos motores"
  },
  {
    id: "SIM-05", area: "Simulación", title: "Cantidad inválida o rol no autorizado",
    actor: "superadmin / otros", expected: "4xx; sin ejecución indebida",
    automation: "automated", test: "02_validators + 03_rbac + 07_simulation", evidence: "Límites y guard superadmin"
  },

  // Auditoría -----------------------------------------------------------------
  {
    id: "LOG-01", area: "Auditoría", title: "Consultar bitácora SQL por actor y fecha",
    actor: "admin/support", expected: "Eventos SQL coincidentes",
    automation: "hybrid", test: "04_openapi + 05_sql_artifacts", evidence: "GET /logs/sql con filtros e índices",
    pending: "Requiere PostgreSQL"
  },
  {
    id: "LOG-02", area: "Auditoría", title: "Consultar bitácora NoSQL por operación y rol",
    actor: "admin/support", expected: "Eventos NoSQL coincidentes",
    automation: "hybrid", test: "06_mongo_artifacts + 04_openapi", evidence: "GET /logs/nosql e índices de col_logs",
    pending: "Requiere MongoDB"
  },
  {
    id: "LOG-03", area: "Auditoría", title: "Verificar READ, CREATE, UPDATE y DELETE",
    actor: "admin", expected: "Eventos automáticos; antes/después",
    automation: "hybrid", test: "05_sql_artifacts + 06_mongo_artifacts", evidence: "Triggers SQL y auditoría de servicios",
    pending: "Requiere ambos motores"
  },
  {
    id: "LOG-04", area: "Auditoría", title: "Buscar login fallido y acceso denegado",
    actor: "admin", expected: "Evento trazable sin secreto",
    automation: "hybrid", test: "01_auth + 05_sql_artifacts", evidence: "outcome DENIED y redacción de secretos",
    pending: "Requiere PostgreSQL"
  },
  {
    id: "LOG-05", area: "Auditoría", title: "Correlacionar escritura híbrida",
    actor: "admin", expected: "Mismo request_id en ambos motores",
    automation: "hybrid", test: "05_sql_artifacts + 06_mongo_artifacts", evidence: "request_id en tb_logs y col_logs",
    pending: "Requiere ambos motores"
  },
  {
    id: "LOG-06", area: "Auditoría", title: "Error/fallo parcial y bitácoras restringidas",
    actor: "admin / no autorizado", expected: "Error registrado; acceso indebido denegado",
    automation: "hybrid", test: "03_rbac + 04_openapi", evidence: "Solo superadmin/admin/support leen bitácoras",
    pending: "Requiere ambos motores"
  },

  // Validación ----------------------------------------------------------------
  {
    id: "VAL-01", area: "Validación", title: "JSON inválido o campos no permitidos",
    actor: "Cualquiera", expected: "400/422; sin persistencia",
    automation: "automated", test: "02_validators + 09_http_smoke", evidence: "Zod .strict() y 400 de la API"
  },
  {
    id: "VAL-02", area: "Validación", title: "ID inexistente y paginación inválida",
    actor: "Cualquiera", expected: "404 y 400/422",
    automation: "automated", test: "02_validators + 04_openapi", evidence: "idParam/uuidParam y límites page/limit"
  },

  // VPS -----------------------------------------------------------------------
  {
    id: "VPS-01", area: "VPS", title: "Swagger desde red externa con HTTPS",
    actor: "Docente", expected: "HTTPS funcional y respuesta real",
    automation: "runtime", test: "runtime/vps_checklist", evidence: "Captura y URL real; pendiente de autorización",
    pending: "Sin acceso/URL del VPS confirmados"
  },
  {
    id: "VPS-02", area: "VPS", title: "Reiniciar/recrear sin borrar volúmenes",
    actor: "Equipo", expected: "Datos y configuraciones conservados",
    automation: "runtime", test: "runtime/vps_checklist", evidence: "docker compose ps y consulta posterior",
    pending: "Sin acceso al VPS; prohibido down -v"
  },
  {
    id: "VPS-03", area: "VPS", title: "Health, GraphQL y administradores web",
    actor: "Equipo", expected: "Servicios disponibles; accesos protegidos",
    automation: "runtime", test: "runtime/vps_checklist", evidence: "health, /graphql y paneles restringidos",
    pending: "Sin acceso al VPS confirmado"
  }
];

module.exports = { cases };
