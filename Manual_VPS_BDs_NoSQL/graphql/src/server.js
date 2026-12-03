const express = require("express");
const { createHandler } = require("graphql-http/lib/use/express");
const {
  GraphQLError,
  GraphQLSchema,
  GraphQLObjectType,
  GraphQLString,
  GraphQLFloat,
  GraphQLBoolean,
  GraphQLInt,
  GraphQLList,
  GraphQLNonNull
} = require("graphql");
const { MongoClient } = require("mongodb");
const { Pool } = require("pg");
const { randomUUID } = require("node:crypto");
const { createPublicSchema } = require("./public-schema");
const { parsePrincipalGrants, parseAddressGrants, principalFromAuthorization, canAccess } = require("./security");

const app = express();
const PORT = Number(process.env.PORT || 4000);
const MONGO_URI = process.env.MONGO_URI;
const DB_NAME = process.env.MONGO_DB || "db_test";
const COLECCION_PRUEBAS = "graphql_productos_prueba"; // Legacy schema remains unreachable; never mounted.
const useEtl = process.env.GRAPHQL_DATASET === "etl";
const principalGrants = parsePrincipalGrants(process.env.GRAPHQL_PRINCIPAL_GRANTS);
const addressGrants = parseAddressGrants(useEtl
  ? process.env.GRAPHQL_ETL_ADDRESS_GRANTS
  : process.env.GRAPHQL_ADDRESS_GRANTS);

if (!MONGO_URI) {
  console.error("ERROR: Falta MONGO_URI");
  process.exit(1);
}

const client = new MongoClient(MONGO_URI);
const auditUri = process.env.GRAPHQL_AUDIT_MONGO_URI;
const writeUri = process.env.GRAPHQL_WRITE_MONGO_URI;
const pgDsn = process.env.GRAPHQL_POSTGRES_DSN;
const trustedProxyIp = process.env.GRAPHQL_TRUSTED_PROXY_IP;
if (useEtl && !auditUri) {
  throw new Error("El conjunto ETL requiere GRAPHQL_AUDIT_MONGO_URI");
}
const auditClient = useEtl ? new MongoClient(auditUri) : null;
const writerClient = useEtl && writeUri ? new MongoClient(writeUri) : null;
const pgPool = useEtl && pgDsn ? new Pool({ connectionString: pgDsn, max: 3, connectionTimeoutMillis: 5000 }) : null;

async function auditAddress(event) {
  if (!auditClient) return;
  await auditClient.db(DB_NAME).collection("col_logs").insertOne({
    _id: randomUUID(), timestamp: new Date(), source: "graphql", operation: event.operation,
    authenticated_user: event.subject || "anonymous", role: event.role || "not_registered",
    source_ip: event.sourceIp || null, collection: event.collection,
    document_id: event.documentId == null ? null : String(event.documentId),
    description: String(event.description || "GraphQL operation").slice(0, 240),
    operation_status: event.status, previous_data: event.previousData || null, new_data: event.newData || null
  });
}

const ProductoType = new GraphQLObjectType({
  name: "Producto",
  fields: {
    product_ID: { type: GraphQLInt },
    name: { type: GraphQLString },
    price: { type: GraphQLFloat },
    stock: { type: GraphQLInt },
    status: { type: GraphQLString },
    category_ID: { type: GraphQLInt }
  }
});

const camposProducto = {
  product_ID: { type: new GraphQLNonNull(GraphQLInt) },
  name: { type: new GraphQLNonNull(GraphQLString) },
  price: { type: new GraphQLNonNull(GraphQLFloat) },
  stock: { type: new GraphQLNonNull(GraphQLInt) },
  status: { type: GraphQLString },
  category_ID: { type: GraphQLInt }
};

function coleccionPruebas() {
  return client.db(DB_NAME).collection(COLECCION_PRUEBAS);
}


// ============================================
// TIPOS GRAPHQL PARA MONGODB
// ============================================

