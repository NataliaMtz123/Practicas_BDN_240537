const { createHash } = require("node:crypto");
const {
  GraphQLError, GraphQLSchema, GraphQLObjectType, GraphQLID, GraphQLString,
  GraphQLInt, GraphQLBoolean, GraphQLList, GraphQLNonNull
} = require("graphql");

const reviewProjection = { _id: 1, product_id: 1, rating: 1, revision: 1, created_at: 1 };
const addressProjection = {
  _id: 1, user_id: 1, formatted_address: 1, country_code: 1,
  kind: 1, is_default: 1, status: 1
};

const Review = new GraphQLObjectType({
  name: "Review",
  fields: {
    id: { type: GraphQLID, resolve: review => review._id },
    product_id: { type: GraphQLInt },
    rating: { type: GraphQLInt },
    verified_purchase: { type: GraphQLBoolean },
    revision: { type: GraphQLInt },
    created_at: { type: GraphQLString, resolve: review => review.creation_date?.toISOString() ?? review.created_at }
  }
});

const Address = new GraphQLObjectType({
  name: "Address",
  fields: {
    id: { type: GraphQLID, resolve: address => address._id },
    user_id: { type: GraphQLInt },
    formatted_address: {
      type: GraphQLString,
      resolve: address => address.street
        ? [address.street, address.exterior_number, address.interior_number, address.neighborhood,
            address.city, address.state, address.postal_code].filter(Boolean).join(", ")
        : address.formatted_address
    },
    country_code: { type: GraphQLString, resolve: address => address.country ?? address.country_code },
    kind: { type: GraphQLString },
    is_default: { type: GraphQLBoolean },
    status: { type: GraphQLBoolean }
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

function validatePositiveInteger(value, name) {
  if (!Number.isInteger(value) || value < 1) {
    throw new GraphQLError(`${name} debe ser un entero positivo`, {
      extensions: { code: "BAD_USER_INPUT" }
    });
  }
}

function parseAddressGrants(config) {
  const entries = Object.entries(JSON.parse(config || "{}")).map(([digest, value]) => {
    const { userId, expiresAt } = Number.isInteger(value)
      ? { userId: value, expiresAt: null }
      : value || {};
    if (!/^[a-f0-9]{64}$/.test(digest) ||
        !Number.isInteger(userId) || userId < 1 || userId > 2147483647 ||
        (expiresAt !== null && (!Number.isSafeInteger(expiresAt) || expiresAt < 1))) {
      throw new Error("GRAPHQL_ADDRESS_GRANTS contiene un permiso inválido");
    }
    return [digest, { userId, expiresAt }];
  });
  return new Map(entries);
}

async function queryMongo(operation) {
  try {
    return await operation();
  } catch (error) {
    console.error("Error de consulta MongoDB:", error.name);
    throw new GraphQLError("No se pudo consultar MongoDB", {
      extensions: { code: "DATA_SOURCE_UNAVAILABLE" }
    });
  }
}

function createPublicSchema(db, grantConfig, useEtl = false, audit = async () => {}) {
  const grants = parseAddressGrants(grantConfig);
  const reviews = db.collection(useEtl ? "col_products_reviews" : "product_reviews");
  const addresses = db.collection(useEtl ? "col_users_adress" : "user_addresses");
  const visible = useEtl ? { status: true } : {};
  const projection = useEtl ? { _id: 1, product_id: 1, rating: 1, creation_date: 1, verified_purchase: 1 } : reviewProjection;
  const addressFields = {
    _id: 1, user_id: 1, street: 1, exterior_number: 1, interior_number: 1,
    neighborhood: 1, city: 1, state: 1, postal_code: 1, country: 1, status: 1
  };
  const reviewCursor = filter => reviews.find({ ...visible, ...filter }, { projection })
    .sort({ _id: 1 }).maxTimeMS(5000);

  return new GraphQLSchema({
    query: new GraphQLObjectType({
      name: "Query",
      fields: {
        allReviews: {
          description: useEtl ? "Devuelve todas las reseñas públicas." : "Devuelve todas las reseñas, sin filtro de estado.",
          type: new GraphQLList(Review),
          resolve: () => queryMongo(() => reviewCursor({}).toArray())
        },
        reviewsByProduct: {
          description: "Filtra las reseñas por el identificador numérico del producto.",
          type: new GraphQLList(Review),
          args: { productId: { type: new GraphQLNonNull(GraphQLInt) } },
          resolve: (_, { productId }) => {
            validatePositiveInteger(productId, "productId");
            return queryMongo(() => reviewCursor({ product_id: productId }).toArray());
          }
        },
        reviewsPaginated: {
          description: "Pagina las reseñas desde la página 1, con un máximo de 100 por página.",
          type: ReviewPage,
          args: {
            page: { type: new GraphQLNonNull(GraphQLInt), defaultValue: 1 },
            limit: { type: new GraphQLNonNull(GraphQLInt), defaultValue: 10 }
          },
          resolve: (_, { page, limit }) => {
            validatePositiveInteger(page, "page");
            validatePositiveInteger(limit, "limit");
            if (limit > 100) {
              throw new GraphQLError("limit no puede superar 100", {
                extensions: { code: "BAD_USER_INPUT" }
              });
            }

            return queryMongo(async () => {
              const total = await reviews.countDocuments(visible, { maxTimeMS: 5000 });
              const totalPages = Math.ceil(total / limit);
              const items = page <= totalPages
                ? await reviewCursor({}).skip((page - 1) * limit).limit(limit).toArray()
                : [];
              return {
                items, total, page, limit, totalPages,
                hasNextPage: page < totalPages,
                hasPreviousPage: page > 1 && totalPages > 0
              };
            });
          }
        },
        userAddresses: {
          description: "Devuelve los domicilios vigentes del usuario autorizado por el token Bearer.",
          type: new GraphQLList(Address),
          args: { userId: { type: new GraphQLNonNull(GraphQLInt) } },
          resolve: async (_, { userId }, { authorization }) => {
            validatePositiveInteger(userId, "userId");
            const match = /^Bearer ([a-f0-9]{64})$/i.exec(authorization || "");
            const digest = match && createHash("sha256").update(match[1]).digest("hex");
            const grant = grants.get(digest);
            if (!grant || (grant.expiresAt !== null && Date.now() >= grant.expiresAt)) {
              await queryMongo(() => audit("anonymous", "not_registered", "denied"));
              throw new GraphQLError("Se requiere un token válido", {
                extensions: { code: "UNAUTHENTICATED" }
              });
            }
            if (grant.userId !== userId) {
              await queryMongo(() => audit(String(grant.userId), "buyer", "denied"));
              throw new GraphQLError("El token no autoriza consultar este usuario", {
                extensions: { code: "FORBIDDEN" }
              });
            }
            return queryMongo(async () => {
              const result = await addresses.find(
                useEtl ? { user_id: userId, status: true } : { user_id: userId, deleted_at: null },
                { projection: useEtl ? addressFields : addressProjection }
              ).sort({ _id: 1 }).maxTimeMS(5000).toArray();
              await audit(String(grant.userId), "buyer", "success");
              return result;
            });
          }
        }
      }
    })
  });
}

module.exports = { createPublicSchema };
