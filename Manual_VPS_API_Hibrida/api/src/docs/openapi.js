"use strict";

const config = require("../config/env");
const productionPublicUrl = "https://xicode.site/api240537";
const servers = [{ url: productionPublicUrl, description: "VPS U3 por HTTPS; prefijo /api240537" }];
if (config.publicUrl !== productionPublicUrl) {
  servers.push({ url: config.publicUrl, description: "Servidor configurado (API_PUBLIC_URL)" });
}
if (!servers.some((server) => server.url === "http://localhost:3000")) {
  servers.push({ url: "http://localhost:3000", description: "Desarrollo local" });
}

const json = (schema) => ({ "application/json": { schema } });
const ref = (name) => ({ $ref: `#/components/schemas/${name}` });
const ok = (description, schema = ref("Success")) => ({
  description,
  headers: {
    "X-Request-Id": {
      description: "Identificador generado por el servidor para consultar la trazabilidad de esta solicitud.",
      schema: { type: "string", example: "req-00000000-0000-4000-8000-000000000000" }
    }
  },
  content: json(schema)
});
const created = (description, schema = ref("Success")) => ({ description, content: json(schema) });

const commonErrors = {
  400: ok("Solicitud inválida", ref("Error")),
  401: ok("No autenticado o JWT inválido", ref("Error")),
  403: ok("Permiso denegado", ref("Error")),
  404: ok("Recurso no encontrado", ref("Error")),
  409: ok("Conflicto de estado o unicidad", ref("Error")),
  422: ok("Validación de datos fallida", ref("Error")),
  429: ok("Límite de solicitudes excedido", ref("Error")),
  500: ok("Error interno", ref("Error")),
  503: ok("Dependencia no disponible", ref("Error"))
};

function op({ tag, summary, description, roles, body, params, query, response, status = 200, extraResponses, public: isPublic = false, idempotent = false }) {
  const parameters = [];
  for (const name of params || []) {
    parameters.push({ $ref: `#/components/parameters/${name}` });
  }
  for (const name of query || []) {
    parameters.push({ $ref: `#/components/parameters/${name}` });
  }
  const operation = {
    tags: [tag],
    summary,
    description: [
      description || "Operación REST sobre los recursos del E-Commerce; parámetros y cuerpo se validan según el contrato del endpoint.",
      roles ? `**Roles/autorización:** ${roles}.` : null,
      "**Trazabilidad:** conserva el encabezado `X-Request-Id` de la respuesta para consultar auditoría correlacionada. Los errores incluyen `request_id`.",
      "**Privacidad:** el servicio aplica sus reglas de propiedad y omite credenciales y campos financieros sensibles cuando corresponda."
    ].filter(Boolean).join("\n\n"),
    parameters,
    responses: {
      [status]: ok(status === 201 ? "Recurso creado" : "Operación exitosa", response || ref("Success")),
      ...(extraResponses || {}),
      ...commonErrors
    }
  };
  if (body) operation.requestBody = { required: true, content: json(body) };
  if (idempotent) {
    operation.parameters.push({ $ref: "#/components/parameters/IdempotencyKey" });
  }
  if (!isPublic) operation.security = [{ bearerAuth: [] }];
  return operation;
}

const idPath = ["PathId"];
const userIdPath = ["PathUserId"];
const productIdPath = ["PathProductId"];
const orderIdPath = ["PathOrderId"];
const uuidPath = ["PathUuid"];