const AddressType = new GraphQLObjectType({
  name: "UserAddress",
  fields: {
    country_code: { type: GraphQLString },
    kind: { type: GraphQLString },
    is_default: { type: GraphQLBoolean },
    status: { type: GraphQLBoolean }
  }
});

const ReviewType = new GraphQLObjectType({
  name: "ProductReview",
  fields: {
    product_id: { type: GraphQLInt },
    rating: { type: GraphQLInt },
    revision: { type: GraphQLInt }
  }
});

const TrackingType = new GraphQLObjectType({
  name: "SendingTracking",
  fields: {
    fulfillment_type: { type: GraphQLString },
    shipment_status: { type: GraphQLString, resolve: shipment => shipment.shipment_status ?? shipment.status },
    seller_order_id: { type: GraphQLInt },
    return_status: { type: GraphQLString },
    replacement_status: { type: GraphQLString },
    simulation_only: { type: GraphQLBoolean, resolve: shipment => shipment.demo ?? shipment.simulation_only }
  }
});

const ReviewSummaryType = new GraphQLObjectType({
  name: "ReviewSummary",
  fields: {
    _id: { type: GraphQLInt },
    average_rating: { type: GraphQLFloat },
    total_reviews: { type: GraphQLInt }
  }
});

const ShipmentSummaryType = new GraphQLObjectType({
  name: "ShipmentSummary",
  fields: {
    _id: { type: GraphQLString },
    total_shipments: { type: GraphQLInt }
  }
});

const TrackingByOrderType = new GraphQLObjectType({
  name: "TrackingByOrder",
  fields: {
    total_shipments: { type: GraphQLInt },
    tracking: { type: new GraphQLList(TrackingType) }
  }
});

// ============================================
// CONSULTAS DE SOLO LECTURA
// ============================================

function consultaMongo(nombre, tipo, projection, pipeline) {
  return {
    type: new GraphQLList(tipo),
    args: {
      limit: { type: GraphQLInt, defaultValue: 100 },
      userId: { type: GraphQLInt }
    },
    resolve: async (_, { limit, userId }, context) => {
      if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
        throw new Error("El limite debe estar entre 1 y 100");
      }
      const collection = client.db(DB_NAME).collection(nombre);
      const actor = principalFromAuthorization(context?.authorization, principalGrants, addressGrants);
      const restriction = {};
      if (useEtl && nombre === "col_shipment_tracking") {
        if (actor.role === "buyer") {
          await auditAddress({ subject: actor.subject, role: actor.role, operation: "Read",
            collection: nombre, status: "denied", description: "compat buyer shipment access" });
          throw new GraphQLError("El rol buyer no puede consultar seguimientos de envío", {
            extensions: { code: "FORBIDDEN" }
          });
        }
        if (actor.role === "seller") restriction.seller_user_id = actor.sellerUserId;
      }
      if (useEtl && nombre === "col_users_adress") {
        if (!Number.isSafeInteger(userId) || userId < 1 || actor.role === "not_registered") {
          await auditAddress({ subject: actor.subject, role: actor.role, operation: "Read",
            collection: nombre, status: "denied", description: "compat userAddresses" });
          throw new GraphQLError("Se requiere un token válido y userId", { extensions: { code: "UNAUTHENTICATED" } });
        }
        if (!canAccess(actor, "read", nombre, { user_id: userId })) {
          await auditAddress({ subject: actor.subject, role: actor.role, operation: "Read",
            collection: nombre, status: "denied", description: "compat userAddresses ownership" });
          throw new GraphQLError("El token no autoriza consultar este usuario", { extensions: { code: "FORBIDDEN" } });
        }
      }
      try {
        let result;
        if (pipeline) {
          const stages = [];
          if (Object.keys(restriction).length) stages.push({ $match: restriction });
          if (nombre === "col_users_adress" && useEtl) stages.push({ $match: { user_id: userId } });
          stages.push(...pipeline);
          result = await collection.aggregate([...stages, { $project: projection }, { $limit: limit }],
            { maxTimeMS: 5000 }).toArray();
        } else {
          const filter = { ...restriction };
          if (nombre === "col_users_adress" && useEtl) filter.user_id = userId;
          result = await collection.find(filter, { projection }).limit(limit).maxTimeMS(5000).toArray();
        }
        await auditAddress({ subject: actor.subject, role: actor.role, operation: "Read",
          collection: nombre, status: "success", description: "compat " + nombre });
        return result;
      } catch (error) {
        await auditAddress({ subject: actor.subject, role: actor.role, operation: "Read",
          collection: nombre, status: "error", description: "compat " + nombre });
        throw error;
      }
    }
  };
}

