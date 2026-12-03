const express = require("express");
const { createHandler } = require("graphql-http/lib/use/express");
const {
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

const app = express();
const PORT = Number(process.env.PORT || 4000);
const MONGO_URI = process.env.MONGO_URI;
const DB_NAME = process.env.MONGO_DB || "db_test";
const COLECCION_PRUEBAS = "graphql_productos_prueba";

if (!MONGO_URI) {
  console.error("ERROR: Falta MONGO_URI");
  process.exit(1);
}

const client = new MongoClient(MONGO_URI);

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
    shipment_status: { type: GraphQLString },
    return_status: { type: GraphQLString },
    replacement_status: { type: GraphQLString },
    simulation_only: { type: GraphQLBoolean }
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

function consultaMongo(nombre, tipo, projection) {
  return {
    type: new GraphQLList(tipo),
    args: {
      limit: { type: GraphQLInt, defaultValue: 100 }
    },
    resolve: async (_, { limit }) => {
      if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
        throw new Error("El limite debe estar entre 1 y 100");
      }

      return client.db(DB_NAME)
        .collection(nombre)
        .find({}, { projection })
        .limit(limit)
        .maxTimeMS(5000)
        .toArray();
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
      "user_addresses",
      AddressType,
      addressProjection
    ),

    productReviews: consultaMongo(
      "product_reviews",
      ReviewType,
      reviewProjection
    ),

    sendingTracking: consultaMongo(
      "sending_tracking",
      TrackingType,
      trackingProjection
    ),

    reviewSummary: consultaMongo(
      "bdn240537_review_summary",
      ReviewSummaryType,
      { _id: 1, average_rating: 1, total_reviews: 1 }
    ),

    activeReviews: consultaMongo(
      "bdn240537_active_reviews",
      ReviewType,
      reviewProjection
    ),

    shipmentSummary: consultaMongo(
      "bdn240537_shipment_summary",
      ShipmentSummaryType,
      { _id: 1, total_shipments: 1 }
    ),

    activeAddresses: consultaMongo(
      "bdn240537_active_addresses",
      AddressType,
      addressProjection
    ),

    trackingByOrder: consultaMongo(
      "bdn240537_tracking_by_order",
      TrackingByOrderType,
      {
        _id: 0,
        total_shipments: 1,
        "tracking.fulfillment_type": 1,
        "tracking.shipment_status": 1,
        "tracking.return_status": 1,
        "tracking.replacement_status": 1,
        "tracking.simulation_only": 1
      }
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

const schema = new GraphQLSchema({
  query: QueryType
});

const APOLLO_SANDBOX_HTML = `<!DOCTYPE html>
<html lang="es">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="color-scheme" content="light dark" />
    <title>Apollo Sandbox - API NoSQL</title>
    <style>
      html, body { margin: 0; height: 100%; background: #ffffff; }
      #sandbox { position: absolute; inset: 0; }
    </style>
  </head>
  <body>
    <div id="sandbox"></div>
    <script src="https://embeddable-sandbox.cdn.apollographql.com/_latest/embeddable-sandbox.umd.production.min.js"></script>
    <script>
      new window.EmbeddedSandbox({
        target: "#sandbox",
        initialEndpoint: window.location.origin + "/graphql",
        endpointIsEditable: false,
        hideCookieToggle: true,
        initialState: {
          document: "{ mensaje }"
        }
      });
    </script>
  </body>
</html>`;

app.get("/", (req, res) => {
  res.redirect("/graphql");
});

app.get("/graphql", (req, res, next) => {
  if (req.query && req.query.query) {
    return next();
  }
  res.type("html").send(APOLLO_SANDBOX_HTML);
});

app.get("/health", (req, res) => {
  res.json({
    status: "ok",
    servicio: "GraphQL",
    database: DB_NAME
  });
});

app.all("/graphql", createHandler({ schema }));

async function iniciarServidor() {
  try {
    await client.connect();
    await client.db(DB_NAME).command({ ping: 1 });

    console.log("Conexion con MongoDB establecida correctamente");

    app.listen(PORT, "0.0.0.0", () => {
      console.log(`API GraphQL escuchando en el puerto ${PORT}`);
    });
  } catch (error) {
    console.error("Error al iniciar GraphQL:", error.message);
    await client.close();
    process.exit(1);
  }
}

iniciarServidor();
