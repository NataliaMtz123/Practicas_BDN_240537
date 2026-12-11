"use strict";

const { z } = require("zod");
const { ROLES, ALL_ROLES } = require("../config/constants");

const email = z.string().trim().toLowerCase().email("Correo inválido").max(80);
const nickname = z.string().trim().min(3).max(100).regex(/^[A-Za-z0-9_.-]+$/, "Nickname inválido");
const password = z.string()
  .min(8, "La contraseña debe tener al menos 8 caracteres")
  .max(72, "La contraseña no puede exceder 72 bytes")
  .regex(/[a-z]/, "Debe incluir minúscula")
  .regex(/[A-Z]/, "Debe incluir mayúscula")
  .regex(/[0-9]/, "Debe incluir número")
  .regex(/[^A-Za-z0-9]/, "Debe incluir símbolo")
  .refine((value) => Buffer.byteLength(value, "utf8") <= 72, "La contraseña no puede exceder 72 bytes");
const role = z.enum(Object.values(ROLES));
const authenticatedRole = z.enum(Object.values(ROLES).filter((r) => r !== ROLES.NOT_REGISTERED));
const id = z.coerce.number().int().positive();

const loginSchema = z.object({
  identifier: z.string().trim().min(3).max(100),
  password: z.string().min(1).max(200)
});

const registerSchema = z.object({
  email,
  nickname,
  password,
  given_names: z.string().trim().min(1).max(150).optional(),
  family_names: z.string().trim().max(150).optional(),
  phone: z.string().trim().max(25).optional(),
  country_code: z.string().trim().length(2).toUpperCase().optional()
}).strict();

const userAdminCreateSchema = z.object({
  email, nickname, password, role: authenticatedRole,
  given_names: z.string().trim().max(150).optional(),
  family_names: z.string().trim().max(150).optional(),
  phone: z.string().trim().max(25).optional(),
  country_code: z.string().trim().length(2).toUpperCase().optional(),
  status: z.boolean().optional()
}).strict();

const userUpdateSchema = z.object({
  nickname: nickname.optional(),
  role: authenticatedRole.optional(),
  status: z.boolean().optional(),
  given_names: z.string().trim().max(150).optional(),
  family_names: z.string().trim().max(150).optional(),
  phone: z.string().trim().max(25).optional(),
  country_code: z.string().trim().length(2).toUpperCase().optional(),
  password: password.optional()
}).strict();

const changePasswordSchema = z.object({
  current_password: z.string().min(1).max(200),
  new_password: password
}).strict();

const ownProfileSchema = userUpdateSchema.pick({
  nickname: true, given_names: true, family_names: true, phone: true, country_code: true
}).strict();

const productCreateSchema = z.object({
  sku: z.string().trim().min(2).max(50).regex(/^[A-Za-z0-9_-]+$/),
  name: z.string().trim().min(2).max(250),
  description: z.string().max(5000).optional().nullable(),
  current_price: z.coerce.number().min(0).max(99999999),
  current_stock: z.coerce.number().int().min(0).max(10000000),
  category_ids: z.array(id).max(20).optional(),
  /** Solo administración puede asignar el vendedor; el vendedor se asigna a sí mismo. */
  seller_id: id.optional(),
  status: z.boolean().optional()
}).strict();

const productUpdateSchema = productCreateSchema.partial().strict();

const productCategoryParams = z.object({ id, categoryId: id }).strict();
const productProviderParams = z.object({ id, providerId: id }).strict();
const productProviderSchema = z.object({
  user_id: id,
  type_ownership: z.enum(["Owner", "Reseller", "Distributor"]).optional(),
  avalaible_date: z.coerce.date().optional()
}).strict();
const productProviderUpdateSchema = z.object({
  type_ownership: z.enum(["Owner", "Reseller", "Distributor"]).optional(),
  status: z.boolean().optional(),
  avalaible_date: z.coerce.date().optional()
}).strict().refine((value) => Object.keys(value).length > 0, "Debe enviar al menos un campo");
const paymentMethodTypeSchema = z.object({
  code: z.string().trim().min(1).max(30).regex(/^[A-Za-z0-9_-]+$/).transform((value) => value.toUpperCase()),
  description: z.string().trim().min(1).max(1000),
  status: z.boolean().optional()
}).strict();
const paymentMethodTypeUpdateSchema = paymentMethodTypeSchema.partial().strict()
  .refine((value) => Object.keys(value).length > 0, "Debe enviar al menos un campo");