const addressProjection = {
  _id: 0,
  country_code: 1,
  kind: 1,
  is_default: 1,
  status: 1
};

const reviewProjection = {
  _id: 0,
  product_id: 1,
  rating: 1,
  revision: 1
};

const etlAddressProjection = { _id: 0, country_code: "$country", status: 1 };
const etlActive = [{ $match: { status: true } }];

const trackingProjection = {
  _id: 0,
  fulfillment_type: 1,
  shipment_status: 1,
  return_status: 1,
  replacement_status: 1,
  simulation_only: 1
};

const QueryType = new GraphQLObjectType({
  name: "Query",
  fields: {

    userAddresses: consultaMongo(
      useEtl ? "col_users_adress" : "user_addresses",
      AddressType,
      useEtl ? etlAddressProjection : addressProjection,
      useEtl ? [] : undefined
    ),

    productReviews: consultaMongo(
      useEtl ? "col_products_reviews" : "product_reviews",
      ReviewType,
      reviewProjection,
      useEtl ? etlActive : undefined
    ),

    sendingTracking: consultaMongo(
      useEtl ? "col_shipment_tracking" : "sending_tracking",
      TrackingType,
      useEtl ? { _id: 0, status: 1, demo: 1, seller_order_id: 1 } : trackingProjection
    ),

    reviewSummary: consultaMongo(
      useEtl ? "col_products_reviews" : "bdn240537_review_summary",
      ReviewSummaryType,
      { _id: 1, average_rating: 1, total_reviews: 1 },
      useEtl ? [
        ...etlActive,
        { $group: { _id: "$product_id", average_rating: { $avg: "$rating" }, total_reviews: { $sum: 1 } } },
        { $sort: { _id: 1 } }
      ] : undefined
    ),

    activeReviews: consultaMongo(
      useEtl ? "col_products_reviews" : "bdn240537_active_reviews",
      ReviewType,
      reviewProjection,
      useEtl ? etlActive : undefined
    ),

    shipmentSummary: consultaMongo(
      useEtl ? "col_shipment_tracking" : "bdn240537_shipment_summary",
      ShipmentSummaryType,
      { _id: 1, total_shipments: 1 },
      useEtl ? [{ $group: { _id: "$status", total_shipments: { $sum: 1 } } }, { $sort: { _id: 1 } }] : undefined
    ),

    activeAddresses: consultaMongo(
      useEtl ? "col_users_adress" : "bdn240537_active_addresses",
      AddressType,
      useEtl ? etlAddressProjection : addressProjection,
      useEtl ? etlActive : undefined
    ),

    trackingByOrder: consultaMongo(
      useEtl ? "col_shipment_tracking" : "bdn240537_tracking_by_order",
      TrackingByOrderType,
      useEtl ? { _id: 0, total_shipments: 1, tracking: 1 } : {
        _id: 0,
        total_shipments: 1,
        "tracking.fulfillment_type": 1,
        "tracking.shipment_status": 1,
        "tracking.return_status": 1,
        "tracking.replacement_status": 1,
        "tracking.simulation_only": 1
      },
      useEtl ? [
        { $sort: { _id: 1 } },
        { $group: { _id: "$seller_order_id", total_shipments: { $sum: 1 },
          tracking: { $push: { seller_order_id: "$seller_order_id", status: "$status", demo: "$demo" } } } },
        { $sort: { _id: 1 } }
      ] : undefined
    ),


    mensaje: {
      type: GraphQLString,
      resolve: () => "API GraphQL funcionando correctamente"
    },

    productos: {
      type: new GraphQLList(ProductoType),
      resolve: async () =>
        client.db(DB_NAME).collection("tbd_products").find({}).toArray()
    },

    producto: {
      type: ProductoType,
      args: {
        product_ID: { type: GraphQLInt }
      },
      resolve: async (_, args) =>
        client.db(DB_NAME)
          .collection("tbd_products")
          .findOne({ product_ID: args.product_ID })
    },

    productosPrueba: {
      type: new GraphQLList(ProductoType),
      resolve: async () =>
        coleccionPruebas().find({}).sort({ product_ID: 1 }).toArray()
    },

    productoPrueba: {
      type: ProductoType,
      args: {
        product_ID: { type: new GraphQLNonNull(GraphQLInt) }
      },
      resolve: async (_, args) =>
        coleccionPruebas().findOne({ product_ID: args.product_ID })
    }
  }
});

