"use strict";

const { randomUUID } = require("node:crypto");
const {
  GraphQLError, GraphQLSchema, GraphQLObjectType, GraphQLInputObjectType,
  GraphQLID, GraphQLString, GraphQLInt, GraphQLBoolean, GraphQLList, GraphQLNonNull
} = require("graphql");
const {
  parsePrincipalGrants, parseAddressGrants, principalFromAuthorization, canAccess
} = require("./security");

const REVIEW_PROJECTION = { _id: 1, user_id: 1, product_id: 1, rating: 1, verified_purchase: 1, revision: 1, creation_date: 1 };
const ADDRESS_PROJECTION = {
  _id: 1, user_id: 1, street: 1, exterior_number: 1, interior_number: 1,
  neighborhood: 1, city: 1, state: 1, postal_code: 1, country: 1, status: 1
};
const TRACKING_PROJECTION = {
  _id: 1, shipment_id: 1, seller_order_id: 1, seller_user_id: 1,
  tracking_number: 1, status: 1, order_status: 1, simulation_only: 1, demo: 1, package_no: 1
};

const Review = new GraphQLObjectType({
  name: "Review",
  fields: {
    id: { type: GraphQLID, resolve: value => value._id },
    user_id: { type: GraphQLInt },
    product_id: { type: GraphQLInt },
    rating: { type: GraphQLInt },
    verified_purchase: { type: GraphQLBoolean },
    revision: { type: GraphQLInt },
    created_at: { type: GraphQLString, resolve: value => value.creation_date?.toISOString() ?? null }
  }
});

const Address = new GraphQLObjectType({
  name: "Address",
  fields: {
    id: { type: GraphQLID, resolve: value => value._id },
    user_id: { type: GraphQLInt },
    formatted_address: {
      type: GraphQLString,
      resolve: value => [value.street, value.exterior_number, value.interior_number,
        value.neighborhood, value.city, value.state, value.postal_code].filter(Boolean).join(", ")
    },
    country_code: { type: GraphQLString, resolve: value => value.country ?? "MX" },
    status: { type: GraphQLBoolean }
  }
});

const Tracking = new GraphQLObjectType({
  name: "ShipmentTracking",
  fields: {
    id: { type: GraphQLID, resolve: value => value._id },
    shipment_id: { type: GraphQLString },
    seller_order_id: { type: GraphQLInt },
    seller_user_id: { type: GraphQLInt },
    tracking_number: { type: GraphQLString },
    status: { type: GraphQLString },
    order_status: { type: GraphQLString },
    package_no: { type: GraphQLInt },
    simulation_only: { type: GraphQLBoolean, resolve: value => value.simulation_only ?? value.demo ?? false }
  }
});

const ReviewPage = new GraphQLObjectType({
  name: "ReviewPage",
  fields: {
    items: { type: new GraphQLNonNull(new GraphQLList(Review)) },
    total: { type: new GraphQLNonNull(GraphQLInt) },
    page: { type: new GraphQLNonNull(GraphQLInt) },
    limit: { type: new GraphQLNonNull(GraphQLInt) },
    totalPages: { type: new GraphQLNonNull(GraphQLInt) },
    hasNextPage: { type: new GraphQLNonNull(GraphQLBoolean) },
    hasPreviousPage: { type: new GraphQLNonNull(GraphQLBoolean) }
  }
});

const AddressInput = new GraphQLInputObjectType({
  name: "AddressInput",
  fields: {
    userId: { type: GraphQLInt }, street: { type: new GraphQLNonNull(GraphQLString) },
    exteriorNumber: { type: new GraphQLNonNull(GraphQLString) }, interiorNumber: { type: GraphQLString },
    neighborhood: { type: new GraphQLNonNull(GraphQLString) }, city: { type: new GraphQLNonNull(GraphQLString) },
    state: { type: new GraphQLNonNull(GraphQLString) }, postalCode: { type: new GraphQLNonNull(GraphQLString) }
  }
});