const paymentMethodCatalogSchema = z.object({
  name: z.string().trim().min(1).max(60),
  description: z.string().trim().max(255).optional().nullable(),
  status: z.boolean().optional()
}).strict();
const paymentMethodCatalogUpdateSchema = paymentMethodCatalogSchema.partial().strict()
  .refine((value) => Object.keys(value).length > 0, "Debe enviar al menos un campo");

const categoryCreateSchema = z.object({
  name: z.string().trim().min(2).max(120),
  description: z.string().max(5000).optional().nullable(),
  sup_id_category: id.optional().nullable(),
  status: z.boolean().optional()
}).strict();

const categoryUpdateSchema = categoryCreateSchema.partial().strict();

const sqlAddressCreateSchema = z.object({
  address_label: z.string().trim().min(1).max(100),
  recipient_name: z.string().trim().max(150).optional().nullable(),
  recipient_phone: z.string().trim().max(25).optional().nullable(),
  delivery_instructions: z.string().max(500).optional().nullable(),
  latitude: z.coerce.number().min(-90).max(90).optional().nullable(),
  longitude: z.coerce.number().min(-180).max(180).optional().nullable(),
  is_default: z.boolean().optional()
}).strict().refine((v) => (v.latitude == null) === (v.longitude == null), {
  message: "latitude y longitude deben enviarse juntas"
});

const mongoAddressUpdateSchema = z.object({
  address_id: z.string().trim().min(1).max(100).optional(),
  street: z.string().trim().min(1).max(200).optional(),
  exterior_number: z.string().trim().min(1).max(30).optional(),
  interior_number: z.string().trim().max(30).optional().nullable(),
  neighborhood: z.string().trim().min(1).max(120).optional(),
  city: z.string().trim().min(1).max(120).optional(),
  state: z.string().trim().min(1).max(120).optional(),
  postal_code: z.string().regex(/^[0-9]{5}$/).optional(),
  country: z.literal("MX").optional(),
  status: z.boolean().optional()
}).strict();

const mongoAddressSchema = z.object({
  address_id: z.string().trim().min(1).max(100).optional(),
  street: z.string().trim().min(1).max(200),
  exterior_number: z.string().trim().min(1).max(30),
  interior_number: z.string().trim().max(30).optional().nullable(),
  neighborhood: z.string().trim().min(1).max(120),
  city: z.string().trim().min(1).max(120),
  state: z.string().trim().min(1).max(120),
  postal_code: z.string().regex(/^[0-9]{5}$/),
  country: z.literal("MX"),
  status: z.boolean().optional()
}).strict();

const reviewCreateSchema = z.object({
  rating: z.coerce.number().int().min(1).max(5),
  comment: z.string().trim().max(1000).optional().default(""),
  status: z.boolean().optional()
}).strict();

const reviewUpdateSchema = z.object({
  rating: z.coerce.number().int().min(1).max(5).optional(),
  comment: z.string().trim().max(1000).optional(),
  status: z.boolean().optional()
}).strict();

const trackingEventSchema = z.object({
  sequence_no: z.coerce.number().int().positive(),
  occurred_at: z.coerce.date(),
  status: z.enum(["pending", "preparing", "in_transit", "delivered", "canceled", "returned"]),
  description: z.string().max(300).optional()
}).strict();

const trackingCreateSchema = z.object({
  shipment_id: z.string().trim().min(1).max(100).optional(),
  carrier: z.string().trim().min(1).max(100),
  tracking_number: z.string().trim().min(1).max(150),
  package_no: z.coerce.number().int().min(1).max(999).optional(),
  simulation_only: z.boolean().optional(),
  status: z.enum(["pending", "preparing", "in_transit", "delivered", "canceled", "returned"]).optional(),
  estimated_delivery: z.coerce.date().optional().nullable(),
  events: z.array(trackingEventSchema).max(100).optional()
}).strict();

const trackingUpdateSchema = z.object({
  carrier: z.string().trim().min(1).max(100).optional(),
  tracking_number: z.string().trim().min(1).max(150).optional(),
  package_no: z.coerce.number().int().min(1).max(999).optional(),
  status: z.enum(["pending", "preparing", "in_transit", "delivered", "canceled", "returned"]).optional(),
  estimated_delivery: z.coerce.date().optional().nullable(),
  event: trackingEventSchema.optional()
}).strict();

const orderItemSchema = z.object({
  product_id: id,
  quantity: z.coerce.number().int().min(1).max(10000)
}).strict();

const orderCreateSchema = z.object({
  items: z.array(orderItemSchema).min(1).max(100),
  shipping_cost: z.coerce.number().min(0).max(100000).optional(),
  address_id: id.optional(),
  idempotency_key: z.string().trim().min(8).max(140).optional(),
  notes: z.string().max(500).optional()
}).strict();