const MutationType = new GraphQLObjectType({
  name: "Mutation",
  fields: {
    crearProductoPrueba: {
      type: ProductoType,
      args: camposProducto,
      resolve: async (_, args) => {
        if (args.price < 0 || args.stock < 0) {
          throw new Error("El precio y el stock no pueden ser negativos");
        }

        const producto = {
          product_ID: args.product_ID,
          name: args.name,
          price: args.price,
          stock: args.stock,
          status: args.status || "active",
          category_ID: args.category_ID ?? null
        };

        await coleccionPruebas().insertOne(producto);
        return producto;
      }
    },

    actualizarProductoPrueba: {
      type: ProductoType,
      args: {
        product_ID: { type: new GraphQLNonNull(GraphQLInt) },
        name: { type: GraphQLString },
        price: { type: GraphQLFloat },
        stock: { type: GraphQLInt },
        status: { type: GraphQLString },
        category_ID: { type: GraphQLInt }
      },
      resolve: async (_, args) => {
        const { product_ID, ...cambios } = args;

        if (
          (cambios.price !== undefined && cambios.price < 0) ||
          (cambios.stock !== undefined && cambios.stock < 0)
        ) {
          throw new Error("El precio y el stock no pueden ser negativos");
        }

        if (Object.keys(cambios).length === 0) {
          throw new Error("Debes indicar al menos un campo para actualizar");
        }

        await coleccionPruebas().updateOne(
          { product_ID },
          { $set: cambios }
        );

        return coleccionPruebas().findOne({ product_ID });
      }
    },

    eliminarProductoPrueba: {
      type: GraphQLString,
      args: {
        product_ID: { type: new GraphQLNonNull(GraphQLInt) }
      },
      resolve: async (_, args) => {
        const resultado = await coleccionPruebas().deleteOne({
          product_ID: args.product_ID
        });

        return resultado.deletedCount === 1
          ? "Producto eliminado correctamente"
          : "Producto no encontrado";
      }
    }
  }
});

const legacySchema = new GraphQLSchema({
  query: QueryType
});