const paths = {
  "/health": {
    get: {
      tags: ["Salud"],
      summary: "Estado del servicio (sin secretos)",
      responses: { 200: ok("Servicio activo", ref("Health")) }
    }
  },
  "/ready": {
    get: {
      tags: ["Salud"],
      summary: "Disponibilidad de PostgreSQL y MongoDB",
      responses: {
        200: ok("Dependencias listas o MongoDB degradado", ref("Readiness")),
        503: ok("PostgreSQL no disponible", ref("Readiness"))
      }
    }
  },
  "/openapi.json": {
    get: { tags: ["Salud"], summary: "Documento OpenAPI en JSON", responses: { 200: ok("Contrato OpenAPI") } }
  },
  "/api/v1/health": {
    get: { tags: ["Salud"], summary: "Estado del servicio bajo el prefijo versionado", responses: { 200: ok("Servicio activo", ref("Health")) } }
  },

  "/api/v1/auth/login": {
    post: op({
      tag: "Autenticación", summary: "Iniciar sesión y obtener JWT",
      description: "Acepta correo o nickname. Migra contraseñas legadas MD5 a bcrypt en el primer inicio de sesión correcto.",
      body: ref("LoginRequest"), response: ref("TokenResponse"), public: true
    })
  },
  "/api/v1/auth/register": {
    post: op({
      tag: "Autenticación", summary: "Registrar una cuenta de comprador",
      body: ref("RegisterRequest"), response: ref("TokenResponse"), status: 201, public: true
    })
  },
  "/api/v1/auth/me": {
    get: op({ tag: "Autenticación", summary: "Perfil de la identidad autenticada", roles: "todos los roles autenticados", response: ref("MeResponse") }),
    patch: op({
      tag: "Autenticación", summary: "Actualizar el perfil propio", roles: "todos los roles autenticados",
      body: {
        type: "object", additionalProperties: false,
        properties: {
          nickname: { type: "string", minLength: 3, maxLength: 100, pattern: "^[A-Za-z0-9_.-]+$" },
          given_names: { type: "string", maxLength: 150 }, family_names: { type: "string", maxLength: 150 },
          phone: { type: "string", maxLength: 25 }, country_code: { type: "string", minLength: 2, maxLength: 2 }
        }
      },
      response: ref("MeResponse")
    })
  },
  "/api/v1/auth/password": {
    post: op({ tag: "Autenticación", summary: "Cambiar la contraseña propia", roles: "todos los roles autenticados", body: ref("ChangePasswordRequest") })
  },
  "/api/v1/auth/logout": {
    post: op({ tag: "Autenticación", summary: "Invalidar los JWT emitidos (token_version)", roles: "todos los roles autenticados" })
  },

  "/api/v1/users": {
    get: op({ tag: "Usuarios", summary: "Listar usuarios con filtros y paginación", roles: "superadmin, admin", query: ["Page", "Limit", "Sort", "Order", "Search", "UserRole", "Status"] }),
    post: op({ tag: "Usuarios", summary: "Crear usuario autorizado", roles: "superadmin, admin", body: ref("UserCreate"), status: 201 })
  },
  "/api/v1/users/{id}": {
    get: op({ tag: "Usuarios", summary: "Consultar usuario por ID", roles: "propietario; superadmin, admin, support", params: idPath }),
    patch: op({ tag: "Usuarios", summary: "Actualizar campos permitidos y rol", roles: "superadmin, admin", params: idPath, body: ref("UserUpdate") }),
    delete: op({ tag: "Usuarios", summary: "Baja lógica del usuario", roles: "superadmin, admin", params: idPath })
  },
  "/api/v1/users/{id}/stats": {
    get: op({ tag: "Usuarios", summary: "Estadísticas SQL del usuario", roles: "propietario; superadmin, admin, support", params: idPath })
  },
  "/api/v1/users/{id}/profile": {
    get: op({ tag: "Híbrido", summary: "Perfil híbrido: usuario SQL + domicilios y reseñas NoSQL", roles: "propietario; superadmin, admin, support", params: idPath, response: ref("HybridProfile") })
  },
  "/api/v1/users/{id}/addresses": {
    get: op({ tag: "Usuarios", summary: "Listar domicilios relacionales (tb_user_addresses)", roles: "propietario; superadmin, admin", params: idPath, query: ["Page", "Limit"] }),
    post: op({ tag: "Usuarios", summary: "Crear domicilio relacional", roles: "propietario; superadmin, admin", params: idPath, body: ref("SqlAddressCreate"), status: 201 })
  },
  "/api/v1/users/{id}/addresses/{addressId}": {
    get: op({ tag: "Usuarios", summary: "Consultar domicilio relacional", roles: "propietario; superadmin, admin", params: [...idPath, "PathAddressId"] }),
    patch: op({ tag: "Usuarios", summary: "Actualizar domicilio relacional", roles: "propietario; superadmin, admin", params: [...idPath, "PathAddressId"], body: ref("SqlAddressUpdate") }),
    delete: op({ tag: "Usuarios", summary: "Baja lógica del domicilio relacional", roles: "propietario; superadmin, admin", params: [...idPath, "PathAddressId"] })
  },
  "/api/v1/users/{id}/nosql-addresses": {
    get: op({ tag: "Domicilios NoSQL", summary: "Listar domicilios en col_users_adress", roles: "propietario; superadmin, admin", params: idPath, query: ["Page", "Limit"] }),
    post: op({ tag: "Domicilios NoSQL", summary: "Crear domicilio NoSQL para un usuario SQL existente", roles: "propietario; superadmin, admin", params: idPath, body: ref("MongoAddressCreate"), status: 201 })
  },
  "/api/v1/users/{id}/nosql-addresses/{addressId}": {
    get: op({ tag: "Domicilios NoSQL", summary: "Consultar domicilio NoSQL", roles: "propietario; superadmin, admin", params: [...idPath, "PathAddressId"] }),
    patch: op({ tag: "Domicilios NoSQL", summary: "Actualizar domicilio NoSQL", roles: "propietario; superadmin, admin", params: [...idPath, "PathAddressId"], body: ref("MongoAddressUpdate") }),
    delete: op({ tag: "Domicilios NoSQL", summary: "Desactivar domicilio NoSQL", roles: "propietario; superadmin, admin", params: [...idPath, "PathAddressId"] })
  },

  "/api/v1/products": {
    get: op({ tag: "Productos", summary: "Catálogo público con filtros y paginación", public: true, query: ["Page", "Limit", "Sort", "Order", "Search", "Status", "CategoryId", "SellerId"], response: ref("PagedProducts") }),
    post: op({ tag: "Productos", summary: "Crear producto y asociarlo a vendedor/categorías", roles: "seller (propio), admin, superadmin", body: ref("ProductCreate"), status: 201, response: ref("Product") })
  },
  "/api/v1/products/{id}": {
    get: op({ tag: "Productos", summary: "Consultar producto", params: idPath, public: true, response: ref("Product") }),
    patch: op({ tag: "Productos", summary: "Actualizar precio, existencia u otros campos", roles: "seller propietario, admin, superadmin", params: idPath, body: ref("ProductUpdate") }),
    delete: op({ tag: "Productos", summary: "Baja lógica del producto", roles: "seller propietario, admin, superadmin", params: idPath })
  },
  "/api/v1/products/{id}/detail": {
    get: op({ tag: "Híbrido", summary: "Producto SQL + reseñas NoSQL y calificación agregada", params: idPath, public: true, response: ref("HybridProduct") })
  },
  "/api/v1/products/{id}/categories": {
    get: op({ tag: "Productos", summary: "Consultar categorías activas del producto", params: idPath, public: true })
  },
  "/api/v1/products/{id}/categories/{categoryId}": {
    put: op({ tag: "Productos", summary: "Asignar categoría al producto", description: "Operación idempotente. El vendedor debe ser propietario del producto; administración también puede operar. La relación se reactiva conservando su historial de auditoría.", roles: "seller propietario, admin, superadmin", params: ["PathId", "PathCategoryId"] }),
    delete: op({ tag: "Productos", summary: "Desasignar categoría del producto", description: "Baja lógica de la relación producto-categoría; no elimina el registro histórico.", roles: "seller propietario, admin, superadmin", params: ["PathId", "PathCategoryId"] })
  },
  "/api/v1/products/{id}/providers": {
    get: op({ tag: "Proveedores", summary: "Consultar proveedores asociados al producto", params: idPath, public: true }),
    post: op({ tag: "Proveedores", summary: "Asociar un proveedor seller activo", description: "Solo administración puede cambiar asociaciones. Se valida que el usuario tenga rol seller y que no existan dos propietarios activos.", roles: "admin, superadmin", params: idPath, body: ref("ProductProviderCreate"), status: 201 })
  },
  "/api/v1/products/{id}/providers/{providerId}": {
    patch: op({ tag: "Proveedores", summary: "Actualizar una asociación de proveedor", description: "Solo administración. type_ownership acepta Owner, Reseller o Distributor; no puede asignarse un segundo Owner activo.", roles: "admin, superadmin", params: ["PathId", "PathProviderId"], body: ref("ProductProviderUpdate") }),
    delete: op({ tag: "Proveedores", summary: "Desactivar una asociación de proveedor", description: "Baja lógica. No permite desactivar el único Owner activo.", roles: "admin, superadmin", params: ["PathId", "PathProviderId"] })
  },
  "/api/v1/products/{id}/reviews": {
    get: op({ tag: "Reseñas NoSQL", summary: "Listar reseñas de col_products_reviews", params: idPath, public: true, query: ["Page", "Limit"] }),
    post: op({ tag: "Reseñas NoSQL", summary: "Crear reseña de un producto existente", roles: "cualquier identidad autenticada; compra verificada cuando aplica", params: idPath, body: ref("ReviewCreate"), status: 201 })
  },
  "/api/v1/products/{id}/reviews/{reviewId}": {
    get: op({ tag: "Reseñas NoSQL", summary: "Consultar reseña", params: [...idPath, "PathReviewId"], public: true }),
    patch: op({ tag: "Reseñas NoSQL", summary: "Editar reseña propia o moderar", roles: "autor; admin, superadmin", params: [...idPath, "PathReviewId"], body: ref("ReviewUpdate") }),
    delete: op({ tag: "Reseñas NoSQL", summary: "Desactivar reseña", roles: "autor; admin, superadmin", params: [...idPath, "PathReviewId"] })
  },

  "/api/v1/categories": {
    get: op({ tag: "Categorías", summary: "Listar categorías", public: true, query: ["Page", "Limit", "Search"] }),
    post: op({ tag: "Categorías", summary: "Crear categoría", roles: "admin, superadmin", body: ref("CategoryCreate"), status: 201 })
  },
  "/api/v1/categories/{id}": {
    get: op({ tag: "Categorías", summary: "Consultar categoría", params: idPath, public: true }),
    patch: op({ tag: "Categorías", summary: "Actualizar categoría", roles: "admin, superadmin", params: idPath, body: ref("CategoryUpdate") }),
    delete: op({ tag: "Categorías", summary: "Baja lógica de categoría", roles: "admin, superadmin", params: idPath })
  },

  "/api/v1/orders": {
    get: op({ tag: "Pedidos", summary: "Listar pedidos según rol y propiedad", roles: "buyer/common propias; seller con partidas; admin, superadmin, support", query: ["Page", "Limit", "Status", "HybridStatus"] }),
    post: op({
      tag: "Pedidos", summary: "Crear pedido híbrido (SQL + seguimiento NoSQL)", roles: "buyer, common, admin, superadmin",
      body: ref("OrderCreate"), status: 201, idempotent: true, response: ref("OrderResult"),
      extraResponses: { 202: ok("Pedido SQL confirmado; seguimiento NoSQL pendiente de reconciliación", ref("OrderResult")) }
    })
  },
  "/api/v1/orders/{id}": {
    get: op({ tag: "Pedidos", summary: "Detalle autorizado del pedido", params: orderIdPath, response: ref("OrderDetail") })
  },
  "/api/v1/orders/{id}/status": {
    patch: op({ tag: "Pedidos", summary: "Transición de estado con reglas de negocio", roles: "comprador (cancelar), vendedor (cumplimiento), admin, superadmin, support", params: orderIdPath, body: ref("OrderStatus") })
  },
  "/api/v1/orders/{id}/detail": {
    get: op({ tag: "Híbrido", summary: "Pedido SQL + historial de seguimiento NoSQL", params: orderIdPath, response: ref("HybridOrder") })
  },
  "/api/v1/orders/{id}/items": {
    get: op({ tag: "Pedidos", summary: "Partidas del pedido", params: orderIdPath })
  },
  "/api/v1/orders/{id}/payments": {
    get: op({ tag: "Pagos", summary: "Consultar pagos de un pedido propio o autorizado", description: "Aplica la misma regla de propiedad del pedido y admite paginación.", roles: "comprador propietario, seller del pedido, admin, superadmin, support", params: orderIdPath, query: ["Page", "Limit", "PaymentStatus"] })
  },
  "/api/v1/orders/{id}/shipments": {
    get: op({ tag: "Envíos", summary: "Envíos relacionales del pedido", params: orderIdPath }),
    post: op({ tag: "Envíos", summary: "Registrar envío del pedido", roles: "seller del pedido, admin, superadmin, support", params: orderIdPath, body: ref("ShipmentCreate"), status: 201 })
  },
  "/api/v1/orders/{id}/tracking": {
    get: op({ tag: "Seguimiento NoSQL", summary: "Historial de col_shipment_tracking", params: orderIdPath, query: ["Page", "Limit", "Status"] }),
    post: op({ tag: "Seguimiento NoSQL", summary: "Crear seguimiento de un pedido existente", roles: "seller del pedido, admin, superadmin, support", params: orderIdPath, body: ref("TrackingCreate"), status: 201 })
  },
  "/api/v1/orders/{id}/tracking/retry": {
    post: op({ tag: "Híbrido", summary: "Reintentar el seguimiento pendiente de un pedido", roles: "admin, superadmin, support", params: orderIdPath })
  },
  "/api/v1/orders/{id}/tracking/{trackingId}": {
    get: op({ tag: "Seguimiento NoSQL", summary: "Consultar seguimiento por _id o shipment_id", params: [...orderIdPath, "PathTrackingId"] }),
    patch: op({ tag: "Seguimiento NoSQL", summary: "Añadir evento cronológico o actualizar estado", roles: "seller del pedido, admin, superadmin, support", params: [...orderIdPath, "PathTrackingId"], body: ref("TrackingUpdate") }),
    delete: op({ tag: "Seguimiento NoSQL", summary: "Corrección autorizada de seguimiento", roles: "admin, superadmin", params: [...orderIdPath, "PathTrackingId"] })
  },

  "/api/v1/carts/{userId}": {
    get: op({ tag: "Carritos", summary: "Consultar o crear el carrito del usuario", roles: "propietario; admin, superadmin", params: userIdPath })
  },
  "/api/v1/carts/{userId}/items": {
    post: op({ tag: "Carritos", summary: "Agregar producto al carrito", roles: "propietario; admin, superadmin", params: userIdPath, body: ref("CartItem"), status: 201 })
  },
  "/api/v1/carts/{userId}/items/{productId}": {
    patch: op({ tag: "Carritos", summary: "Cambiar cantidad de una línea", roles: "propietario; admin, superadmin", params: [...userIdPath, "PathProductId"], body: ref("CartItemUpdate") }),
    delete: op({ tag: "Carritos", summary: "Quitar producto del carrito", roles: "propietario; admin, superadmin", params: [...userIdPath, "PathProductId"] })
  },
  "/api/v1/carts/{userId}/checkout": {
    post: op({
      tag: "Carritos", summary: "Convertir el carrito en pedido híbrido", roles: "propietario; admin, superadmin",
      params: userIdPath, body: ref("CheckoutRequest"), status: 201, response: ref("OrderResult"),
      extraResponses: { 202: ok("Pedido SQL confirmado; seguimiento NoSQL pendiente de reconciliación", ref("OrderResult")) }
    })
  },

  "/api/v1/shipments": {
    get: op({ tag: "Envíos", summary: "Listar envíos según rol", query: ["Page", "Limit", "ShipmentStatus", "BuyerOrderId"] })
  },
  "/api/v1/shipments/{id}": {
    get: op({ tag: "Envíos", summary: "Consultar envío", params: idPath }),
    patch: op({ tag: "Envíos", summary: "Actualizar envío con transiciones válidas", roles: "seller del pedido, admin, superadmin, support", params: idPath, body: ref("ShipmentUpdate") })
  },

  "/api/v1/payments": {
    get: op({ tag: "Pagos", summary: "Listar pagos autorizados", query: ["Page", "Limit", "PaymentStatus", "OrderId"] }),
    post: op({ tag: "Pagos", summary: "Registrar pago con idempotencia y transacción", roles: "comprador del pedido, admin, superadmin, support", body: ref("PaymentCreate"), status: 201 })
  },
  "/api/v1/payments/{id}": {
    get: op({ tag: "Pagos", summary: "Consultar pago", params: idPath })
  },
  "/api/v1/payments/{id}/transactions": {
    get: op({ tag: "Pagos", summary: "Consultar transacciones de un pago autorizado", description: "Devuelve campos operativos no secretos y no expone la clave de idempotencia ni mensajes del proveedor.", roles: "comprador propietario, seller del pedido, admin, superadmin, support", params: idPath, query: ["Page", "Limit"] })
  },
  "/api/v1/payments/{id}/status": {
    patch: op({ tag: "Pagos", summary: "Actualizar estado del pago", roles: "admin, superadmin, support", params: idPath, body: ref("PaymentStatus") })
  },
  "/api/v1/refunds": {
    get: op({ tag: "Reembolsos", summary: "Listar reembolsos", query: ["Page", "Limit", "RefundStatus", "PaymentId"] }),
    post: op({ tag: "Reembolsos", summary: "Solicitar reembolso con validación de saldo", roles: "admin, superadmin, support", body: ref("RefundCreate"), status: 201 })
  },
  "/api/v1/refunds/{id}/status": {
    patch: op({ tag: "Reembolsos", summary: "Procesar o rechazar reembolso", roles: "admin, superadmin, support", params: idPath, body: ref("RefundStatus") })
  },
  "/api/v1/returns": {
    get: op({ tag: "Devoluciones", summary: "Listar devoluciones", query: ["Page", "Limit", "ReturnStatus", "BuyerOrderId"] }),
    post: op({ tag: "Devoluciones", summary: "Solicitar devolución de pedido", roles: "comprador del pedido, admin, superadmin, support", body: ref("ReturnCreate"), status: 201 })
  },
  "/api/v1/returns/{id}/status": {
    patch: op({ tag: "Devoluciones", summary: "Actualizar estado de devolución", roles: "seller, admin, superadmin, support", params: idPath, body: ref("ReturnStatus") })
  },
  "/api/v1/cancellations": {
    get: op({ tag: "Cancelaciones", summary: "Listar cancelaciones", query: ["Page", "Limit", "CancellationStatus", "OrderId"] }),
    post: op({ tag: "Cancelaciones", summary: "Solicitar cancelación total o por partidas", roles: "comprador del pedido, admin, superadmin, support", body: ref("CancellationCreate"), status: 201 })
  },
  "/api/v1/cancellations/{id}/status": {
    patch: op({ tag: "Cancelaciones", summary: "Resolver cancelación y reflejar el pedido", roles: "admin, superadmin, support", params: idPath, body: ref("CancellationStatus") })
  },

  "/api/v1/resources/{resource}": {
    get: op({
      tag: "Catálogos y tablas puente", summary: "Consultar un recurso declarativo",
      description: "Recursos: users, people, productsCategories, productsProviders, wishlist, cartItems, orderItems, addressComponents, paymentMethodTypes, paymentMethods, userPaymentMethods, paymentTransactions, cancellationItems, returnItems.",
      params: ["PathResource"], query: ["Page", "Limit"]
    })
  },
  "/api/v1/resources/users/{userId}/payment-methods": {
    get: op({ tag: "Catálogos y tablas puente", summary: "Métodos de pago guardados del usuario", roles: "propietario; admin, superadmin", params: userIdPath }),
    post: op({ tag: "Catálogos y tablas puente", summary: "Registrar método de pago tokenizado (sin datos de tarjeta)", roles: "propietario; admin, superadmin", params: userIdPath, body: ref("UserPaymentMethodCreate"), status: 201 })
  },
  "/api/v1/resources/users/{userId}/payment-methods/{id}": {
    patch: op({ tag: "Métodos de pago guardados", summary: "Actualizar etiqueta o método predeterminado", description: "El método debe pertenecer al usuario de la ruta. Marcarlo como predeterminado desmarca los demás métodos activos del mismo usuario.", roles: "propietario; admin, superadmin", params: ["PathUserId", "PathId"], body: ref("UserPaymentMethodUpdate") }),
    delete: op({ tag: "Catálogos y tablas puente", summary: "Desactivar método de pago guardado", roles: "propietario; admin, superadmin", params: [...userIdPath, "PathId"] })
  },
  "/api/v1/payment-method-types": {
    get: op({ tag: "Catálogos de pago", summary: "Consultar tipos de métodos de pago", query: ["Page", "Limit", "Search", "Status"], public: true }),
    post: op({ tag: "Catálogos de pago", summary: "Crear tipo de método de pago", roles: "admin, superadmin", body: ref("PaymentMethodTypeCreate"), status: 201 })
  },
  "/api/v1/payment-method-types/{id}": {
    get: op({ tag: "Catálogos de pago", summary: "Consultar tipo de método de pago", params: idPath, public: true }),
    patch: op({ tag: "Catálogos de pago", summary: "Actualizar tipo de método de pago", roles: "admin, superadmin", params: idPath, body: ref("PaymentMethodTypeUpdate") }),
    delete: op({ tag: "Catálogos de pago", summary: "Desactivar tipo de método de pago", description: "Baja lógica, preserva referencias históricas.", roles: "admin, superadmin", params: idPath })
  },
  "/api/v1/payment-methods": {
    get: op({ tag: "Catálogos de pago", summary: "Consultar métodos de pago", query: ["Page", "Limit", "Search", "Status"], public: true }),
    post: op({ tag: "Catálogos de pago", summary: "Crear método de pago", roles: "admin, superadmin", body: ref("PaymentMethodCatalogCreate"), status: 201 })
  },
  "/api/v1/payment-methods/{id}": {
    get: op({ tag: "Catálogos de pago", summary: "Consultar método de pago", params: idPath, public: true }),
    patch: op({ tag: "Catálogos de pago", summary: "Actualizar método de pago", roles: "admin, superadmin", params: idPath, body: ref("PaymentMethodCatalogUpdate") }),
    delete: op({ tag: "Catálogos de pago", summary: "Desactivar método de pago", description: "Baja lógica, preserva las referencias en pagos existentes.", roles: "admin, superadmin", params: idPath })
  },
  "/api/v1/wishlist": {
    get: op({ tag: "Catálogos y tablas puente", summary: "Listar favoritos propios", roles: "identidad autenticada" })
  },
  "/api/v1/wishlist/{productId}": {
    post: op({ tag: "Catálogos y tablas puente", summary: "Agregar producto a favoritos", roles: "identidad autenticada", params: productIdPath, status: 201 }),
    delete: op({ tag: "Catálogos y tablas puente", summary: "Quitar producto de favoritos", roles: "identidad autenticada", params: productIdPath })
  },

  "/api/v1/hybrid/users/{id}/profile": {
    get: op({ tag: "Híbrido", summary: "Perfil híbrido (alias)", roles: "propietario; superadmin, admin, support", params: idPath, response: ref("HybridProfile") })
  },
  "/api/v1/hybrid/operations": {
    get: op({ tag: "Híbrido", summary: "Listar operaciones SQL–NoSQL pendientes o fallidas", roles: "admin, superadmin, support", query: ["Page", "Limit", "HybridOperationStatus", "RequestId"] })
  },
  "/api/v1/hybrid/operations/{id}/reconcile": {
    post: op({ tag: "Híbrido", summary: "Reconciliar una operación híbrida pendiente", roles: "admin, superadmin", params: uuidPath })
  },
  "/api/v1/hybrid/consistency": {
    get: op({ tag: "Híbrido", summary: "Contar referencias SQL–NoSQL válidas, inválidas y no resueltas", description: "Consulta de solo lectura para domicilios, reseñas y seguimientos U3. Cuenta por separado documentos históricos, no devuelve datos personales y nunca infiere seller_order_id como order_id. Si un motor falla, status=partial e indica la dependencia no disponible.", roles: "admin, superadmin, support", response: ref("HybridConsistency") })
  },

  "/api/v1/logs": {
    get: op({ tag: "Bitácoras", summary: "Consulta híbrida de tb_logs y col_logs", roles: "superadmin, admin, support", query: ["ActorId", "LogRole", "From", "To", "Operation", "Outcome", "Resource", "RequestId", "Engine", "Page", "Limit", "Sort", "Order"] })
  },
  "/api/v1/logs/sql": {
    get: op({ tag: "Bitácoras", summary: "Eventos de auditoría SQL", roles: "superadmin, admin, support", query: ["ActorId", "LogRole", "From", "To", "Operation", "Outcome", "Resource", "RequestId", "Engine", "Page", "Limit", "Sort", "Order"] })
  },
  "/api/v1/logs/nosql": {
    get: op({ tag: "Bitácoras", summary: "Eventos de auditoría NoSQL", roles: "superadmin, admin, support", query: ["ActorId", "LogRole", "From", "To", "Operation", "Outcome", "Resource", "RequestId", "Engine", "Page", "Limit", "Sort", "Order"] })
  },
  "/api/v1/logs/statistics": {
    get: op({ tag: "Bitácoras", summary: "Resumen por rol, operación, motor, resultado y día", roles: "superadmin, admin, support", query: ["ActorId", "LogRole", "From", "To", "Operation", "Outcome", "Resource", "RequestId", "Engine"] })
  },
  "/api/v1/logs/requests/{requestId}": {
    get: op({ tag: "Bitácoras", summary: "Reconstruir una solicitud en ambos motores por request_id", roles: "superadmin, admin, support", params: ["PathRequestId"] })
  },

  "/api/v1/simulation/users": {
    post: op({ tag: "Simulación", summary: "Generar usuarios sintéticos con roles válidos", roles: "superadmin", body: ref("SimulationRequest") })
  },
  "/api/v1/simulation/products": {
    post: op({ tag: "Simulación", summary: "Generar productos, vendedores y categorías existentes", roles: "superadmin", body: ref("SimulationRequest") })
  },
  "/api/v1/simulation/orders": {
    post: op({ tag: "Simulación", summary: "Generar pedidos y partidas congruentes", roles: "superadmin", body: ref("SimulationRequest") })
  },
  "/api/v1/simulation/addresses": {
    post: op({ tag: "Simulación", summary: "Generar domicilios NoSQL para usuarios SQL válidos", roles: "superadmin", body: ref("SimulationRequest") })
  },
  "/api/v1/simulation/reviews": {
    post: op({ tag: "Simulación", summary: "Generar reseñas NoSQL con referencias válidas", roles: "superadmin", body: ref("SimulationRequest") })
  },
  "/api/v1/simulation/shipment-tracking": {
    post: op({ tag: "Simulación", summary: "Generar seguimientos cronológicos de pedidos", roles: "superadmin", body: ref("SimulationRequest") })
  },
  "/api/v1/simulation/full": {
    post: op({ tag: "Simulación", summary: "Simulación coordinada respetando dependencias", roles: "superadmin", body: ref("SimulationRequest"), response: ref("SimulationResult") })
  },
  "/api/v1/simulation/jobs": {
    get: op({ tag: "Simulación", summary: "Listar trabajos de simulación", roles: "superadmin, admin, support", query: ["Page", "Limit"] })
  },
  "/api/v1/simulation/jobs/{id}": {
    get: op({ tag: "Simulación", summary: "Consultar conteos, duración y errores de un trabajo", roles: "superadmin, admin, support", params: uuidPath })
  },
  "/api/v1/simulation/statistics": {
    get: op({ tag: "Simulación", summary: "Totales, distribución de roles/estados y referencias huérfanas", roles: "superadmin, admin, support" })
  }
};