const orderStatusSchema = z.object({
  status: z.enum(["Payed", "Canceled", "Delivered", "Devolved", "Attended", "Sended"]),
  reason: z.string().max(500).optional()
}).strict();

const cartItemSchema = z.object({
  product_id: id,
  quantity: z.coerce.number().int().min(1).max(1000)
}).strict();

const cartItemUpdateSchema = z.object({
  quantity: z.coerce.number().int().min(1).max(1000)
}).strict();

const cartCheckoutSchema = z.object({
  shipping_cost: z.coerce.number().min(0).max(100000).optional(),
  address_id: id.optional(),
  idempotency_key: z.string().trim().min(8).max(140).optional()
}).strict();

const userPaymentMethodSchema = z.object({
  payment_method_type_id: id,
  provider: z.string().trim().min(1).max(60),
  provider_method_ref: z.string().trim().min(1).max(150),
  label: z.string().trim().max(100).optional().nullable(),
  last_four: z.string().trim().regex(/^[0-9]{4}$/).optional().nullable(),
  is_default: z.boolean().optional()
}).strict();
const userPaymentMethodParams = z.object({ userId: id, id }).strict();
const userPaymentMethodUpdateSchema = z.object({
  label: z.string().trim().max(100).optional().nullable(),
  is_default: z.boolean().optional()
}).strict().refine((value) => Object.keys(value).length > 0, "Debe enviar al menos un campo");

const simulationCount = (max) => z.coerce.number().int().min(0).max(max).optional();

const simulationSchema = z.object({
  users: simulationCount(5000),
  products: simulationCount(2000),
  orders: simulationCount(5000),
  addresses: simulationCount(5000),
  reviews: simulationCount(5000),
  tracking: simulationCount(5000),
  seed: z.coerce.number().int().min(1).max(2147483647).optional(),
  batchSize: z.coerce.number().int().min(1).max(1000).optional(),
  dryRun: z.boolean().optional(),
  async: z.boolean().optional()
}).strict();

const logQuerySchema = z.object({
  actor_id: z.coerce.number().int().positive().optional(),
  role: z.union([role, z.literal("not_registered")]).optional(),
  from: z.string().datetime({ offset: true }).optional(),
  to: z.string().datetime({ offset: true }).optional(),
  operation: z.string().max(30).optional(),
  outcome: z.enum(["SUCCESS", "DENIED", "ERROR", "PENDING"]).optional(),
  resource: z.string().max(100).optional(),
  request_id: z.string().max(80).optional(),
  engine: z.string().max(30).optional(),
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
  sort: z.enum(["occurred_at", "operation_date", "duration_ms", "http_status"]).optional(),
  order: z.enum(["asc", "desc"]).optional()
});

const paymentSchema = z.object({
  order_id: id,
  payment_method_id: id,
  amount: z.coerce.number().positive(),
  currency: z.string().length(3).toUpperCase().optional(),
  provider: z.string().max(60).optional(),
  provider_reference: z.string().max(150).optional(),
  payment_status: z.enum(["Pending", "Authorized", "Paid", "Failed", "Refunded", "PartiallyRefunded"]).optional()
}).strict();

const refundSchema = z.object({
  payment_id: id,
  cancellation_id: id.optional(),
  return_id: id.optional(),
  reason: z.enum(["Cancellation", "Return", "Adjustment", "Goodwill"]),
  amount: z.coerce.number().positive(),
  currency: z.string().length(3).toUpperCase().optional(),
  provider: z.string().max(60).optional(),
  provider_reference: z.string().max(150).optional(),
  reason_detail: z.string().max(1000).optional()
}).strict();

const returnSchema = z.object({
  buyer_order_id: id,
  reason_code: z.string().max(60).optional(),
  reason_detail: z.string().max(1000).optional(),
  return_carrier: z.string().max(100).optional(),
  return_tracking_number: z.string().max(150).optional()
}).strict();

const cancellationSchema = z.object({
  order_id: id,
  cancellation_scope: z.enum(["WholeOrder", "Items"]).optional(),
  reason_code: z.string().max(60).optional(),
  reason_detail: z.string().max(1000).optional(),
  order_item_ids: z.array(id).max(100).optional()
}).strict();

const sqlAddressUpdateSchema = z.object({
  address_label: z.string().trim().min(1).max(100).optional(),
  recipient_name: z.string().trim().max(150).optional().nullable(),
  recipient_phone: z.string().trim().max(25).optional().nullable(),
  delivery_instructions: z.string().max(500).optional().nullable(),
  latitude: z.coerce.number().min(-90).max(90).optional().nullable(),
  longitude: z.coerce.number().min(-180).max(180).optional().nullable(),
  is_default: z.boolean().optional(),
  status: z.boolean().optional()
}).strict();