const publicHandler = createHandler({
  schema: createPublicSchema(
    client.db(DB_NAME),
    useEtl ? process.env.GRAPHQL_ETL_ADDRESS_GRANTS : process.env.GRAPHQL_ADDRESS_GRANTS,
    useEtl,
    auditAddress,
    { writerDb: writerClient?.db(DB_NAME), pg: pgPool, principalGrantConfig: process.env.GRAPHQL_PRINCIPAL_GRANTS }
  ),
  context: request => {
    const raw = request.raw;
    const peer = raw.socket?.remoteAddress?.replace(/^::ffff:/, "");
    const sourceIp = trustedProxyIp && peer === trustedProxyIp ? raw.headers["x-real-ip"] : null;
    return { authorization: raw.headers.authorization, sourceIp: typeof sourceIp === "string" ? sourceIp : null };
  }
});
const legacyHandler = createHandler({
  schema: legacySchema,
  context: request => {
    const raw = request.raw;
    const peer = raw.socket?.remoteAddress?.replace(/^::ffff:/, "");
    const sourceIp = trustedProxyIp && peer === trustedProxyIp ? raw.headers["x-real-ip"] : null;
    return { authorization: raw.headers.authorization, sourceIp: typeof sourceIp === "string" ? sourceIp : null };
  }
});

const SANDBOX_EXAMPLE_QUERY = `query ExampleQuery {
  allReviews {
    product_id
    rating
  }
}`;

const SANDBOX_TRACKING_QUERY = `query SeguimientoDemo {
  sendingTracking(limit: 10) {
    seller_order_id
    shipment_status
    simulation_only
  }
}`;

const sandboxHtml = (endpoint, example) => `<!DOCTYPE html>
<html lang="es">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="color-scheme" content="light dark" />
    <title>Apollo Sandbox - API NoSQL</title>
    <style>
      html, body { margin: 0; height: 100%; overflow: hidden; background: #ffffff; }
      #sandbox { position: fixed; inset: 0; }
    </style>
  </head>
  <body>
    <div id="sandbox"></div>
    <script src="https://embeddable-sandbox.cdn.apollographql.com/_latest/embeddable-sandbox.umd.production.min.js"></script>
    <script>
      new window.EmbeddedSandbox({
        target: "#sandbox",
        initialEndpoint: window.location.origin + ${JSON.stringify(endpoint)},
        endpointIsEditable: false,
        hideCookieToggle: true,
        initialState: {
          document: ${JSON.stringify(example)}
        }
      });
    </script>
  </body>
</html>`;

app.get("/", (req, res) => {
  res.redirect("/graphql");
});

app.get("/graphql", (req, res, next) => {
  const legacy = req.query.version === "1";
  if (req.query.query || req.query.extensions || (legacy && req.accepts(["json", "html"]) !== "html")) {
    return next();
  }
  res.set("Cache-Control", "no-cache").type("html").send(legacy
    ? sandboxHtml("/graphql?version=1", SANDBOX_TRACKING_QUERY)
    : sandboxHtml("/graphql", SANDBOX_EXAMPLE_QUERY));
});

app.get("/health", (req, res) => {
  res.json({
    status: "ok",
    servicio: "GraphQL",
    database: DB_NAME
  });
});

app.all("/graphql", (req, res, next) => {
  const handler = req.query.version === "1" ? legacyHandler : publicHandler;
  return handler(req, res, next);
});

async function iniciarServidor() {
  try {
    await client.connect();
    await client.db(DB_NAME).command({ ping: 1 });
    if (auditClient) {
      await auditClient.connect();
      await auditClient.db(DB_NAME).command({ ping: 1 });
    }
    if (writerClient) {
      await writerClient.connect();
      await writerClient.db(DB_NAME).command({ ping: 1 });
    }
    if (useEtl && (!writerClient || !pgPool)) throw new Error("Faltan credenciales técnicas para escritura/validación SQL");
    if (pgPool) await pgPool.query("SELECT 1");

    console.log("Conexion con MongoDB establecida correctamente");

    app.listen(PORT, "0.0.0.0", () => {
      console.log(`API GraphQL escuchando en el puerto ${PORT}`);
    });
  } catch (error) {
    console.error("Error al iniciar GraphQL:", error.message);
    await client.close();
    if (auditClient) await auditClient.close();
    if (writerClient) await writerClient.close();
    if (pgPool) await pgPool.end();
    process.exit(1);
  }
}

iniciarServidor();