const components = {
  securitySchemes: {
    bearerAuth: { type: "http", scheme: "bearer", bearerFormat: "JWT" }
  },
  parameters: {
    PathId: { name: "id", in: "path", required: true, schema: { type: "integer", minimum: 1 } },
    PathUserId: { name: "userId", in: "path", required: true, schema: { type: "integer", minimum: 1 } },
    PathProductId: { name: "productId", in: "path", required: true, schema: { type: "integer", minimum: 1 } },
    PathOrderId: { name: "id", in: "path", required: true, schema: { type: "integer", minimum: 1 }, description: "ID del pedido" },
    PathAddressId: { name: "addressId", in: "path", required: true, schema: { type: "string", maxLength: 100 }, description: "ID relacional o _id/shipment_id de MongoDB" },
    PathReviewId: { name: "reviewId", in: "path", required: true, schema: { type: "string" } },
    PathCategoryId: { name: "categoryId", in: "path", required: true, schema: { type: "integer", minimum: 1 } },
    PathProviderId: { name: "providerId", in: "path", required: true, schema: { type: "integer", minimum: 1 } },
    PathTrackingId: { name: "trackingId", in: "path", required: true, schema: { type: "string", description: "_id o shipment_id" } },
    PathUuid: { name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } },
    PathResource: { name: "resource", in: "path", required: true, schema: { type: "string", enum: ["users", "people", "productsCategories", "productsProviders", "wishlist", "cartItems", "orderItems", "addressComponents", "paymentMethodTypes", "paymentMethods", "userPaymentMethods", "paymentTransactions", "cancellationItems", "returnItems"] } },
    PathRequestId: { name: "requestId", in: "path", required: true, schema: { type: "string", maxLength: 80 } },
    Page: { name: "page", in: "query", schema: { type: "integer", minimum: 1, default: 1 } },
    Limit: { name: "limit", in: "query", schema: { type: "integer", minimum: 1, maximum: 100, default: 20 } },
    Sort: { name: "sort", in: "query", schema: { type: "string" } },
    Order: { name: "order", in: "query", schema: { type: "string", enum: ["asc", "desc"] } },
    Search: { name: "search", in: "query", schema: { type: "string", maxLength: 120 } },
    Status: { name: "status", in: "query", schema: { type: "boolean" } },
    UserRole: { name: "role", in: "query", schema: { type: "string", enum: ["superadmin", "admin", "seller", "buyer", "support", "common", "not_registered"] } },
    HybridStatus: { name: "hybrid_status", in: "query", schema: { type: "string", enum: ["PENDING", "SYNCED", "FAILED"] } },
    HybridOperationStatus: { name: "status", in: "query", schema: { type: "string", enum: ["PENDING", "SYNCED", "FAILED"] } },
    CategoryId: { name: "category_id", in: "query", schema: { type: "integer" } },
    SellerId: { name: "seller_id", in: "query", schema: { type: "integer" } },
    ShipmentStatus: { name: "shipment_status", in: "query", schema: { type: "string", enum: ["Pending", "LabelCreated", "ReadyToShip", "InTransit", "OutForDelivery", "Delivered", "DeliveryFailed", "Lost", "Returned"] } },
    BuyerOrderId: { name: "buyer_order_id", in: "query", schema: { type: "integer" } },
    PaymentStatus: { name: "payment_status", in: "query", schema: { type: "string" } },
    OrderId: { name: "order_id", in: "query", schema: { type: "integer" } },
    RefundStatus: { name: "refund_status", in: "query", schema: { type: "string" } },
    PaymentId: { name: "payment_id", in: "query", schema: { type: "integer" } },
    ReturnStatus: { name: "return_status", in: "query", schema: { type: "string" } },
    CancellationStatus: { name: "cancellation_status", in: "query", schema: { type: "string" } },
    RequestId: { name: "request_id", in: "query", schema: { type: "string" } },
    ActorId: { name: "actor_id", in: "query", schema: { type: "integer", minimum: 1 } },
    LogRole: { name: "role", in: "query", schema: { type: "string", enum: ["superadmin", "admin", "seller", "buyer", "support", "common", "not_registered"] } },
    From: { name: "from", in: "query", schema: { type: "string", format: "date-time" } },
    To: { name: "to", in: "query", schema: { type: "string", format: "date-time" } },
    Operation: { name: "operation", in: "query", schema: { type: "string", example: "UPDATE" } },
    Outcome: { name: "outcome", in: "query", schema: { type: "string", enum: ["SUCCESS", "DENIED", "ERROR", "PENDING"] } },
    Resource: { name: "resource", in: "query", schema: { type: "string" } },
    Engine: { name: "engine", in: "query", schema: { type: "string", example: "mongodb" } },
    IdempotencyKey: { name: "Idempotency-Key", in: "header", schema: { type: "string", maxLength: 140 }, description: "También puede enviarse en el cuerpo como idempotency_key" }
  },
  schemas: {
    ProductProviderCreate: {
      type: "object", additionalProperties: false, required: ["user_id"],
      properties: {
        user_id: { type: "integer", minimum: 1, description: "ID de una cuenta seller activa" },
        type_ownership: { type: "string", enum: ["Owner", "Reseller", "Distributor"], default: "Reseller" },
        avalaible_date: { type: "string", format: "date-time" }
      },
      example: { user_id: 20001, type_ownership: "Reseller" }
    },
    ProductProviderUpdate: {
      type: "object", additionalProperties: false, minProperties: 1,
      properties: {
        type_ownership: { type: "string", enum: ["Owner", "Reseller", "Distributor"] },
        status: { type: "boolean" },
        avalaible_date: { type: "string", format: "date-time" }
      },
      example: { status: true }
    },
    PaymentMethodTypeCreate: {
      type: "object", additionalProperties: false, required: ["code", "description"],
      properties: { code: { type: "string", maxLength: 30, pattern: "^[A-Za-z0-9_-]+$" }, description: { type: "string", minLength: 1 }, status: { type: "boolean", default: true } },
      example: { code: "WALLET", description: "Billetera digital", status: true }
    },
    PaymentMethodTypeUpdate: {
      type: "object", additionalProperties: false, minProperties: 1,
      properties: { code: { type: "string", maxLength: 30, pattern: "^[A-Za-z0-9_-]+$" }, description: { type: "string", minLength: 1 }, status: { type: "boolean" } },
      example: { description: "Billetera digital compatible" }
    },
    PaymentMethodCatalogCreate: {
      type: "object", additionalProperties: false, required: ["name"],
      properties: { name: { type: "string", minLength: 1, maxLength: 60 }, description: { type: "string", maxLength: 255, nullable: true }, status: { type: "boolean", default: true } },
      example: { name: "Tarjeta tokenizada", description: "Proveedor de pagos simulado", status: true }
    },
    PaymentMethodCatalogUpdate: {
      type: "object", additionalProperties: false, minProperties: 1,
      properties: { name: { type: "string", minLength: 1, maxLength: 60 }, description: { type: "string", maxLength: 255, nullable: true }, status: { type: "boolean" } },
      example: { description: "Proveedor validado" }
    },
    UserPaymentMethodUpdate: {
      type: "object", additionalProperties: false, minProperties: 1,
      properties: { label: { type: "string", maxLength: 100, nullable: true }, is_default: { type: "boolean" } },
      example: { label: "Tarjeta de prueba", is_default: true }
    },
    HybridConsistency: {
      type: "object", required: ["status", "references"],
      properties: {
        status: { type: "string", enum: ["complete", "partial"] },
        generated_at: { type: "string", format: "date-time" },
        scope: { type: "string" },
        sql: { type: "object", additionalProperties: true },
        mongodb: { type: "object", additionalProperties: true },
        references: {
          type: "object",
          properties: {
            addresses: { $ref: "#/components/schemas/ReferenceCounts" },
            reviews: { $ref: "#/components/schemas/ReferenceCounts" },
            tracking: { $ref: "#/components/schemas/ReferenceCounts" }
          }
        }
      },
      example: {
        status: "complete",
        scope: "Solo documentos U3 tipados; seller_order_id no se convierte en order_id",
        references: {
          addresses: { total: 12, operational: 2, valid: 2, invalid: 0, unresolved: 10, historical_preserved: 10 },
          reviews: { total: 14, operational: 4, valid: 4, invalid: 0, unresolved: 10, historical_preserved: 10 },
          tracking: { total: 12, operational: 2, valid: 2, invalid: 0, unresolved: 10, historical_preserved: 10 }
        }
      }
    },
    ReferenceCounts: {
      type: "object", required: ["total", "operational", "valid", "invalid", "unresolved", "historical_preserved"],
      properties: {
        total: { type: "integer", minimum: 0 }, operational: { type: "integer", minimum: 0 },
        valid: { type: "integer", minimum: 0 }, invalid: { type: "integer", minimum: 0 },
        unresolved: { type: "integer", minimum: 0 }, historical_preserved: { type: "integer", minimum: 0 }
      }
    },
    Success: { type: "object", additionalProperties: true },
    Error: {
      type: "object",
      required: ["error"],
      properties: {
        error: {
          type: "object",
          properties: {
            code: { type: "string", example: "VALIDATION_ERROR" },
            message: { type: "string", example: "Datos inválidos" },
            details: {},
            request_id: { type: "string" }
          }
        }
      }
    },
    Health: {
      type: "object",
      properties: {
        status: { type: "string", example: "ok" },
        service: { type: "string", example: "ecommerce-u3-api" },
        version: { type: "string", example: "1.0.0" },
        uptime_seconds: { type: "integer" },
        timestamp: { type: "string", format: "date-time" }
      }
    },
    Readiness: {
      type: "object",
      properties: {
        status: { type: "string", enum: ["ready", "degraded", "not_ready"] },
        checks: { type: "object", additionalProperties: true },
        timestamp: { type: "string", format: "date-time" }
      }
    },
    LoginRequest: {
      type: "object", required: ["identifier", "password"],
      properties: {
        identifier: { type: "string", example: "test-user@example.invalid", description: "Correo de prueba sintético o nickname; usa una identidad autorizada." },
        password: { type: "string", format: "password", description: "Credencial de prueba proporcionada por canal autorizado; no se incluye un ejemplo fijo." }
      }
    },
    RegisterRequest: {
      type: "object", required: ["email", "nickname", "password"],
      properties: {
        email: { type: "string", format: "email" },
        nickname: { type: "string", minLength: 3, maxLength: 100 },
        password: { type: "string", format: "password", minLength: 8 },
        given_names: { type: "string" },
        family_names: { type: "string" },
        phone: { type: "string" },
        country_code: { type: "string", minLength: 2, maxLength: 2, example: "MX" }
      }
    },
    TokenResponse: {
      type: "object",
      properties: {
        token: { type: "string" },
        token_type: { type: "string", example: "Bearer" },
        expires_in: { type: "string", example: "8h" },
        user: ref("User")
      }
    },
    MeResponse: {
      type: "object",
      properties: { user: ref("User"), actor: { type: "object", additionalProperties: true } }
    },
    ChangePasswordRequest: {
      type: "object", required: ["current_password", "new_password"],
      properties: {
        current_password: { type: "string", format: "password" },
        new_password: { type: "string", format: "password", minLength: 8 }
      }
    },
    User: {
      type: "object",
      properties: {
        id: { type: "integer" }, email: { type: "string", format: "email" },
        nickname: { type: "string" }, role: { type: "string" }, status: { type: "boolean" },
        last_login: { type: "string", format: "date-time", nullable: true },
        creation_date: { type: "string", format: "date-time" },
        person: { type: "object", nullable: true }
      }
    },
    UserCreate: {
      type: "object", required: ["email", "nickname", "password", "role"],
      properties: {
        email: { type: "string", format: "email" }, nickname: { type: "string" },
        password: { type: "string", format: "password" }, role: { type: "string", enum: ["superadmin", "admin", "seller", "buyer", "support", "common"] },
        given_names: { type: "string" }, family_names: { type: "string" }, phone: { type: "string" },
        country_code: { type: "string" }, status: { type: "boolean" }
      }
    },
    UserUpdate: {
      type: "object",
      properties: {
        nickname: { type: "string" }, role: { type: "string" }, status: { type: "boolean" },
        given_names: { type: "string" }, family_names: { type: "string" }, phone: { type: "string" },
        country_code: { type: "string" }, password: { type: "string", format: "password" }
      }
    },
    Product: {
      type: "object",
      properties: {
        id: { type: "integer" }, sku: { type: "string" }, name: { type: "string" },
        description: { type: "string", nullable: true }, current_price: { type: "number" },
        current_stock: { type: "integer" }, status: { type: "boolean" },
        categories: { type: "array", items: { type: "object" } },
        providers: { type: "array", items: { type: "object" } }
      }
    },
    PagedProducts: {
      type: "object",
      properties: {
        data: { type: "array", items: ref("Product") },
        pagination: ref("Pagination")
      }
    },
    Pagination: {
      type: "object",
      properties: {
        page: { type: "integer" }, limit: { type: "integer" },
        total: { type: "integer" }, pages: { type: "integer" }
      }
    },
    ProductCreate: {
      type: "object", required: ["sku", "name", "current_price", "current_stock"],
      properties: {
        sku: { type: "string", example: "SKU-DEMO-001" }, name: { type: "string" },
        description: { type: "string", nullable: true }, current_price: { type: "number", minimum: 0 },
        current_stock: { type: "integer", minimum: 0 }, category_ids: { type: "array", items: { type: "integer" } },
        seller_id: { type: "integer", description: "Solo administración" }, status: { type: "boolean" }
      }
    },
    ProductUpdate: { type: "object", additionalProperties: false, description: "Mismos campos que ProductCreate, todos opcionales" },
    CategoryCreate: {
      type: "object", required: ["name"],
      properties: { name: { type: "string" }, description: { type: "string", nullable: true }, sup_id_category: { type: "integer", nullable: true }, status: { type: "boolean" } }
    },
    CategoryUpdate: { type: "object", description: "Mismos campos que CategoryCreate, todos opcionales" },
    ReviewCreate: {
      type: "object", required: ["rating"],
      properties: { rating: { type: "integer", minimum: 1, maximum: 5 }, comment: { type: "string", maxLength: 1000 }, status: { type: "boolean" } }
    },
    ReviewUpdate: {
      type: "object",
      properties: { rating: { type: "integer", minimum: 1, maximum: 5 }, comment: { type: "string" }, status: { type: "boolean" } }
    },
    SqlAddressCreate: {
      type: "object", required: ["address_label"],
      properties: {
        address_label: { type: "string" }, recipient_name: { type: "string", nullable: true },
        recipient_phone: { type: "string", nullable: true }, delivery_instructions: { type: "string", nullable: true },
        latitude: { type: "number", nullable: true }, longitude: { type: "number", nullable: true }, is_default: { type: "boolean" }
      }
    },
    SqlAddressUpdate: { type: "object", description: "Mismos campos que SqlAddressCreate, todos opcionales, más status" },
    MongoAddressCreate: {
      type: "object", required: ["street", "exterior_number", "neighborhood", "city", "state", "postal_code", "country"],
      properties: {
        address_id: { type: "string" }, street: { type: "string" }, exterior_number: { type: "string" },
        interior_number: { type: "string", nullable: true }, neighborhood: { type: "string" }, city: { type: "string" },
        state: { type: "string" }, postal_code: { type: "string", pattern: "^[0-9]{5}$" }, country: { type: "string", enum: ["MX"] }, status: { type: "boolean" }
      }
    },
    MongoAddressUpdate: { type: "object", description: "Mismos campos que MongoAddressCreate, todos opcionales" },
    OrderCreate: {
      type: "object", required: ["items"],
      properties: {
        items: {
          type: "array", minItems: 1, maxItems: 100,
          items: {
            type: "object", required: ["product_id", "quantity"],
            properties: { product_id: { type: "integer" }, quantity: { type: "integer", minimum: 1, maximum: 10000 } }
          }
        },
        shipping_cost: { type: "number", minimum: 0 }, address_id: { type: "integer" },
        idempotency_key: { type: "string", minLength: 8, maxLength: 140 }, notes: { type: "string" }
      }
    },
    OrderStatus: {
      type: "object", required: ["status"],
      properties: { status: { type: "string", enum: ["Payed", "Canceled", "Delivered", "Devolved", "Attended", "Sended"] }, reason: { type: "string" } }
    },
    OrderResult: {
      type: "object",
      properties: {
        order: ref("OrderDetail"), replayed: { type: "boolean" },
        hybrid: { type: "object", properties: { pending: { type: "boolean" }, created: { type: "boolean" }, status: { type: "string" }, error: { type: "string" } } }
      }
    },
    OrderDetail: {
      type: "object",
      properties: {
        id: { type: "integer" }, key: { type: "string" }, user_id: { type: "integer" },
        status_string: { type: "string" }, total_cost: { type: "number" }, hybrid_status: { type: "string" },
        tracking_document_id: { type: "string", nullable: true },
        items: { type: "array", items: { type: "object" } },
        shipments: { type: "array", items: { type: "object" } },
        payments: { type: "array", items: { type: "object" } }
      }
    },
    CartItem: {
      type: "object", required: ["product_id", "quantity"],
      properties: { product_id: { type: "integer" }, quantity: { type: "integer", minimum: 1, maximum: 1000 } }
    },
    CartItemUpdate: { type: "object", required: ["quantity"], properties: { quantity: { type: "integer", minimum: 1, maximum: 1000 } } },
    CheckoutRequest: {
      type: "object",
      properties: { shipping_cost: { type: "number", minimum: 0 }, address_id: { type: "integer" }, idempotency_key: { type: "string" } }
    },
    ShipmentCreate: {
      type: "object",
      properties: {
        address_id: { type: "integer", nullable: true }, recipient_name: { type: "string", nullable: true },
        recipient_phone: { type: "string", nullable: true }, address_line_1: { type: "string", nullable: true },
        address_line_2: { type: "string", nullable: true }, city: { type: "string", nullable: true },
        state_region: { type: "string", nullable: true }, postal_code: { type: "string", nullable: true },
        country_code: { type: "string" }, carrier: { type: "string", nullable: true }, service_level: { type: "string", nullable: true },
        tracking_number: { type: "string", nullable: true }, tracking_url: { type: "string", nullable: true },
        shipment_status: { type: "string", enum: ["Pending", "LabelCreated", "ReadyToShip", "InTransit", "OutForDelivery", "Delivered", "DeliveryFailed", "Lost", "Returned"] },
        shipping_cost: { type: "number" }, shipped_at: { type: "string", format: "date-time", nullable: true },
        estimated_delivery_at: { type: "string", format: "date-time", nullable: true }
      }
    },
    ShipmentUpdate: { type: "object", description: "Mismos campos que ShipmentCreate, todos opcionales, más delivered_at" },
    TrackingEvent: {
      type: "object", required: ["sequence_no", "occurred_at", "status"],
      properties: {
        sequence_no: { type: "integer", minimum: 1 }, occurred_at: { type: "string", format: "date-time" },
        status: { type: "string", enum: ["pending", "preparing", "in_transit", "delivered", "canceled", "returned"] },
        description: { type: "string" }
      }
    },
    TrackingCreate: {
      type: "object", required: ["carrier", "tracking_number"],
      properties: {
        shipment_id: { type: "string" }, carrier: { type: "string" }, tracking_number: { type: "string" },
        package_no: { type: "integer", minimum: 1 }, simulation_only: { type: "boolean" },
        status: { type: "string", enum: ["pending", "preparing", "in_transit", "delivered", "canceled", "returned"] },
        estimated_delivery: { type: "string", format: "date-time", nullable: true },
        events: { type: "array", items: ref("TrackingEvent") }
      }
    },
    TrackingUpdate: {
      type: "object",
      properties: {
        carrier: { type: "string" }, tracking_number: { type: "string" }, package_no: { type: "integer" },
        status: { type: "string", enum: ["pending", "preparing", "in_transit", "delivered", "canceled", "returned"] },
        estimated_delivery: { type: "string", format: "date-time", nullable: true }, event: ref("TrackingEvent")
      }
    },
    PaymentCreate: {
      type: "object", required: ["order_id", "payment_method_id", "amount"],
      properties: {
        order_id: { type: "integer" }, payment_method_id: { type: "integer" }, amount: { type: "number", exclusiveMinimum: 0 },
        currency: { type: "string", minLength: 3, maxLength: 3, example: "MXN" }, provider: { type: "string" },
        provider_reference: { type: "string" },
        payment_status: { type: "string", enum: ["Pending", "Authorized", "Paid", "Failed", "Refunded", "PartiallyRefunded"] }
      }
    },
    PaymentStatus: {
      type: "object", required: ["payment_status"],
      properties: { payment_status: { type: "string", enum: ["Pending", "Authorized", "Paid", "Failed", "Refunded", "PartiallyRefunded"] }, provider_reference: { type: "string" } }
    },
    RefundCreate: {
      type: "object", required: ["payment_id", "reason", "amount"],
      properties: {
        payment_id: { type: "integer" }, cancellation_id: { type: "integer" }, return_id: { type: "integer" },
        reason: { type: "string", enum: ["Cancellation", "Return", "Adjustment", "Goodwill"] },
        amount: { type: "number", exclusiveMinimum: 0 }, currency: { type: "string" },
        provider: { type: "string" }, provider_reference: { type: "string" }, reason_detail: { type: "string" }
      }
    },
    RefundStatus: {
      type: "object", required: ["refund_status"],
      properties: { refund_status: { type: "string", enum: ["Pending", "Approved", "Processed", "Rejected", "Failed"] }, provider_reference: { type: "string" } }
    },
    ReturnCreate: {
      type: "object", required: ["buyer_order_id"],
      properties: {
        buyer_order_id: { type: "integer" }, reason_code: { type: "string" }, reason_detail: { type: "string" },
        return_carrier: { type: "string" }, return_tracking_number: { type: "string" }
      }
    },
    ReturnStatus: {
      type: "object", required: ["return_status"],
      properties: {
        return_status: { type: "string", enum: ["Requested", "Approved", "Rejected", "InTransit", "Received", "Closed"] },
        return_carrier: { type: "string" }, return_tracking_number: { type: "string" }, internal_notes: { type: "string" }
      }
    },
    CancellationCreate: {
      type: "object", required: ["order_id"],
      properties: {
        order_id: { type: "integer" }, cancellation_scope: { type: "string", enum: ["WholeOrder", "Items"] },
        reason_code: { type: "string" }, reason_detail: { type: "string" }, order_item_ids: { type: "array", items: { type: "integer" } }
      }
    },
    CancellationStatus: {
      type: "object", required: ["cancellation_status"],
      properties: { cancellation_status: { type: "string", enum: ["Requested", "Reviewed", "Approved", "Rejected", "Completed"] }, internal_notes: { type: "string" } }
    },
    UserPaymentMethodCreate: {
      type: "object", required: ["payment_method_type_id", "provider", "provider_method_ref"],
      properties: {
        payment_method_type_id: { type: "integer" }, provider: { type: "string" },
        provider_method_ref: { type: "string", description: "Token del proveedor; nunca el número de tarjeta" },
        label: { type: "string", nullable: true }, last_four: { type: "string", pattern: "^[0-9]{4}$", nullable: true }, is_default: { type: "boolean" }
      }
    },
    HybridProfile: {
      type: "object",
      properties: {
        engine: { type: "object" }, user: ref("User"), sql: { type: "object" }, nosql: { type: "object" },
        correlation: { type: "object" }
      }
    },
    HybridProduct: {
      type: "object",
      properties: { engine: { type: "object" }, product: ref("Product"), reviews: { type: "object" }, aggregation: { type: "object" } }
    },
    HybridOrder: {
      type: "object",
      properties: {
        engine: { type: "object" }, order: ref("OrderDetail"), tracking: { type: "object" },
        hybrid_operations: { type: "array", items: { type: "object" } }
      }
    },
    SimulationRequest: {
      type: "object",
      properties: {
        users: { type: "integer", minimum: 0, maximum: 5000 },
        products: { type: "integer", minimum: 0, maximum: 2000 },
        orders: { type: "integer", minimum: 0, maximum: 5000 },
        addresses: { type: "integer", minimum: 0, maximum: 5000 },
        reviews: { type: "integer", minimum: 0, maximum: 5000 },
        tracking: { type: "integer", minimum: 0, maximum: 5000 },
        seed: { type: "integer", minimum: 1 }, batchSize: { type: "integer", minimum: 1, maximum: 1000 },
        dryRun: { type: "boolean" }, async: { type: "boolean" }
      }
    },
    SimulationResult: {
      type: "object",
      properties: {
        accepted: { type: "boolean" }, status: { type: "integer" }, plan: { type: "object" }, total: { type: "integer" },
        job: {
          type: "object",
          properties: {
            id: { type: "string", format: "uuid" }, job_type: { type: "string" }, status: { type: "string" },
            counts: { type: "object" }, errors: { type: "array", items: { type: "object" } },
            duration_ms: { type: "integer" }, created_at: { type: "string", format: "date-time" }
          }
        }
      }
    },
    LogEvent: {
      type: "object",
      properties: {
        id: { type: "string" }, engine: { type: "string" }, timestamp: { type: "string", format: "date-time" },
        operation: { type: "string" }, actor_id: { type: "integer", nullable: true }, role: { type: "string" },
        resource: { type: "string" }, record_id: { type: "string", nullable: true },
        outcome: { type: "string" }, http_status: { type: "integer", nullable: true },
        request_id: { type: "string", nullable: true }, description: { type: "string" },
        duration_ms: { type: "integer", nullable: true }
      }
    }
  }
};