const shipmentCreateSchema = z.object({
  address_id: id.optional().nullable(),
  recipient_name: z.string().trim().max(150).optional().nullable(),
  recipient_phone: z.string().trim().max(25).optional().nullable(),
  address_line_1: z.string().trim().max(255).optional().nullable(),
  address_line_2: z.string().trim().max(255).optional().nullable(),
  city: z.string().trim().max(120).optional().nullable(),
  state_region: z.string().trim().max(120).optional().nullable(),
  postal_code: z.string().trim().max(20).optional().nullable(),
  country_code: z.string().trim().length(2).toUpperCase().optional(),
  carrier: z.string().trim().max(100).optional().nullable(),
  service_level: z.string().trim().max(100).optional().nullable(),
  tracking_number: z.string().trim().max(150).optional().nullable(),
  tracking_url: z.string().trim().url().max(500).optional().nullable(),
  shipment_status: z.enum(["Pending", "LabelCreated", "ReadyToShip", "InTransit", "OutForDelivery", "Delivered", "DeliveryFailed", "Lost", "Returned"]).optional(),
  shipping_cost: z.coerce.number().min(0).max(100000).optional(),
  shipped_at: z.coerce.date().optional().nullable(),
  estimated_delivery_at: z.coerce.date().optional().nullable()
}).strict();

const shipmentUpdateSchema = shipmentCreateSchema.partial().extend({
  delivered_at: z.coerce.date().optional().nullable()
}).strict();

const paymentStatusSchema = z.object({
  payment_status: z.enum(["Pending", "Authorized", "Paid", "Failed", "Refunded", "PartiallyRefunded"]),
  provider_reference: z.string().trim().max(150).optional()
}).strict();

const refundStatusSchema = z.object({
  refund_status: z.enum(["Pending", "Approved", "Processed", "Rejected", "Failed"]),
  provider_reference: z.string().trim().max(150).optional()
}).strict();

const returnUpdateSchema = z.object({
  return_status: z.enum(["Requested", "Approved", "Rejected", "InTransit", "Received", "Closed"]),
  return_carrier: z.string().trim().max(100).optional(),
  return_tracking_number: z.string().trim().max(150).optional(),
  internal_notes: z.string().max(1000).optional()
}).strict();

const cancellationUpdateSchema = z.object({
  cancellation_status: z.enum(["Requested", "Reviewed", "Approved", "Rejected", "Completed"]),
  internal_notes: z.string().max(1000).optional()
}).strict();

const idParam = z.object({ id });

// Los identificadores técnicos se generan con randomUUID()/gen_random_uuid(),
// por lo que se exige UUID v4 y se rechazan versiones antiguas predecibles.
const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const uuidParam = z.object({
  id: z.string().regex(UUID_V4, "Se esperaba un UUID v4")
});

module.exports = {
  id,
  idParam,
  uuidParam,
  cartCheckoutSchema,
  userPaymentMethodSchema,
  userPaymentMethodParams,
  userPaymentMethodUpdateSchema,
  email,
  nickname,
  password,
  role,
  loginSchema,
  registerSchema,
  userAdminCreateSchema,
  userUpdateSchema,
  ownProfileSchema,
  changePasswordSchema,
  productCreateSchema,
  productUpdateSchema,
  productCategoryParams,
  productProviderParams,
  productProviderSchema,
  productProviderUpdateSchema,
  paymentMethodTypeSchema,
  paymentMethodTypeUpdateSchema,
  paymentMethodCatalogSchema,
  paymentMethodCatalogUpdateSchema,
  categoryCreateSchema,
  categoryUpdateSchema,
  sqlAddressCreateSchema,
  sqlAddressUpdateSchema,
  mongoAddressSchema,
  mongoAddressUpdateSchema,
  reviewCreateSchema,
  reviewUpdateSchema,
  trackingEventSchema,
  trackingCreateSchema,
  trackingUpdateSchema,
  shipmentCreateSchema,
  shipmentUpdateSchema,
  paymentStatusSchema,
  refundStatusSchema,
  returnUpdateSchema,
  cancellationUpdateSchema,
  orderCreateSchema,
  orderStatusSchema,
  cartItemSchema,
  cartItemUpdateSchema,
  simulationSchema,
  logQuerySchema,
  paymentSchema,
  refundSchema,
  returnSchema,
  cancellationSchema,
  ALL_ROLES
};