const orderState = {
  Pending: "pending", Accepted: "preparing", Preparing: "preparing",
  Sent: "in_transit", Delivered: "delivered", Canceled: "canceled", Returned: "returned"
};
const ALLOWED_NEW_SHIPMENT_STATES = new Set(["Pending", "Accepted", "Preparing", "Sent"]);

function inputError(message, code = "BAD_USER_INPUT") {
  return new GraphQLError(message, { extensions: { code } });
}

function positiveInteger(value, name) {
  if (!Number.isSafeInteger(value) || value < 1 || value > 2147483647) {
    throw inputError(`${name} debe ser un entero positivo`);
  }
}

function boundedText(value, name, max = 500) {
  if (typeof value !== "string" || !value.trim() || value.trim().length > max) {
    throw inputError(`${name} debe contener entre 1 y ${max} caracteres`);
  }
  return value.trim();
}

function normalizeDbError(error) {
  if (error?.code === 121) return inputError("El documento no cumple el JSON Schema");
  if (error?.code === 11000) return inputError("El identificador ya existe", "CONFLICT");
  return new GraphQLError("No se pudo completar la operación", {
    extensions: { code: "DATA_SOURCE_UNAVAILABLE" }
  });
}

function createPublicSchema(db, addressGrantConfig, useEtl = true, audit = async () => {}, options = {}) {
  const grants = parsePrincipalGrants(options.principalGrantConfig);
  const legacyAddressGrants = parseAddressGrants(addressGrantConfig);
  const reviews = db.collection(useEtl ? "col_products_reviews" : "product_reviews");
  const addresses = db.collection(useEtl ? "col_users_adress" : "user_addresses");
  const shipments = db.collection(useEtl ? "col_shipment_tracking" : "sending_tracking");
  const writer = options.writerDb;
  const pg = options.pg;
  const active = useEtl ? { status: true } : {};

  function principal(context) {
    if (!context.principal) {
      context.principal = principalFromAuthorization(context.authorization, grants, legacyAddressGrants);
    }
    return context.principal;
  }

  async function log(context, operation, collection, documentId, status, description,
    previousData = null, newData = null, subject = null, role = null) {
    await audit({
      subject: subject ?? principal(context).subject,
      role: role ?? principal(context).role,
      sourceIp: context.sourceIp ?? null,
      operation, collection, documentId: documentId ?? null, status, description,
      previousData, newData
    });
  }

  async function deny(context, operation, collection, documentId, code, message) {
    await log(context, operation, collection, documentId, "denied", code);
    throw inputError(message, code);
  }

  async function auditedRead(context, collection, description, action) {
    try {
      const result = await action();
      await log(context, "Read", collection, null, "success", description);
      return result;
    } catch (error) {
      if (error instanceof GraphQLError) throw error;
      await log(context, "Read", collection, null, "error", description);
      throw normalizeDbError(error);
    }
  }

  async function auditedWrite(context, operation, collection, documentId, before, after, action) {
    const safeBefore = before ? Object.fromEntries(Object.entries(before).filter(([key]) =>
      ["rating", "status", "order_status", "package_no"].includes(key))) : null;
    const safeAfter = after ? Object.fromEntries(Object.entries(after).filter(([key]) =>
      ["rating", "status", "order_status", "package_no", "changed_fields"].includes(key))) : null;
    await log(context, operation, collection, documentId, "pending", "Operación autorizada iniciada", safeBefore, safeAfter);
    try {
      const result = await action();
      await log(context, operation, collection, documentId, "success", "Operación completada", safeBefore, safeAfter);
      return result;
    } catch (error) {
      const deniedStatus = error?.extensions?.code === "FORBIDDEN" || error?.extensions?.code === "UNAUTHENTICATED";
      await log(context, operation, collection, documentId, deniedStatus ? "denied" : "error",
        deniedStatus ? error.extensions.code : "La operación falló");
      if (error instanceof GraphQLError) throw error;
      throw normalizeDbError(error);
    }
  }

  function requirePrincipal(context, collection, operation, document) {
    const actor = principal(context);
    if (actor.role === "not_registered") {
      throw inputError("Se requiere un token válido", "UNAUTHENTICATED");
    }
    if (!canAccess(actor, operation, collection, document)) {
      throw inputError("El rol o la propiedad del documento no autorizan esta operación", "FORBIDDEN");
    }
    if (!writer) throw inputError("La cuenta de escritura no está configurada", "DATA_SOURCE_UNAVAILABLE");
    return actor;
  }

  async function pgUser(userId) {
    positiveInteger(userId, "userId");
    const result = await pg.query("SELECT id FROM public.tb_users WHERE id = $1", [userId]);
    if (!result.rowCount) throw inputError("userId no existe en public.tb_users", "BAD_USER_INPUT");
  }

  async function pgProduct(productId) {
    positiveInteger(productId, "productId");
    const result = await pg.query("SELECT id, sku FROM public.tb_products WHERE id = $1", [productId]);
    if (!result.rowCount) throw inputError("productId no existe en public.tb_products", "BAD_USER_INPUT");
    return result.rows[0];
  }

  async function pgOrder(orderId) {
    positiveInteger(orderId, "sellerOrderId");
    const result = await pg.query(
      "SELECT id, seller_id, fulfillment_status FROM public.tb_buyer_orders WHERE id = $1", [orderId]
    );
    if (!result.rowCount) throw inputError("sellerOrderId no existe en public.tb_buyer_orders", "BAD_USER_INPUT");
    return result.rows[0];
  }

  async function getOwnedDocument(context, collection, id, ownerField) {
    const actor = principal(context);
    if (actor.role === "not_registered") return deny(context, "Update", collection, id,
      "UNAUTHENTICATED", "Se requiere un token válido");
    if (!writer) throw inputError("La cuenta de escritura no está configurada", "DATA_SOURCE_UNAVAILABLE");
    const found = await writer.collection(collection).findOne({ _id: id });
    if (!found) return deny(context, "Update", collection, id, "NOT_FOUND", "Documento no encontrado");
    if (!canAccess(actor, "update", collection, found)) return deny(context, "Update", collection, id,
      "FORBIDDEN", "El rol no puede modificar este documento");
    if (ownerField && found[ownerField] !== principal(context)[ownerField === "user_id" ? "userId" : "sellerUserId"] &&
        !["admin", "superadmin"].includes(principal(context).role)) {
      return deny(context, "Update", collection, id, "FORBIDDEN", "El token no autoriza modificar este titular");
    }
    return found;
  }

  const query = new GraphQLObjectType({
    name: "Query",
    fields: {
      allReviews: {
        description: "Devuelve las reseñas públicas activas.",
        type: new GraphQLList(Review),
        resolve: (_, __, context) => auditedRead(context, "col_products_reviews", "allReviews", () =>
          reviews.find(active, { projection: REVIEW_PROJECTION }).sort({ _id: 1 }).maxTimeMS(5000).toArray())
      },
      reviewsByProduct: {
        description: "Filtra las reseñas públicas por el identificador SQL del producto.",
        type: new GraphQLList(Review),
        args: { productId: { type: new GraphQLNonNull(GraphQLInt) } },
        resolve: (_, { productId }, context) => {
          positiveInteger(productId, "productId");
          return auditedRead(context, "col_products_reviews", "reviewsByProduct", () =>
            reviews.find({ ...active, product_id: productId }, { projection: REVIEW_PROJECTION })
              .sort({ _id: 1 }).maxTimeMS(5000).toArray());
        }
      },
      reviewsPaginated: {
        description: "Pagina reseñas activas; page comienza en 1 y limit no puede superar 100.",
        type: ReviewPage,
        args: {
          page: { type: new GraphQLNonNull(GraphQLInt), defaultValue: 1 },
          limit: { type: new GraphQLNonNull(GraphQLInt), defaultValue: 10 }
        },
        resolve: async (_, { page, limit }, context) => {
          positiveInteger(page, "page"); positiveInteger(limit, "limit");
          if (limit > 100) throw inputError("limit no puede superar 100");
          return auditedRead(context, "col_products_reviews", "reviewsPaginated", async () => {
            const total = await reviews.countDocuments(active, { maxTimeMS: 5000 });
            const totalPages = Math.ceil(total / limit);
            const items = page <= totalPages
              ? await reviews.find(active, { projection: REVIEW_PROJECTION }).sort({ _id: 1 })
                .skip((page - 1) * limit).limit(limit).maxTimeMS(5000).toArray()
              : [];
            return {
              items, total, page, limit, totalPages,
              hasNextPage: page < totalPages, hasPreviousPage: page > 1 && totalPages > 0
            };
          });
        }
      },
      userAddresses: {
        description: "Devuelve domicilios propios; admin puede consultar cualquier userId.",
        type: new GraphQLList(Address),
        args: { userId: { type: new GraphQLNonNull(GraphQLInt) } },
        resolve: async (_, { userId }, context) => {
          positiveInteger(userId, "userId");
          const actor = principal(context);
          if (actor.role === "not_registered") return deny(context, "Read", "col_users_adress", null,
            "UNAUTHENTICATED", "Se requiere un token válido");
          if (!canAccess(actor, "read", "col_users_adress", { user_id: userId })) {
            return deny(context, "Read", "col_users_adress", null, "FORBIDDEN",
              "El token no autoriza consultar este usuario");
          }
          return auditedRead(context, "col_users_adress", "userAddresses", () =>
            addresses.find({ user_id: userId, status: true }, { projection: ADDRESS_PROJECTION })
              .sort({ _id: 1 }).maxTimeMS(5000).toArray());
        }
      }
    }
  });

  const mutation = new GraphQLObjectType({
    name: "Mutation",
    fields: {
      createAddress: {
        type: Address,
        args: { input: { type: new GraphQLNonNull(AddressInput) } },
        resolve: async (_, { input }, context) => {
          const actor = principal(context);
          if (actor.role === "not_registered") return deny(context, "Create", "col_users_adress", null,
            "UNAUTHENTICATED", "Se requiere un token válido");
          const userId = actor.role === "buyer" ? actor.userId : input.userId;
          if (!Number.isSafeInteger(userId) || userId < 1) throw inputError("userId es obligatorio para este rol");
          if (input.userId !== undefined && actor.role === "buyer" && input.userId !== actor.userId) {
            return deny(context, "Create", "col_users_adress", null, "FORBIDDEN", "No puedes crear domicilios para otro usuario");
          }
          if (!canAccess(actor, "create", "col_users_adress", { user_id: userId })) {
            return deny(context, "Create", "col_users_adress", null, "FORBIDDEN", "El rol no puede crear domicilios");
          }
          requirePrincipal(context, "col_users_adress", "create", { user_id: userId });
          try { await pgUser(userId); } catch (error) {
            await log(context, "Create", "col_users_adress", null, "denied", error.extensions?.code || "BAD_USER_INPUT");
            throw error;
          }
          const id = `graphql:address:${randomUUID()}`;
          const now = new Date();
          const document = {
            _id: id, address_id: id, user_id: userId,
            street: boundedText(input.street, "street"),
            exterior_number: boundedText(input.exteriorNumber, "exteriorNumber", 40),
            interior_number: input.interiorNumber == null ? null : boundedText(input.interiorNumber, "interiorNumber", 40),
            neighborhood: boundedText(input.neighborhood, "neighborhood", 160),
            city: boundedText(input.city, "city", 120), state: boundedText(input.state, "state", 120),
            postal_code: boundedText(input.postalCode, "postalCode", 5), country: "MX",
            status: true, demo: true, creation_date: now, last_update: now
          };
          if (!/^\d{5}$/.test(document.postal_code)) throw inputError("postalCode debe tener cinco dígitos");
          await auditedWrite(context, "Create", "col_users_adress", id, null,
            { changed_fields: Object.keys(document).filter(key => !["street", "exterior_number", "interior_number", "neighborhood", "city", "state", "postal_code"].includes(key)) },
            async () => { await writer.collection("col_users_adress").insertOne(document); return document; });
          return document;
        }
      },
      updateAddress: {
        type: Address,
        args: {
          id: { type: new GraphQLNonNull(GraphQLID) }, street: { type: GraphQLString },
          exteriorNumber: { type: GraphQLString }, interiorNumber: { type: GraphQLString },
          neighborhood: { type: GraphQLString }, city: { type: GraphQLString },
          state: { type: GraphQLString }, postalCode: { type: GraphQLString }
        },
        resolve: async (_, args, context) => {
          const before = await getOwnedDocument(context, "col_users_adress", args.id, "user_id");
          const map = { street: "street", exteriorNumber: "exterior_number", interiorNumber: "interior_number",
            neighborhood: "neighborhood", city: "city", state: "state", postalCode: "postal_code" };
          const set = {};
          for (const [arg, field] of Object.entries(map)) {
            if (args[arg] !== undefined) set[field] = boundedText(args[arg], arg, field === "postal_code" ? 5 : 160);
          }
          if (!Object.keys(set).length) throw inputError("Indica al menos un campo para actualizar");
          if (set.postal_code && !/^\d{5}$/.test(set.postal_code)) throw inputError("postalCode debe tener cinco dígitos");
          set.last_update = new Date();
          await auditedWrite(context, "Update", "col_users_adress", args.id,
            { status: before.status }, { changed_fields: Object.keys(set).filter(k => k !== "last_update") },
            async () => {
              const result = await writer.collection("col_users_adress").updateOne({ _id: args.id, user_id: before.user_id }, { $set: set });
              if (result.matchedCount !== 1) throw inputError("El documento cambió durante la actualización", "CONFLICT");
              return writer.collection("col_users_adress").findOne({ _id: args.id });
            });
          return writer.collection("col_users_adress").findOne({ _id: args.id });
        }
      },
      deleteAddress: {
        type: new GraphQLNonNull(GraphQLBoolean),
        args: { id: { type: new GraphQLNonNull(GraphQLID) } },
        resolve: async (_, { id }, context) => {
          const before = await getOwnedDocument(context, "col_users_adress", id, "user_id");
          await auditedWrite(context, "Delete", "col_users_adress", id, { status: before.status }, null, async () => {
            const result = await writer.collection("col_users_adress").deleteOne({ _id: id, user_id: before.user_id });
            if (result.deletedCount !== 1) throw inputError("Documento no encontrado", "NOT_FOUND");
          });
          return true;
        }
      },
      createReview: {
        type: Review,
        args: {
          userId: { type: GraphQLInt }, productId: { type: new GraphQLNonNull(GraphQLInt) },
          rating: { type: new GraphQLNonNull(GraphQLInt) }, comment: { type: new GraphQLNonNull(GraphQLString) }
        },
        resolve: async (_, input, context) => {
          const actor = principal(context);
          if (actor.role === "not_registered") return deny(context, "Create", "col_products_reviews", null,
            "UNAUTHENTICATED", "Se requiere un token válido");
          const userId = actor.role === "buyer" ? actor.userId : input.userId;
          if (!Number.isSafeInteger(userId) || userId < 1) throw inputError("userId es obligatorio para este rol");
          if (input.userId !== undefined && actor.role === "buyer" && input.userId !== actor.userId) {
            return deny(context, "Create", "col_products_reviews", null, "FORBIDDEN", "No puedes crear reseñas para otro usuario");
          }
          if (input.rating < 1 || input.rating > 5) throw inputError("rating debe estar entre 1 y 5");
          if (!canAccess(actor, "create", "col_products_reviews", { user_id: userId })) {
            return deny(context, "Create", "col_products_reviews", null, "FORBIDDEN", "El rol no puede crear reseñas");
          }
          requirePrincipal(context, "col_products_reviews", "create", { user_id: userId });
          let product;
          try { await pgUser(userId); product = await pgProduct(input.productId); } catch (error) {
            await log(context, "Create", "col_products_reviews", null, "denied", error.extensions?.code || "BAD_USER_INPUT");
            throw error;
          }
          const id = `graphql:review:${randomUUID()}`;
          const now = new Date();
          const document = {
            _id: id, review_id: id, user_id: userId, product_id: input.productId, product_sku: product.sku,
            rating: input.rating, comment: boundedText(input.comment, "comment", 1000),
            verified_purchase: false, status: true, demo: true, creation_date: now, last_update: now
          };
          await auditedWrite(context, "Create", "col_products_reviews", id, null, { rating: document.rating },
            async () => { await writer.collection("col_products_reviews").insertOne(document); return document; });
          return document;
        }
      },
      updateReview: {
        type: Review,
        args: { id: { type: new GraphQLNonNull(GraphQLID) }, rating: { type: GraphQLInt }, comment: { type: GraphQLString } },
        resolve: async (_, args, context) => {
          const before = await getOwnedDocument(context, "col_products_reviews", args.id, "user_id");
          const set = {};
          if (args.rating !== undefined) {
            if (args.rating < 1 || args.rating > 5) throw inputError("rating debe estar entre 1 y 5");
            set.rating = args.rating;
          }
          if (args.comment !== undefined) set.comment = boundedText(args.comment, "comment", 1000);
          if (!Object.keys(set).length) throw inputError("Indica rating o comment para actualizar");
          set.last_update = new Date();
          await auditedWrite(context, "Update", "col_products_reviews", args.id,
            { rating: before.rating }, { rating: set.rating ?? before.rating, changed_fields: Object.keys(set).filter(k => k !== "last_update") },
            async () => {
              const result = await writer.collection("col_products_reviews").updateOne({ _id: args.id, user_id: before.user_id }, { $set: set });
              if (result.matchedCount !== 1) throw inputError("El documento cambió durante la actualización", "CONFLICT");
            });
          return writer.collection("col_products_reviews").findOne({ _id: args.id });
        }
      },
      deleteReview: {
        type: new GraphQLNonNull(GraphQLBoolean),
        args: { id: { type: new GraphQLNonNull(GraphQLID) } },
        resolve: async (_, { id }, context) => {
          const before = await getOwnedDocument(context, "col_products_reviews", id, "user_id");
          await auditedWrite(context, "Delete", "col_products_reviews", id, { rating: before.rating }, null, async () => {
            const result = await writer.collection("col_products_reviews").deleteOne({ _id: id, user_id: before.user_id });
            if (result.deletedCount !== 1) throw inputError("Documento no encontrado", "NOT_FOUND");
          });
          return true;
        }
      },
      createShipmentTracking: {
        type: Tracking,
        args: {
          sellerOrderId: { type: new GraphQLNonNull(GraphQLInt) },
          trackingNumber: { type: new GraphQLNonNull(GraphQLString) },
          carrier: { type: new GraphQLNonNull(GraphQLString) },
          packageNo: { type: GraphQLInt }, simulationOnly: { type: GraphQLBoolean, defaultValue: true }
        },
        resolve: async (_, input, context) => {
          const actor = principal(context);
          if (!["admin", "superadmin", "seller"].includes(actor.role)) {
            return deny(context, "Create", "col_shipment_tracking", null,
              actor.role === "not_registered" ? "UNAUTHENTICATED" : "FORBIDDEN",
              "El rol no puede crear seguimientos");
          }
          const order = await pgOrder(input.sellerOrderId);
          const sellerId = order.seller_id;
          if (actor.role === "seller" && actor.sellerUserId !== sellerId) {
            return deny(context, "Create", "col_shipment_tracking", null, "FORBIDDEN", "La orden pertenece a otro vendedor");
          }
          if (!canAccess(actor, "create", "col_shipment_tracking", { seller_user_id: sellerId })) {
            return deny(context, "Create", "col_shipment_tracking", null, "FORBIDDEN", "El rol no puede crear seguimientos");
          }
          requirePrincipal(context, "col_shipment_tracking", "create", { seller_user_id: sellerId });
          if (!ALLOWED_NEW_SHIPMENT_STATES.has(order.fulfillment_status)) {
            await log(context, "Create", "col_shipment_tracking", null, "denied", "ORDER_STATE_NOT_SHIPPABLE");
            throw inputError("El estado de la orden no admite un nuevo envío", "BAD_USER_INPUT");
          }
          if (input.packageNo !== undefined) {
            positiveInteger(input.packageNo, "packageNo");
            if (await shipments.countDocuments({ seller_order_id: order.id, package_no: input.packageNo })) {
              await log(context, "Create", "col_shipment_tracking", null, "denied", "DUPLICATE_PACKAGE_NO");
              throw inputError("Ese número de paquete ya está registrado para la orden", "CONFLICT");
            }
          }
          const id = `graphql:shipment:${randomUUID()}`;
          const state = orderState[order.fulfillment_status];
          const document = {
            _id: id, shipment_id: id, seller_order_id: order.id, seller_user_id: sellerId,
            order_status: order.fulfillment_status, tracking_number: boundedText(input.trackingNumber, "trackingNumber", 120),
            carrier: boundedText(input.carrier, "carrier", 120), status: state,
            estimated_delivery: null, events: [{ sequence_no: 1, occurred_at: new Date(), status: state }],
            demo: true, simulation_only: input.simulationOnly !== false,
            creation_date: new Date(), last_update: new Date()
          };
          if (input.packageNo !== undefined) document.package_no = input.packageNo;
          await auditedWrite(context, "Create", "col_shipment_tracking", id, null,
            { status: state, order_status: order.fulfillment_status, package_no: document.package_no ?? null },
            async () => { await writer.collection("col_shipment_tracking").insertOne(document); return document; });
          return document;
        }
      },
      updateShipmentTracking: {
        type: Tracking,
        args: {
          id: { type: new GraphQLNonNull(GraphQLID) }, carrier: { type: GraphQLString },
          trackingNumber: { type: GraphQLString }
        },
        resolve: async (_, args, context) => {
          const before = await getOwnedDocument(context, "col_shipment_tracking", args.id, "seller_user_id");
          const set = {};
          if (args.carrier !== undefined) set.carrier = boundedText(args.carrier, "carrier", 120);
          if (args.trackingNumber !== undefined) set.tracking_number = boundedText(args.trackingNumber, "trackingNumber", 120);
          if (!Object.keys(set).length) throw inputError("Indica carrier o trackingNumber para actualizar");
          set.last_update = new Date();
          await auditedWrite(context, "Update", "col_shipment_tracking", args.id,
            { status: before.status, order_status: before.order_status, package_no: before.package_no ?? null },
            { status: before.status, order_status: before.order_status, package_no: before.package_no ?? null,
              changed_fields: Object.keys(set).filter(k => k !== "last_update") },
            async () => {
              const result = await writer.collection("col_shipment_tracking").updateOne(
                { _id: args.id, seller_user_id: before.seller_user_id }, { $set: set });
              if (result.matchedCount !== 1) throw inputError("El documento cambió durante la actualización", "CONFLICT");
            });
          return writer.collection("col_shipment_tracking").findOne({ _id: args.id });
        }
      },
      deleteShipmentTracking: {
        type: new GraphQLNonNull(GraphQLBoolean),
        args: { id: { type: new GraphQLNonNull(GraphQLID) } },
        resolve: async (_, { id }, context) => {
          const before = await getOwnedDocument(context, "col_shipment_tracking", id, "seller_user_id");
          await auditedWrite(context, "Delete", "col_shipment_tracking", id,
            { status: before.status, order_status: before.order_status, package_no: before.package_no ?? null }, null,
            async () => {
              const result = await writer.collection("col_shipment_tracking").deleteOne(
                { _id: id, seller_user_id: before.seller_user_id });
              if (result.deletedCount !== 1) throw inputError("Documento no encontrado", "NOT_FOUND");
            });
          return true;
        }
      }
    }
  });

  return new GraphQLSchema({ query, mutation });
}

module.exports = { createPublicSchema, Review, Address, ReviewPage, Tracking };