const document = {
  openapi: "3.0.3",
  info: {
    title: "E-Commerce U3 · API REST híbrida",
    version: "1.0.0",
    description: [
      "## API Híbrida E-Commerce · Unidad III",
      "Universidad Tecnológica de Xicotepec de Juárez (UTXJ) · Ingeniería en Tecnologías de la Información e Innovación Digital · Optativa I. Bases de Datos en la Nube · Grupo 7A-IDGDS.",
      "Docente: M.T.I. Marco Antonio Ramírez Hernández.",
      "Equipo colaborativo: Yazmin Ariana Esquivel Márquez (240235), Cristopher Joseph Escamilla Vargas (240687), Jorge Olaf García Quiroga (240508), Uriel Leonardo González Hernández (240463), Ingrid Natalia Martínez Carrasco (240537) y Yhostin Manuel Ramírez González (240071).",
      "",
      "API REST versionada sobre PostgreSQL y MongoDB para las operaciones de E-Commerce de la Unidad 3.",
      "",
      "PostgreSQL conserva las 25 tablas de negocio, la identidad y la auditoría (`tb_logs`); MongoDB conserva",
      "`col_users_adress`, `col_products_reviews`, `col_shipment_tracking`, `col_logs` y las vistas de la Unidad 2.",
      "",
      "**Inicio rápido:** ejecuta `POST /api/v1/auth/login` con una identidad académica entregada por el equipo mediante un canal seguro. Copia el token solo en el campo **Authorize** de esta sesión de Swagger; no lo guardes ni lo compartas. Para endpoints protegidos, Swagger enviará `Authorization: Bearer <token>`. El registro público crea compradores y no acepta roles privilegiados.",
      "",
      "**Acceso:** las operaciones públicas se indican sin candado. Las demás requieren JWT y los roles descritos en cada operación. `not_registered` representa acceso anónimo y no es un rol autenticado. La autorización también valida el estado vigente de la cuenta y la propiedad del recurso.",
      "",
      "**Seguridad:** JWT HS256 (`sub`, `role`, `iat`, `exp`, `token_version`), RBAC y verificación de propiedad.",
      "",
      "**Idempotencia:** los pedidos admiten `Idempotency-Key` o `idempotency_key`; un reintento devuelve el pedido previo.",
      "",
      "**Integración híbrida:** operaciones coordinadas entre PostgreSQL y MongoDB registran estados, permiten reintentos y reconciliación y pueden responder HTTP 202 cuando una fase documental queda pendiente; esto no representa una transacción distribuida atómica.",
      "",
      "**Auditoría:** la respuesta incluye `X-Request-Id`; usa su valor para consultar los eventos correlacionados en SQL y NoSQL. Los estados pueden ser SUCCESS, DENIED, ERROR o PENDING.",
      "",
      "**Roles:** superadmin, admin, seller, buyer, support, common y not_registered (visitante sin JWT). La generación masiva está restringida a superadmin.",
      "",
      "**GraphQL U3:** en el VPS está disponible en `https://xicode.site/api240537/graphql`; en desarrollo local usa `/graphql`. Utiliza su cliente GraphQL; este contrato OpenAPI documenta REST.",
      "",
      "Los ejemplos de este contrato son sintéticos. No incluyas datos personales, credenciales ni información financiera en solicitudes o capturas."
    ].join("\n"),
    contact: { name: "Equipo 7A-IDGDS · UTXJ" }
  },
  servers,
  tags: [
    { name: "Salud", description: "Disponibilidad sin secretos" },
    { name: "Autenticación", description: "Login, registro, perfil y credenciales" },
    { name: "Usuarios", description: "Identidad y domicilios relacionales" },
    { name: "Productos", description: "Catálogo transaccional" },
    { name: "Categorías", description: "Catálogo de categorías" },
    { name: "Pedidos", description: "Pedidos, partidas y transiciones" },
    { name: "Carritos", description: "Carrito y checkout" },
    { name: "Envíos", description: "Envíos relacionales" },
    { name: "Pagos", description: "Pagos y transacciones" },
    { name: "Reembolsos", description: "Reembolsos y saldos" },
    { name: "Devoluciones", description: "Devoluciones y estados" },
    { name: "Cancelaciones", description: "Cancelaciones totales o por partidas" },
    { name: "Domicilios NoSQL", description: "col_users_adress" },
    { name: "Reseñas NoSQL", description: "col_products_reviews" },
    { name: "Seguimiento NoSQL", description: "col_shipment_tracking" },
    { name: "Catálogos y tablas puente", description: "Recursos declarativos y whitelists" },
    { name: "Catálogos de pago", description: "Tipos y métodos administrables; consultas públicas y escrituras restringidas" },
    { name: "Métodos de pago guardados", description: "Instrumentos tokenizados del usuario; nunca almacena datos completos de tarjeta" },
    { name: "Proveedores", description: "Asociaciones de vendedores/proveedores con productos" },
    { name: "Híbrido", description: "Operaciones SQL + NoSQL y reconciliación" },
    { name: "Bitácoras", description: "tb_logs y col_logs correlacionados" },
    { name: "Simulación", description: "Datos sintéticos reproducibles (superadmin)" }
  ],
  paths,
  components
};

module.exports = document;
