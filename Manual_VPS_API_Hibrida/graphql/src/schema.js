"use strict";

const { randomUUID } = require("node:crypto");
const {
  GraphQLSchema, GraphQLObjectType, GraphQLInputObjectType,
  GraphQLID, GraphQLString, GraphQLInt, GraphQLFloat, GraphQLBoolean, GraphQLList, GraphQLNonNull
} = require("graphql");

const config = require("./config");
const { loadActor } = require("./auth");
const { ANONYMOUS } = require("./auth");
const {
  assertAddressReader, assertAddressWriter, assertReviewAuthor,
  assertReviewModeratorOrOwner, assertTrackingCreator, assertTrackingReader,
  isElevated, isModerator
} = require("./access");
const { fail, normalizeMongoError } = require("./errors");

const REVIEW_PROJECTION = {
  _id: 1, review_id: 1, user_id: 1, product_id: 1, product_sku: 1, seller_user_id: 1,
  rating: 1, comment: 1, verified_purchase: 1, status: 1, creation_date: 1, last_update: 1
};
const ADDRESS_PROJECTION = {
  _id: 1, address_id: 1, user_id: 1, street: 1, exterior_number: 1, interior_number: 1,
  neighborhood: 1, city: 1, state: 1, postal_code: 1, country: 1, status: 1,
  creation_date: 1, last_update: 1
};
const TRACKING_PROJECTION = {
  _id: 1, shipment_id: 1, order_id: 1, seller_order_id: 1, seller_user_id: 1,
  tracking_number: 1, carrier: 1, package_no: 1, simulation_only: 1,
  order_status: 1, status: 1, estimated_delivery: 1, events: 1, creation_date: 1, last_update: 1
};

const ORDER_STATUS_TO_EVENT = {
  Pending: "pending",
  Accepted: "preparing",
  Preparing: "preparing",
  Sent: "in_transit",
  Delivered: "delivered",
  Canceled: "canceled",
  Returned: "returned"
};
const EVENT_STATUSES = new Set(["pending", "preparing", "in_transit", "delivered", "canceled", "returned"]);
const SHIPPABLE_ORDER_STATES = new Set(["Registered", "Payed", "Sended"]);

function iso(value) {
  if (!value) return null;
  return value instanceof Date ? value.toISOString() : String(value);
}

function positive(value, name, { max = 2147483647 } = {}) {
  if (!Number.isSafeInteger(value) || value < 1 || value > max) {
    throw fail.badInput(`${name} debe ser un entero entre 1 y ${max}`);
  }
  return value;
}

function bounded(value, name, max = 500) {
  if (typeof value !== "string" || !value.trim() || value.trim().length > max) {
    throw fail.badInput(`${name} debe contener entre 1 y ${max} caracteres`);
  }
  return value.trim();
}

function limitValue(value) {
  if (!Number.isInteger(value) || value < 1 || value > config.maxLimit) {
    throw fail.badInput(`limit debe estar entre 1 y ${config.maxLimit}`);
  }
  return value;
}

function requireSql(sql, feature) {
  if (!sql.available()) {
    throw fail.unavailable(`La operación ${feature} requiere PostgreSQL para validar el catálogo`);
  }
}

async function bestEffortActor(context) {
  try {
    return await loadActor(context);
  } catch {
    return ANONYMOUS;
  }
}

async function resolveProtected(context, audit, { write = false, collection, operation = "Read", description }, action) {
  try {
    const actor = await loadActor(context, { write });
    return await action(actor);
  } catch (error) {
    const code = error?.extensions?.code || "INTERNAL_SERVER_ERROR";
    if (["UNAUTHENTICATED", "FORBIDDEN", "DATA_SOURCE_UNAVAILABLE"].includes(code)) {
      const status = code === "DATA_SOURCE_UNAVAILABLE" ? "error" : "denied";
      await audit.record(context, {
        operation,
        collection,
        status,
        description: `${description} (${code}): ${error.message}`
      });
    }
    throw error;
  }
}

