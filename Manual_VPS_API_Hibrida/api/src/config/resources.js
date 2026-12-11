"use strict";

/** Configuración declarativa de recursos SQL. Las columnas son listas blancas. */
const resources = {
  users: {
    table: "tb_users",
    idColumn: "id",
    selectColumns: ["id", "email", "nickname", "role", "status", "last_login", "role_changed_at", "creation_date", "last_update"],
    createColumns: [],
    updateColumns: [],
    filters: { role: "role", status: { column: "status", type: "boolean" } },
    searchColumns: ["email", "nickname"],
    sortable: ["id", "email", "nickname", "role", "creation_date", "last_login"],
    defaultSort: "creation_date",
    defaultOrder: "desc",
    softDelete: "status",
    filterableColumns: ["id", "email", "nickname", "role"]
  },
  people: {
    table: "tb_people",
    idColumn: "person_id",
    selectColumns: ["person_id", "user_id", "title", "given_names", "family_names", "birth_date", "gender_id", "phone", "country_code", "status", "creation_date", "last_update"],
    createColumns: ["user_id", "title", "given_names", "family_names", "birth_date", "gender_id", "phone", "country_code", "status"],
    updateColumns: ["title", "given_names", "family_names", "birth_date", "gender_id", "phone", "country_code", "status"],
    filters: { user_id: { column: "user_id", type: "number" }, status: { column: "status", type: "boolean" } },
    searchColumns: ["given_names", "family_names", "phone"],
    sortable: ["person_id", "user_id", "given_names", "creation_date"],
    defaultSort: "person_id",
    defaultOrder: "asc",
    softDelete: "status",
    filterableColumns: ["person_id", "user_id"]
  },
  categories: {
    table: "tbc_categories",
    idColumn: "id",
    selectColumns: ["id", "name", "description", "sup_id_category", "status", "creation_date", "last_update"],
    createColumns: ["name", "description", "sup_id_category", "status"],
    updateColumns: ["name", "description", "sup_id_category", "status"],
    filters: { status: { column: "status", type: "boolean" }, sup_id_category: { column: "sup_id_category", type: "number" } },
    searchColumns: ["name", "description"],
    sortable: ["id", "name", "creation_date"],
    defaultSort: "name",
    defaultOrder: "asc",
    softDelete: "status",
    filterableColumns: ["id", "name", "sup_id_category"]
  },
  products: {
    table: "tb_products",
    idColumn: "id",
    selectColumns: ["id", "sku", "name", "description", "current_price", "current_stock", "status", "creation_date", "last_update"],
    createColumns: ["sku", "name", "description", "current_price", "current_stock", "status"],
    updateColumns: ["sku", "name", "description", "current_price", "current_stock", "status"],
    filters: { status: { column: "status", type: "boolean" }, sku: "sku", name: "name" },
    searchColumns: ["sku", "name", "description"],
    sortable: ["id", "sku", "name", "current_price", "current_stock", "creation_date"],
    defaultSort: "id",
    defaultOrder: "desc",
    softDelete: "status",
    filterableColumns: ["id", "sku", "name"]
  },
  paymentMethodTypes: {
    table: "tbc_payment_methods_types",
    idColumn: "id",
    selectColumns: ["id", "code", "description", "status", "creation_date", "last_update"],
    createColumns: ["code", "description", "status"],
    updateColumns: ["code", "description", "status"],
    filters: { status: { column: "status", type: "boolean" } },
    searchColumns: ["code", "description"],
    sortable: ["id", "code"],
    defaultSort: "id",
    defaultOrder: "asc",
    softDelete: "status",
    filterableColumns: ["id", "code"]
  },
  paymentMethods: {
    table: "tb_payment_methods",
    idColumn: "id",
    selectColumns: ["id", "name", "description", "status", "creation_date", "last_update"],
    createColumns: ["name", "description", "status"],
    updateColumns: ["name", "description", "status"],
    filters: { status: { column: "status", type: "boolean" } },
    searchColumns: ["name", "description"],
    sortable: ["id", "name"],
    defaultSort: "id",
    defaultOrder: "asc",
    softDelete: "status",
    filterableColumns: ["id", "name"]
  },
  addresses: {
    table: "tb_user_addresses",
    idColumn: "id",
    selectColumns: ["id", "user_id", "address_label", "recipient_name", "recipient_phone", "delivery_instructions", "latitude", "longitude", "is_default", "status", "creation_date", "last_update"],
    createColumns: ["user_id", "address_label", "recipient_name", "recipient_phone", "delivery_instructions", "latitude", "longitude", "is_default", "status"],
    updateColumns: ["address_label", "recipient_name", "recipient_phone", "delivery_instructions", "latitude", "longitude", "is_default", "status"],
    filters: { user_id: { column: "user_id", type: "number" }, status: { column: "status", type: "boolean" } },
    searchColumns: ["address_label", "recipient_name", "recipient_phone"],
    sortable: ["id", "user_id", "address_label", "creation_date"],
    defaultSort: "id",
    defaultOrder: "desc",
    softDelete: "status",
    filterableColumns: ["id", "user_id"]
  },
  orders: {
    table: "tb_orders",
    idColumn: "id",
    selectColumns: ["id", "key", "user_id", "total_products", "total_cost", "status_string", "status", "subtotal", "shipping_cost", "fulfillment_status", "hybrid_status", "idempotency_key", "tracking_document_id", "creation_date", "last_update"],
    createColumns: [],
    updateColumns: [],
    filters: { user_id: { column: "user_id", type: "number" }, status_string: "status_string", hybrid_status: "hybrid_status" },
    searchColumns: ["key"],
    sortable: ["id", "creation_date", "status_string", "total_cost"],
    defaultSort: "creation_date",
    defaultOrder: "desc",
    dateColumn: "creation_date",
    filterableColumns: ["id", "user_id", "key", "idempotency_key"]
  },
  carts: {
    table: "tb_carts",
    idColumn: "id",
    selectColumns: ["id", "user_id", "status", "creation_date", "last_update"],
    createColumns: ["user_id", "status"],
    updateColumns: ["status"],
    filters: { user_id: { column: "user_id", type: "number" }, status: { column: "status", type: "boolean" } },
    sortable: ["id", "user_id", "creation_date"],
    defaultSort: "id",
    defaultOrder: "desc",
    softDelete: "status",
    filterableColumns: ["id", "user_id"]
  },
  productsCategories: {
    table: "tbd_products_categories",
    idColumn: "category_id",
    selectColumns: ["category_id", "product_id", "status", "creation_date", "last_update"],
    createColumns: ["category_id", "product_id", "status"],
    updateColumns: ["status"],
    filters: { category_id: { column: "category_id", type: "number" }, product_id: { column: "product_id", type: "number" }, status: { column: "status", type: "boolean" } },
    sortable: ["category_id", "product_id"],
    defaultSort: "category_id",
    defaultOrder: "asc",
    softDelete: "status",
    filterableColumns: ["category_id", "product_id"]
  },
  productsProviders: {
    table: "tbd_products_users_providers",
    idColumn: "user_id",
    selectColumns: ["user_id", "product_id", "type_ownership", "status", "avalaible_date", "creation_date", "last_update"],
    createColumns: ["user_id", "product_id", "type_ownership", "status", "avalaible_date"],
    updateColumns: ["type_ownership", "status", "avalaible_date"],
    filters: { user_id: { column: "user_id", type: "number" }, product_id: { column: "product_id", type: "number" }, status: { column: "status", type: "boolean" } },
    sortable: ["user_id", "product_id", "avalaible_date"],
    defaultSort: "user_id",
    defaultOrder: "asc",
    softDelete: "status",
    filterableColumns: ["user_id", "product_id"]
  },
  wishlist: {
    table: "tbd_users_wishlist_products",
    idColumn: "user_id",
    selectColumns: ["user_id", "product_id", "status", "creation_date", "last_update"],
    createColumns: ["user_id", "product_id", "status"],
    updateColumns: ["status"],
    filters: { user_id: { column: "user_id", type: "number" }, product_id: { column: "product_id", type: "number" }, status: { column: "status", type: "boolean" } },
    sortable: ["user_id", "product_id", "creation_date"],
    defaultSort: "creation_date",
    defaultOrder: "desc",
    softDelete: "status",
    filterableColumns: ["user_id", "product_id"]
  },
  cartItems: {
    table: "tbd_cart_items",
    idColumn: "cart_id",
    selectColumns: ["cart_id", "provider_id", "product_id", "quantity", "creation_date"],
    createColumns: ["cart_id", "provider_id", "product_id", "quantity"],
    updateColumns: ["quantity"],
    filters: { cart_id: { column: "cart_id", type: "number" }, provider_id: { column: "provider_id", type: "number" }, product_id: { column: "product_id", type: "number" } },
    sortable: ["cart_id", "product_id", "creation_date"],
    defaultSort: "creation_date",
    defaultOrder: "desc",
    filterableColumns: ["cart_id", "product_id", "provider_id"]
  },
  orderItems: {
    table: "tbd_order_items",
    idColumn: "id",
    selectColumns: ["id", "buyer_order_id", "product_id", "provider_id", "product_name", "quantity", "unit_price", "subtotal", "creation_date"],
    createColumns: [],
    updateColumns: [],
    filters: { buyer_order_id: { column: "buyer_order_id", type: "number" }, product_id: { column: "product_id", type: "number" }, provider_id: { column: "provider_id", type: "number" } },
    sortable: ["id", "buyer_order_id", "creation_date"],
    defaultSort: "id",
    defaultOrder: "asc",
    filterableColumns: ["id", "buyer_order_id", "product_id", "provider_id"]
  },
  addressComponents: {
    table: "tbd_address_components",
    idColumn: "id",
    selectColumns: ["id", "address_id", "value", "component_type", "status", "address_sup_id", "creation_date", "last_update"],
    createColumns: ["address_id", "value", "component_type", "status", "address_sup_id"],
    updateColumns: ["value", "component_type", "status", "address_sup_id"],
    filters: { address_id: { column: "address_id", type: "number" }, status: { column: "status", type: "boolean" } },
    searchColumns: ["value", "component_type"],
    sortable: ["id", "address_id", "component_type"],
    defaultSort: "id",
    defaultOrder: "asc",
    softDelete: "status",
    filterableColumns: ["id", "address_id"]
  },
  shipments: {
    table: "tb_shipments",
    idColumn: "id",
    selectColumns: ["id", "buyer_order_id", "address_id", "recipient_name", "carrier", "service_level", "tracking_number", "tracking_url", "shipment_status", "shipping_cost", "shipped_at", "estimated_delivery_at", "delivered_at", "creation_date", "last_update"],
    createColumns: ["buyer_order_id", "address_id", "recipient_name", "recipient_phone", "address_line_1", "address_line_2", "city", "state_region", "postal_code", "country_code", "carrier", "service_level", "tracking_number", "tracking_url", "shipment_status", "shipping_cost", "shipped_at", "estimated_delivery_at", "delivered_at"],
    updateColumns: ["address_id", "recipient_name", "recipient_phone", "address_line_1", "address_line_2", "city", "state_region", "postal_code", "country_code", "carrier", "service_level", "tracking_number", "tracking_url", "shipment_status", "shipping_cost", "shipped_at", "estimated_delivery_at", "delivered_at"],
    filters: { buyer_order_id: { column: "buyer_order_id", type: "number" }, shipment_status: "shipment_status", carrier: "carrier" },
    searchColumns: ["tracking_number", "carrier", "recipient_name"],
    sortable: ["id", "buyer_order_id", "creation_date", "shipment_status"],
    defaultSort: "id",
    defaultOrder: "desc",
    filterableColumns: ["id", "buyer_order_id"]
  },
  cancellations: {
    table: "tb_order_cancellations",
    idColumn: "id",
    selectColumns: ["id", "order_id", "buyer_order_id", "requested_by_user_id", "cancellation_scope", "reason_code", "reason_detail", "cancellation_status", "requested_at", "reviewed_at", "completed_at", "internal_notes", "creation_date", "last_update"],
    createColumns: ["order_id", "requested_by_user_id", "cancellation_scope", "reason_code", "reason_detail", "cancellation_status"],
    updateColumns: ["cancellation_status", "reviewed_at", "completed_at", "internal_notes"],
    filters: { order_id: { column: "order_id", type: "number" }, requested_by_user_id: { column: "requested_by_user_id", type: "number" }, cancellation_status: "cancellation_status" },
    sortable: ["id", "order_id", "requested_at"],
    defaultSort: "id",
    defaultOrder: "desc",
    filterableColumns: ["id", "order_id", "requested_by_user_id"]
  },
  cancellationItems: {
    table: "tbd_cancellation_items",
    idColumn: "id",
    selectColumns: ["id", "cancellation_id", "order_item_id", "quantity", "creation_date"],
    createColumns: ["cancellation_id", "order_item_id", "quantity"],
    updateColumns: ["quantity"],
    filters: { cancellation_id: { column: "cancellation_id", type: "number" }, order_item_id: { column: "order_item_id", type: "number" } },
    sortable: ["id", "cancellation_id"],
    defaultSort: "id",
    defaultOrder: "asc",
    filterableColumns: ["id", "cancellation_id", "order_item_id"]
  },
  returns: {
    table: "tb_returns",
    idColumn: "id",
    selectColumns: ["id", "buyer_order_id", "requested_by_user_id", "reason_code", "reason_detail", "return_status", "return_carrier", "return_tracking_number", "requested_at", "authorized_at", "received_at", "closed_at", "internal_notes", "creation_date", "last_update"],
    createColumns: ["buyer_order_id", "requested_by_user_id", "reason_code", "reason_detail", "return_carrier", "return_tracking_number"],
    updateColumns: ["return_status", "return_carrier", "return_tracking_number", "authorized_at", "received_at", "closed_at", "internal_notes"],
    filters: { buyer_order_id: { column: "buyer_order_id", type: "number" }, requested_by_user_id: { column: "requested_by_user_id", type: "number" }, return_status: "return_status" },
    sortable: ["id", "buyer_order_id", "requested_at"],
    defaultSort: "id",
    defaultOrder: "desc",
    filterableColumns: ["id", "buyer_order_id", "requested_by_user_id"]
  },
  returnItems: {
    table: "tbd_return_items",
    idColumn: "id",
    selectColumns: ["id", "return_id", "order_item_id", "quantity", "item_condition", "disposition", "approved_refund_amount", "item_status", "creation_date", "last_update"],
    createColumns: ["return_id", "order_item_id", "quantity", "item_condition", "disposition", "approved_refund_amount", "item_status"],
    updateColumns: ["quantity", "item_condition", "disposition", "approved_refund_amount", "item_status"],
    filters: { return_id: { column: "return_id", type: "number" }, order_item_id: { column: "order_item_id", type: "number" }, item_status: "item_status" },
    sortable: ["id", "return_id"],
    defaultSort: "id",
    defaultOrder: "asc",
    filterableColumns: ["id", "return_id", "order_item_id"]
  },
  payments: {
    table: "tb_payments",
    idColumn: "id",
    selectColumns: ["id", "order_id", "payment_method_id", "amount", "currency", "payment_status", "provider", "provider_reference", "creation_date", "paid_date", "last_update"],
    createColumns: ["order_id", "payment_method_id", "amount", "currency", "payment_status", "provider", "provider_reference"],
    updateColumns: ["payment_status", "paid_date", "provider", "provider_reference"],
    filters: { order_id: { column: "order_id", type: "number" }, payment_status: "payment_status" },
    sortable: ["id", "order_id", "creation_date"],
    defaultSort: "id",
    defaultOrder: "desc",
    filterableColumns: ["id", "order_id"]
  },
  refunds: {
    table: "tb_refunds",
    idColumn: "id",
    selectColumns: ["id", "payment_id", "cancellation_id", "return_id", "reason", "amount", "currency", "refund_status", "provider", "provider_reference", "requested_by_user_id", "requested_at", "processed_at", "creation_date", "last_update"],
    createColumns: ["payment_id", "cancellation_id", "return_id", "reason", "amount", "currency", "refund_status", "provider", "provider_reference", "requested_by_user_id", "reason_detail"],
    updateColumns: ["refund_status", "processed_at", "provider_reference"],
    filters: { payment_id: { column: "payment_id", type: "number" }, refund_status: "refund_status", reason: "reason" },
    sortable: ["id", "payment_id", "requested_at"],
    defaultSort: "id",
    defaultOrder: "desc",
    filterableColumns: ["id", "payment_id"]
  },
  paymentTransactions: {
    table: "tb_payment_transaction",
    idColumn: "id",
    selectColumns: ["id", "payment_id", "refund_id", "transaction_type", "transaction_status", "amount", "currency", "provider", "provider_transaction_id", "response_code", "response_message", "request_date", "response_date", "creation_date", "last_update"],
    createColumns: ["payment_id", "refund_id", "transaction_type", "transaction_status", "amount", "currency", "provider", "provider_transaction_id", "idempotency_key", "response_code", "response_message"],
    updateColumns: ["transaction_status", "response_code", "response_message", "response_date"],
    filters: { payment_id: { column: "payment_id", type: "number" }, transaction_type: "transaction_type", transaction_status: "transaction_status" },
    sortable: ["id", "payment_id", "request_date"],
    defaultSort: "id",
    defaultOrder: "desc",
    filterableColumns: ["id", "payment_id"]
  },
  userPaymentMethods: {
    table: "tbd_user_payment_methods",
    idColumn: "id",
    selectColumns: ["id", "user_id", "payment_method_type_id", "provider", "label", "last_four", "is_default", "status", "creation_date", "last_update"],
    createColumns: ["user_id", "payment_method_type_id", "provider", "provider_method_ref", "label", "last_four", "is_default", "status"],
    updateColumns: ["label", "is_default", "status"],
    filters: { user_id: { column: "user_id", type: "number" }, status: { column: "status", type: "boolean" } },
    sortable: ["id", "user_id", "creation_date"],
    defaultSort: "id",
    defaultOrder: "desc",
    softDelete: "status",
    filterableColumns: ["id", "user_id"]
  }
};

/** Columnas que nunca se devuelven al cliente. */
const HIDDEN_COLUMNS = new Set(["password_hash", "legacy_password_md5", "password_algo", "token_version"]);

function stripHidden(row) {
  if (!row) return row;
  const out = { ...row };
  for (const column of HIDDEN_COLUMNS) delete out[column];
  return out;
}

module.exports = { resources, HIDDEN_COLUMNS, stripHidden };
