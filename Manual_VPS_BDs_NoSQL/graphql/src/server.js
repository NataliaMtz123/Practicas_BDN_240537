const express = require("express");
const { createHandler } = require("graphql-http/lib/use/express");
const {
  GraphQLSchema,
  GraphQLObjectType,
  GraphQLString,
  GraphQLFloat,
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

const QueryType = new GraphQLObjectType({
  name: "Query",
  fields: {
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
  query: QueryType,
  mutation: MutationType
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