function createSchema({ db, sql, audit, version = "1.0.0" }) {
  const reviews = db.collection("col_products_reviews");
  const addresses = db.collection("col_users_adress");
  const shipments = db.collection("col_shipment_tracking");
  const u3Documents = { source: { $in: ["api", "graphql", "simulation", "isolated_test"] } };
  const active = { ...u3Documents, status: true };

  async function findReview(id) {
    const document = await reviews.findOne({ ...u3Documents, $or: [{ _id: String(id) }, { review_id: String(id) }] });
    if (!document) throw fail.notFound("Reseña no encontrada");
    return document;
  }

  async function findAddress(id) {
    const document = await addresses.findOne({ ...u3Documents, $or: [{ _id: String(id) }, { address_id: String(id) }] });
    if (!document) throw fail.notFound("Domicilio no encontrado");
    return document;
  }

  async function findShipment(id) {
    const document = await shipments.findOne({ ...u3Documents, $or: [{ _id: String(id) }, { shipment_id: String(id) }] });
    if (!document) throw fail.notFound("Seguimiento no encontrado");
    return document;
  }

  function actorIdFromInput(input, actor) {
    if (!input.userId) return actor.id;
    if (["buyer", "common"].includes(actor.role) && Number(input.userId) !== Number(actor.id)) {
      throw fail.forbidden("No puedes operar documentos de otro usuario");
    }
    return positive(input.userId, "userId");
  }

  function sellerOwnsDocument(actor, document) {
    if (isElevated(actor)) return;
    if (actor.role !== "seller" || Number(document.seller_user_id) !== Number(actor.id)) {
      throw fail.forbidden("El seguimiento pertenece a otro vendedor");
    }
  }

  // ---------------------------------------------------------------------------
  // Tipos de salida
  // ---------------------------------------------------------------------------
  const ReviewType = new GraphQLObjectType({
    name: "Review",
    fields: {
      id: { type: GraphQLID, resolve: (value) => value._id },
      review_id: { type: GraphQLString },
      user_id: { type: GraphQLInt },
      product_id: { type: GraphQLInt },
      product_sku: { type: GraphQLString },
      seller_user_id: { type: GraphQLInt },
      rating: { type: GraphQLInt },
      comment: { type: GraphQLString },
      verified_purchase: { type: GraphQLBoolean },
      status: { type: GraphQLBoolean },
      created_at: { type: GraphQLString, resolve: (value) => iso(value.creation_date) },
      updated_at: { type: GraphQLString, resolve: (value) => iso(value.last_update) }
    }
  });

  const ReviewSummaryType = new GraphQLObjectType({
    name: "ReviewSummary",
    fields: {
      product_id: { type: GraphQLInt },
      average_rating: { type: GraphQLFloat },
      total_reviews: { type: GraphQLInt },
      histogram: { type: GraphQLString, resolve: (value) => JSON.stringify(value.histogram || {}) }
    }
  });

  const PublicReviewRatingType = new GraphQLObjectType({
    name: "PublicReviewRating",
    fields: {
      product_id: { type: GraphQLInt },
      rating: { type: GraphQLInt },
      created_at: { type: GraphQLString, resolve: (value) => iso(value.creation_date) }
    }
  });

  const AddressType = new GraphQLObjectType({
    name: "Address",
    fields: {
      id: { type: GraphQLID, resolve: (value) => value._id },
      address_id: { type: GraphQLString },
      user_id: { type: GraphQLInt },
      street: { type: GraphQLString },
      exterior_number: { type: GraphQLString },
      interior_number: { type: GraphQLString },
      neighborhood: { type: GraphQLString },
      city: { type: GraphQLString },
      state: { type: GraphQLString },
      postal_code: { type: GraphQLString },
      country_code: { type: GraphQLString, resolve: (value) => value.country || "MX" },
      formatted_address: {
        type: GraphQLString,
        resolve: (value) => [value.street, value.exterior_number, value.interior_number,
          value.neighborhood, value.city, value.state, value.postal_code]
          .filter(Boolean).join(", ")
      },
      status: { type: GraphQLBoolean },
      created_at: { type: GraphQLString, resolve: (value) => iso(value.creation_date) },
      updated_at: { type: GraphQLString, resolve: (value) => iso(value.last_update) }
    }
  });

  const TrackingEventType = new GraphQLObjectType({
    name: "TrackingEvent",
    fields: {
      sequence_no: { type: GraphQLInt },
      occurred_at: { type: GraphQLString, resolve: (value) => iso(value.occurred_at) },
      status: { type: GraphQLString },
      description: { type: GraphQLString }
    }
  });

  const TrackingType = new GraphQLObjectType({
    name: "ShipmentTracking",
    fields: {
      id: { type: GraphQLID, resolve: (value) => value._id },
      shipment_id: { type: GraphQLString },
      order_id: { type: GraphQLInt, resolve: (value) => value.order_id ?? null },
      seller_order_id: { type: GraphQLInt, resolve: (value) => value.seller_order_id ?? null },
      seller_user_id: { type: GraphQLInt },
      tracking_number: { type: GraphQLString },
      carrier: { type: GraphQLString },
      package_no: { type: GraphQLInt },
      status: { type: GraphQLString },
      order_status: { type: GraphQLString },
      simulation_only: { type: GraphQLBoolean, resolve: (value) => value.simulation_only ?? value.demo ?? false },
      estimated_delivery: { type: GraphQLString, resolve: (value) => iso(value.estimated_delivery) },
      events: { type: new GraphQLList(TrackingEventType) },
      created_at: { type: GraphQLString, resolve: (value) => iso(value.creation_date) },
      updated_at: { type: GraphQLString, resolve: (value) => iso(value.last_update) }
    }
  });

  const TrackingByOrderType = new GraphQLObjectType({
    name: "TrackingByOrder",
    fields: {
      order_id: { type: GraphQLInt },
      total_shipments: { type: GraphQLInt },
      tracking: { type: new GraphQLList(TrackingType) }
    }
  });

  const ShipmentSummaryType = new GraphQLObjectType({
    name: "ShipmentSummary",
    fields: {
      status: { type: GraphQLString },
      total: { type: GraphQLInt }
    }
  });

  const ReviewPageType = new GraphQLObjectType({
    name: "ReviewPage",
    fields: {
      items: { type: new GraphQLNonNull(new GraphQLList(ReviewType)) },
      total: { type: new GraphQLNonNull(GraphQLInt) },
      page: { type: new GraphQLNonNull(GraphQLInt) },
      limit: { type: new GraphQLNonNull(GraphQLInt) },
      totalPages: { type: new GraphQLNonNull(GraphQLInt) },
      hasNextPage: { type: new GraphQLNonNull(GraphQLBoolean) },
      hasPreviousPage: { type: new GraphQLNonNull(GraphQLBoolean) }
    }
  });

  const ServiceInfoType = new GraphQLObjectType({
    name: "ServiceInfo",
    fields: {
      service: { type: GraphQLString },
      version: { type: GraphQLString },
      database: { type: GraphQLString },
      engines: { type: new GraphQLList(GraphQLString) },
      auth: { type: GraphQLString }
    }
  });

  // ---------------------------------------------------------------------------
  // Entradas
  // ---------------------------------------------------------------------------
  const AddressInput = new GraphQLInputObjectType({
    name: "AddressInput",
    fields: {
      userId: { type: GraphQLInt },
      street: { type: new GraphQLNonNull(GraphQLString) },
      exteriorNumber: { type: new GraphQLNonNull(GraphQLString) },
      interiorNumber: { type: GraphQLString },
      neighborhood: { type: new GraphQLNonNull(GraphQLString) },
      city: { type: new GraphQLNonNull(GraphQLString) },
      state: { type: new GraphQLNonNull(GraphQLString) },
      postalCode: { type: new GraphQLNonNull(GraphQLString) }
    }
  });

  const AddressUpdateInput = new GraphQLInputObjectType({
    name: "AddressUpdateInput",
    fields: {
      street: { type: GraphQLString },
      exteriorNumber: { type: GraphQLString },
      interiorNumber: { type: GraphQLString },
      neighborhood: { type: GraphQLString },
      city: { type: GraphQLString },
      state: { type: GraphQLString },
      postalCode: { type: GraphQLString }
    }
  });

  // ---------------------------------------------------------------------------
  // Query
  // ---------------------------------------------------------------------------
  const QueryType = new GraphQLObjectType({
    name: "Query",
    fields: {
      serviceInfo: {
        type: ServiceInfoType,
        resolve: () => ({
          service: "ecommerce-u3-graphql",
          version,
          database: config.mongoDb,
          engines: ["mongodb", "postgresql"],
          auth: "JWT HS256"
        })
      },
      mensaje: {
        type: GraphQLString,
        resolve: () => "API GraphQL de la Unidad 3 funcionando correctamente"
      },
      allReviews: {
        description: "Reseñas activas visibles públicamente.",
        type: new GraphQLList(ReviewType),
        args: { limit: { type: GraphQLInt, defaultValue: 100 } },
        resolve: async (_, { limit }, context) => {
          const max = limitValue(limit);
          await bestEffortActor(context);
          return audit.read(context, "col_products_reviews", "Consulta de reseñas activas", () =>
            reviews.find(active, { projection: REVIEW_PROJECTION })
              .sort({ creation_date: -1, _id: 1 }).limit(max).maxTimeMS(5000).toArray());
        }
      },
      activeReviews: {
        description: "Alias de continuidad de la Unidad 2 para reseñas activas.",
        type: new GraphQLList(ReviewType),
        args: { limit: { type: GraphQLInt, defaultValue: 100 } },
        resolve: async (_, { limit }, context) => {
          const max = limitValue(limit);
          await bestEffortActor(context);
          return audit.read(context, "col_products_reviews", "Consulta de reseñas activas (alias)", () =>
            reviews.find(active, { projection: REVIEW_PROJECTION })
              .sort({ creation_date: -1, _id: 1 }).limit(max).maxTimeMS(5000).toArray());
        }
      },
      reviewsByProduct: {
        description: "Reseñas activas de un producto del catálogo PostgreSQL.",
        type: new GraphQLList(ReviewType),
        args: {
          productId: { type: new GraphQLNonNull(GraphQLInt) },
          limit: { type: GraphQLInt, defaultValue: 100 }
        },
        resolve: async (_, { productId, limit }, context) => {
          const id = positive(productId, "productId");
          const max = limitValue(limit);
          await bestEffortActor(context);
          return audit.read(context, "col_products_reviews", `Reseñas del producto ${id}`, () =>
            reviews.find({ ...active, product_id: id }, { projection: REVIEW_PROJECTION })
              .sort({ creation_date: -1, _id: 1 }).limit(max).maxTimeMS(5000).toArray());
        }
      },
      reviewsPaginated: {
        description: "Paginación de reseñas activas; limit no supera el máximo configurado.",
        type: ReviewPageType,
        args: {
          page: { type: GraphQLInt, defaultValue: 1 },
          limit: { type: GraphQLInt, defaultValue: 10 }
        },
        resolve: async (_, { page, limit }, context) => {
          const currentPage = positive(page, "page");
          const max = limitValue(limit);
          await bestEffortActor(context);
          return audit.read(context, "col_products_reviews", "Paginación de reseñas activas", async () => {
            const total = await reviews.countDocuments(active, { maxTimeMS: 5000 });
            const totalPages = Math.ceil(total / max);
            const items = currentPage <= totalPages
              ? await reviews.find(active, { projection: REVIEW_PROJECTION })
                .sort({ creation_date: -1, _id: 1 })
                .skip((currentPage - 1) * max).limit(max).maxTimeMS(5000).toArray()
              : [];
            return {
              items,
              total,
              page: currentPage,
              limit: max,
              totalPages,
              hasNextPage: currentPage < totalPages,
              hasPreviousPage: currentPage > 1 && totalPages > 0
            };
          });
        }
      },
      publicReviewRatings: {
        description: "Calificaciones de Unidad 3 consultadas en la vista pública de reseñas.",
        type: new GraphQLList(PublicReviewRatingType),
        args: {
          productId: { type: new GraphQLNonNull(GraphQLInt) },
          limit: { type: GraphQLInt, defaultValue: 20 }
        },
        resolve: async (_, { productId, limit }, context) => {
          const id = positive(productId, "productId");
          const max = limitValue(limit);
          return audit.read(context, "vw_public_reviews", "Calificaciones de la vista pública", () =>
            reviews.aggregate([
              { $match: { ...active, product_id: id } },
              { $sort: { creation_date: -1, _id: 1 } },
              { $limit: max },
              { $lookup: { from: "vw_public_reviews", localField: "_id", foreignField: "_id", as: "public_rating" } },
              { $unwind: "$public_rating" },
              { $replaceWith: "$public_rating" }
            ], { maxTimeMS: 5000 }).toArray());
        }
      },
      reviewSummary: {
        description: "Promedio e histograma de reseñas activas de un producto.",
        type: ReviewSummaryType,
        args: { productId: { type: new GraphQLNonNull(GraphQLInt) } },
        resolve: async (_, { productId }, context) => {
          const id = positive(productId, "productId");
          await bestEffortActor(context);
          return audit.read(context, "col_products_reviews", `Resumen de reseñas del producto ${id}`, async () => {
            const rows = await reviews.aggregate([
              { $match: { ...active, product_id: id } },
              { $group: { _id: "$rating", count: { $sum: 1 } } }
            ], { maxTimeMS: 5000 }).toArray();
            const histogram = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
            let total = 0;
            let sum = 0;
            for (const row of rows) {
              histogram[row._id] = row.count;
              total += row.count;
              sum += row._id * row.count;
            }
            return {
              product_id: id,
              average_rating: total ? Number((sum / total).toFixed(2)) : null,
              total_reviews: total,
              histogram
            };
          });
        }
      },
      userAddresses: {
        description: "Domicilios propios; admin/support pueden consultar cualquier userId.",
        type: new GraphQLList(AddressType),
        args: { userId: { type: new GraphQLNonNull(GraphQLInt) } },
        resolve: async (_, { userId }, context) => resolveProtected(
          context, audit,
          { collection: "col_users_adress", description: `Consulta protegida userAddresses(${userId})` },
          async (actor) => {
            assertAddressReader(actor, positive(userId, "userId"));
            return audit.read(context, "col_users_adress", `Domicilios del usuario ${userId}`, () =>
              addresses.find({ ...active, user_id: userId }, { projection: ADDRESS_PROJECTION })
                .sort({ _id: 1 }).maxTimeMS(5000).toArray());
          }
        )
      },
      activeAddresses: {
        description: "Domicilios activos globales; restringido a soporte/administración.",
        type: new GraphQLList(AddressType),
        args: { limit: { type: GraphQLInt, defaultValue: 100 } },
        resolve: async (_, { limit }, context) => resolveProtected(
          context, audit,
          { collection: "col_users_adress", description: "Consulta protegida activeAddresses" },
          async (actor) => {
            if (!isModerator(actor)) throw fail.forbidden("Solo soporte o administración consultan domicilios globales");
            const max = limitValue(limit);
            return audit.read(context, "col_users_adress", "Domicilios activos globales", () =>
              addresses.find(active, { projection: ADDRESS_PROJECTION })
                .sort({ _id: 1 }).limit(max).maxTimeMS(5000).toArray());
          }
        )
      },
      sendingTracking: {
        description: "Seguimientos visibles para el vendedor titular o moderación.",
        type: new GraphQLList(TrackingType),
        args: {
          limit: { type: GraphQLInt, defaultValue: 100 },
          sellerUserId: { type: GraphQLInt }
        },
        resolve: async (_, { limit, sellerUserId }, context) => resolveProtected(
          context, audit,
          { collection: "col_shipment_tracking", description: "Consulta protegida sendingTracking" },
          async (actor) => {
            assertTrackingReader(actor);
            const max = limitValue(limit);
            const filter = { ...u3Documents };
            if (actor.role === "seller") filter.seller_user_id = actor.id;
            else if (sellerUserId) filter.seller_user_id = positive(sellerUserId, "sellerUserId");
            return audit.read(context, "col_shipment_tracking", "Consulta de seguimientos", () =>
              shipments.find(filter, { projection: TRACKING_PROJECTION })
                .sort({ creation_date: -1, _id: 1 }).limit(max).maxTimeMS(5000).toArray());
          }
        )
      },
      trackingByOrder: {
        description: "Seguimientos de un pedido con control de propiedad (comprador, vendedor o moderación).",
        type: TrackingByOrderType,
        args: { orderId: { type: new GraphQLNonNull(GraphQLInt) } },
        resolve: async (_, { orderId }, context) => resolveProtected(
          context, audit,
          { collection: "col_shipment_tracking", description: `Consulta protegida trackingByOrder(${orderId})` },
          async (actor) => {
            const id = positive(orderId, "orderId");
            if (!isModerator(actor)) {
              requireSql(sql, "trackingByOrder");
              const order = await sql.order(id);
              if (!order) throw fail.notFound("Pedido no encontrado");
              const buyer = Number(order.user_id) === Number(actor.id);
              const seller = actor.role === "seller" && await sql.sellerOwnsOrder(actor.id, id);
              if (!buyer && !seller) throw fail.forbidden("El pedido pertenece a otro usuario");
            }
            const documents = await audit.read(context, "col_shipment_tracking", `Seguimientos del pedido ${id}`, () =>
              shipments.find({ ...u3Documents, order_id: id }, { projection: TRACKING_PROJECTION })
                .sort({ _id: 1 }).maxTimeMS(5000).toArray());
            return { order_id: id, total_shipments: documents.length, tracking: documents };
          }
        )
      },
      shipmentSummary: {
        description: "Conteo de seguimientos por estado documental.",
        type: new GraphQLList(ShipmentSummaryType),
        resolve: async (_, __, context) => {
          await bestEffortActor(context);
          return audit.read(context, "col_shipment_tracking", "Resumen de seguimientos por estado", async () => {
            const rows = await shipments.aggregate([
              { $match: u3Documents },
              { $group: { _id: "$status", total: { $sum: 1 } } },
              { $sort: { _id: 1 } }
            ], { maxTimeMS: 5000 }).toArray();
            return rows.map((row) => ({ status: row._id, total: row.total }));
          });
        }
      }
    }
  });

  // ---------------------------------------------------------------------------
  // Mutation
  // ---------------------------------------------------------------------------
  const MutationType = new GraphQLObjectType({
    name: "Mutation",
    fields: {
      createReview: {
        type: ReviewType,
        args: {
          userId: { type: GraphQLInt },
          productId: { type: new GraphQLNonNull(GraphQLInt) },
          rating: { type: new GraphQLNonNull(GraphQLInt) },
          comment: { type: new GraphQLNonNull(GraphQLString) }
        },
        resolve: async (_, input, context) => {
          const actor = await loadActor(context, { write: true });
          assertReviewAuthor(actor);
          requireSql(sql, "createReview");
          const productId = positive(input.productId, "productId");
          if (!Number.isInteger(input.rating) || input.rating < 1 || input.rating > 5) {
            throw fail.badInput("rating debe estar entre 1 y 5");
          }
          const comment = input.comment.trim();
          if (comment.length < 1 || comment.length > 1000) {
            throw fail.badInput("comment debe contener entre 1 y 1000 caracteres");
          }
          const userId = actorIdFromInput(input, actor);
          const product = await sql.product(productId);
          if (!product) throw fail.notFound("El producto no existe en el catálogo");
          if (!product.status) throw fail.badInput("El producto está inactivo");
          const duplicate = await reviews.findOne({ ...u3Documents, product_id: productId, user_id: userId, status: true });
          if (duplicate) throw fail.conflict("Ya existe una reseña activa de este usuario para el producto");
          const providerId = await sql.productProvider(productId);
          if (providerId && Number(providerId) === Number(userId)) {
            throw fail.forbidden("El vendedor no puede reseñar su propio producto");
          }
          const verified = await sql.purchased(userId, productId);
          const now = new Date();
          const document = {
            _id: randomUUID(),
            review_id: `REV-${randomUUID()}`,
            user_id: userId,
            product_id: productId,
            product_sku: product.sku,
            seller_user_id: providerId,
            rating: input.rating,
            comment,
            verified_purchase: Boolean(verified),
            status: true,
            source: "graphql",
            demo: false,
            creation_date: now,
            last_update: now
          };
          return audit.write(context, {
            operation: "Create",
            collection: "col_products_reviews",
            documentId: document._id,
            description: "Alta de reseña",
            after: { product_id: productId, user_id: userId, rating: input.rating, verified_purchase: document.verified_purchase }
          }, async () => {
            try {
              await reviews.insertOne(document);
            } catch (error) {
              throw normalizeMongoError(error, "No se pudo crear la reseña");
            }
            return document;
          });
        }
      },
      updateReview: {
        type: ReviewType,
        args: {
          id: { type: new GraphQLNonNull(GraphQLID) },
          rating: { type: GraphQLInt },
          comment: { type: GraphQLString },
          status: { type: GraphQLBoolean }
        },
        resolve: async (_, args, context) => {
          const actor = await loadActor(context, { write: true });
          const current = await findReview(args.id);
          const access = assertReviewModeratorOrOwner(actor, current.user_id);
          if (!access.owner && (args.rating !== undefined || args.comment !== undefined)) {
            throw fail.forbidden("El moderador no altera el contenido del autor; solo la visibilidad");
          }
          const changes = {};
          if (args.rating !== undefined) {
            if (!Number.isInteger(args.rating) || args.rating < 1 || args.rating > 5) {
              throw fail.badInput("rating debe estar entre 1 y 5");
            }
            changes.rating = args.rating;
          }
          if (args.comment !== undefined) changes.comment = bounded(args.comment, "comment", 1000);
          if (args.status !== undefined) changes.status = args.status;
          if (!Object.keys(changes).length) throw fail.badInput("Indica rating, comment o status");
          changes.last_update = new Date();
          return audit.write(context, {
            operation: "Update",
            collection: "col_products_reviews",
            documentId: current._id,
            description: "Actualización de reseña",
            before: { rating: current.rating, status: current.status },
            after: { changed_fields: Object.keys(changes).filter((key) => key !== "last_update") }
          }, async () => {
            try {
              await reviews.updateOne({ _id: current._id }, { $set: changes });
            } catch (error) {
              throw normalizeMongoError(error, "No se pudo actualizar la reseña");
            }
            return reviews.findOne({ _id: current._id });
          });
        }
      },
      deleteReview: {
        type: new GraphQLNonNull(GraphQLBoolean),
        args: { id: { type: new GraphQLNonNull(GraphQLID) } },
        resolve: async (_, { id }, context) => {
          const actor = await loadActor(context, { write: true });
          const current = await findReview(id);
          assertReviewModeratorOrOwner(actor, current.user_id);
          return audit.write(context, {
            operation: "Delete",
            collection: "col_products_reviews",
            documentId: current._id,
            description: "Baja lógica de reseña",
            before: { status: current.status }
          }, async () => {
            try {
              await reviews.updateOne({ _id: current._id },
                { $set: { status: false, last_update: new Date() } });
            } catch (error) {
              throw normalizeMongoError(error, "No se pudo desactivar la reseña");
            }
            return true;
          });
        }
      },
      createAddress: {
        type: AddressType,
        args: { input: { type: new GraphQLNonNull(AddressInput) } },
        resolve: (_, { input }, context) => resolveProtected(context, audit, {
          write: true,
          operation: "Create",
          collection: "col_users_adress",
          description: "Alta de domicilio"
        }, async (actor) => {
          const userId = actorIdFromInput(input, actor);
          assertAddressWriter(actor, userId);
          requireSql(sql, "createAddress");
          const user = await sql.user(userId);
          if (!user) throw fail.badInput("userId no existe en tb_users");
          if (!user.status) throw fail.badInput("El usuario está inactivo");
          const postalCode = bounded(input.postalCode, "postalCode", 5);
          if (!/^\d{5}$/.test(postalCode)) throw fail.badInput("postalCode debe tener cinco dígitos");
          const id = `graphql:address:${randomUUID()}`;
          const now = new Date();
          const document = {
            _id: id,
            address_id: id,
            user_id: userId,
            street: bounded(input.street, "street", 200),
            exterior_number: bounded(input.exteriorNumber, "exteriorNumber", 40),
            interior_number: input.interiorNumber ? bounded(input.interiorNumber, "interiorNumber", 40) : null,
            neighborhood: bounded(input.neighborhood, "neighborhood", 160),
            city: bounded(input.city, "city", 120),
            state: bounded(input.state, "state", 120),
            postal_code: postalCode,
            country: "MX",
            status: true,
            source: "graphql",
            demo: false,
            creation_date: now,
            last_update: now
          };
          return audit.write(context, {
            operation: "Create",
            collection: "col_users_adress",
            documentId: id,
            description: "Alta de domicilio",
            after: { user_id: userId, city: document.city, state: document.state }
          }, async () => {
            try {
              await addresses.insertOne(document);
            } catch (error) {
              throw normalizeMongoError(error, "No se pudo crear el domicilio");
            }
            return document;
          });
        })
      },
      updateAddress: {
        type: AddressType,
        args: {
          id: { type: new GraphQLNonNull(GraphQLID) },
          input: { type: new GraphQLNonNull(AddressUpdateInput) }
        },
        resolve: async (_, { id, input }, context) => {
          const actor = await loadActor(context, { write: true });
          const current = await findAddress(id);
          assertAddressWriter(actor, current.user_id);
          const map = {
            street: ["street", 200], exteriorNumber: ["exterior_number", 40],
            interiorNumber: ["interior_number", 40], neighborhood: ["neighborhood", 160],
            city: ["city", 120], state: ["state", 120], postalCode: ["postal_code", 5]
          };
          const changes = {};
          for (const [arg, [field, max]] of Object.entries(map)) {
            if (input[arg] !== undefined) {
              changes[field] = field === "interior_number" && input[arg] === ""
                ? null
                : bounded(input[arg], arg, max);
            }
          }
          if (!Object.keys(changes).length) throw fail.badInput("Indica al menos un campo para actualizar");
          if (changes.postal_code && !/^\d{5}$/.test(changes.postal_code)) {
            throw fail.badInput("postalCode debe tener cinco dígitos");
          }
          changes.last_update = new Date();
          return audit.write(context, {
            operation: "Update",
            collection: "col_users_adress",
            documentId: current._id,
            description: "Actualización de domicilio",
            before: { status: current.status },
            after: { changed_fields: Object.keys(changes).filter((key) => key !== "last_update") }
          }, async () => {
            try {
              await addresses.updateOne({ _id: current._id }, { $set: changes });
            } catch (error) {
              throw normalizeMongoError(error, "No se pudo actualizar el domicilio");
            }
            return addresses.findOne({ _id: current._id });
          });
        }
      },
      deleteAddress: {
        type: new GraphQLNonNull(GraphQLBoolean),
        args: { id: { type: new GraphQLNonNull(GraphQLID) } },
        resolve: async (_, { id }, context) => {
          const actor = await loadActor(context, { write: true });
          const current = await findAddress(id);
          assertAddressWriter(actor, current.user_id);
          return audit.write(context, {
            operation: "Delete",
            collection: "col_users_adress",
            documentId: current._id,
            description: "Baja lógica de domicilio",
            before: { status: current.status }
          }, async () => {
            try {
              await addresses.updateOne({ _id: current._id },
                { $set: { status: false, last_update: new Date() } });
            } catch (error) {
              throw normalizeMongoError(error, "No se pudo desactivar el domicilio");
            }
            return true;
          });
        }
      },
      createShipmentTracking: {
        type: TrackingType,
        args: {
          orderId: { type: new GraphQLNonNull(GraphQLInt) },
          trackingNumber: { type: new GraphQLNonNull(GraphQLString) },
          carrier: { type: new GraphQLNonNull(GraphQLString) },
          packageNo: { type: GraphQLInt },
          simulationOnly: { type: GraphQLBoolean, defaultValue: true }
        },
        resolve: async (_, input, context) => {
          const actor = await loadActor(context, { write: true });
          assertTrackingCreator(actor);
          requireSql(sql, "createShipmentTracking");
          const orderId = positive(input.orderId, "orderId");
          const order = await sql.order(orderId);
          if (!order) throw fail.notFound("El pedido no existe en PostgreSQL");
          if (!SHIPPABLE_ORDER_STATES.has(order.status_string)) {
            throw fail.badInput(`El estado ${order.status_string} no admite un nuevo envío`);
          }
          const sellers = await sql.orderSellers(orderId);
          let sellerUserId;
          if (actor.role === "seller") {
            if (!sellers.includes(Number(actor.id))) throw fail.forbidden("El pedido pertenece a otro vendedor");
            sellerUserId = Number(actor.id);
          } else {
            sellerUserId = sellers[0] ?? actor.id;
          }
          if (input.packageNo !== undefined) {
            positive(input.packageNo, "packageNo");
            const duplicate = await shipments.findOne({ ...u3Documents, order_id: orderId, package_no: input.packageNo });
            if (duplicate) throw fail.conflict("Ese número de paquete ya está registrado para el pedido");
          }
          const eventStatus = ORDER_STATUS_TO_EVENT[order.fulfillment_status] || "pending";
          const id = `graphql:shipment:${randomUUID()}`;
          const now = new Date();
          const document = {
            _id: id,
            shipment_id: id,
            order_id: orderId,
            seller_user_id: sellerUserId,
            tracking_number: bounded(input.trackingNumber, "trackingNumber", 150),
            carrier: bounded(input.carrier, "carrier", 100),
            package_no: input.packageNo,
            simulation_only: input.simulationOnly !== false,
            order_status: order.fulfillment_status,
            status: eventStatus,
            estimated_delivery: null,
            events: [{
              sequence_no: 1,
              occurred_at: now,
              status: eventStatus,
              description: "Seguimiento creado desde GraphQL"
            }],
            source: "graphql",
            demo: false,
            creation_date: now,
            last_update: now
          };
          return audit.write(context, {
            operation: "Create",
            collection: "col_shipment_tracking",
            documentId: id,
            description: "Alta de seguimiento",
            after: { order_id: orderId, status: eventStatus, order_status: order.fulfillment_status }
          }, async () => {
            try {
              await shipments.insertOne(document);
            } catch (error) {
              throw normalizeMongoError(error, "No se pudo crear el seguimiento");
            }
            return document;
          });
        }
      },
      updateShipmentTracking: {
        type: TrackingType,
        args: {
          id: { type: new GraphQLNonNull(GraphQLID) },
          carrier: { type: GraphQLString },
          trackingNumber: { type: GraphQLString }
        },
        resolve: async (_, args, context) => {
          const actor = await loadActor(context, { write: true });
          const current = await findShipment(args.id);
          sellerOwnsDocument(actor, current);
          const changes = {};
          if (args.carrier !== undefined) changes.carrier = bounded(args.carrier, "carrier", 100);
          if (args.trackingNumber !== undefined) {
            changes.tracking_number = bounded(args.trackingNumber, "trackingNumber", 150);
          }
          if (!Object.keys(changes).length) throw fail.badInput("Indica carrier o trackingNumber");
          changes.last_update = new Date();
          return audit.write(context, {
            operation: "Update",
            collection: "col_shipment_tracking",
            documentId: current._id,
            description: "Actualización de seguimiento",
            before: { carrier: current.carrier, status: current.status },
            after: { changed_fields: Object.keys(changes).filter((key) => key !== "last_update") }
          }, async () => {
            try {
              await shipments.updateOne({ _id: current._id }, { $set: changes });
            } catch (error) {
              throw normalizeMongoError(error, "No se pudo actualizar el seguimiento");
            }
            return shipments.findOne({ _id: current._id });
          });
        }
      },
      appendTrackingEvent: {
        type: TrackingType,
        args: {
          id: { type: new GraphQLNonNull(GraphQLID) },
          status: { type: new GraphQLNonNull(GraphQLString) },
          description: { type: GraphQLString }
        },
        resolve: async (_, args, context) => {
          const actor = await loadActor(context, { write: true });
          const current = await findShipment(args.id);
          sellerOwnsDocument(actor, current);
          if (!EVENT_STATUSES.has(args.status)) {
            throw fail.badInput(`status debe ser uno de ${[...EVENT_STATUSES].join(", ")}`);
          }
          const events = Array.isArray(current.events) ? current.events : [];
          const sequence = events.reduce((max, event) => Math.max(max, Number(event.sequence_no) || 0), 0) + 1;
          const event = {
            sequence_no: sequence,
            occurred_at: new Date(),
            status: args.status,
            description: args.description ? bounded(args.description, "description", 300) : undefined
          };
          const changes = {
            events: [...events, event],
            status: args.status,
            last_update: new Date()
          };
          if (args.status === "in_transit") changes.order_status = "Sent";
          if (args.status === "delivered") changes.order_status = "Delivered";
          if (args.status === "canceled") changes.order_status = "Canceled";
          if (args.status === "returned") changes.order_status = "Returned";
          return audit.write(context, {
            operation: "Update",
            collection: "col_shipment_tracking",
            documentId: current._id,
            description: `Evento de seguimiento ${args.status}`,
            before: { status: current.status },
            after: { status: args.status, sequence_no: sequence }
          }, async () => {
            try {
              await shipments.updateOne({ _id: current._id }, { $set: changes });
            } catch (error) {
              throw normalizeMongoError(error, "No se pudo registrar el evento");
            }
            return shipments.findOne({ _id: current._id });
          });
        }
      },
      deleteShipmentTracking: {
        type: new GraphQLNonNull(GraphQLBoolean),
        args: { id: { type: new GraphQLNonNull(GraphQLID) } },
        resolve: async (_, { id }, context) => {
          const actor = await loadActor(context, { write: true });
          const current = await findShipment(id);
          sellerOwnsDocument(actor, current);
          return audit.write(context, {
            operation: "Delete",
            collection: "col_shipment_tracking",
            documentId: current._id,
            description: "Eliminación de seguimiento",
            before: { status: current.status, order_id: current.order_id ?? current.seller_order_id }
          }, async () => {
            try {
              await shipments.deleteOne({ _id: current._id });
            } catch (error) {
              throw normalizeMongoError(error, "No se pudo eliminar el seguimiento");
            }
            return true;
          });
        }
      }
    }
  });

  return new GraphQLSchema({ query: QueryType, mutation: MutationType });
}

module.exports = { createSchema, ORDER_STATUS_TO_EVENT, EVENT_STATUSES };
