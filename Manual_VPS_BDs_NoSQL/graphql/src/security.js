"use strict";

const { createHash } = require("node:crypto");
const BUSINESS_ROLES = new Set(["superadmin", "admin", "seller", "buyer", "support", "common"]);

function parsePrincipalGrants(config) {
  const data = JSON.parse(config || "{}");
  const entries = Object.entries(data).map(([digest, grant]) => {
    if (!/^[a-f0-9]{64}$/.test(digest) || !grant || typeof grant !== "object") {
      throw new Error("GRAPHQL_PRINCIPAL_GRANTS contiene una entrada inválida");
    }
    if (!BUSINESS_ROLES.has(grant.role) || typeof grant.subject !== "string" || !grant.subject ||
        !Number.isSafeInteger(grant.expiresAt) || grant.expiresAt < 1) {
      throw new Error("GRAPHQL_PRINCIPAL_GRANTS requiere sujeto, rol válido y vencimiento");
    }
    for (const key of ["userId", "sellerUserId"]) {
      if (grant[key] !== undefined && (!Number.isSafeInteger(grant[key]) || grant[key] < 1)) {
        throw new Error(`GRAPHQL_PRINCIPAL_GRANTS contiene ${key} inválido`);
      }
    }
    if (grant.role === "buyer" && !Number.isSafeInteger(grant.userId)) {
      throw new Error("El rol buyer requiere userId");
    }
    if (grant.role === "seller" && !Number.isSafeInteger(grant.sellerUserId)) {
      throw new Error("El rol seller requiere sellerUserId");
    }
    return [digest, Object.freeze({ ...grant, legacyAddressRead: false })];
  });
  return new Map(entries);
}

function parseAddressGrants(config) {
  const entries = Object.entries(JSON.parse(config || "{}")).map(([digest, value]) => {
    const grant = Number.isInteger(value) ? { userId: value, expiresAt: null } : value || {};
    if (!/^[a-f0-9]{64}$/.test(digest) || !Number.isSafeInteger(grant.userId) || grant.userId < 1 ||
        (grant.expiresAt !== null && grant.expiresAt !== undefined &&
          (!Number.isSafeInteger(grant.expiresAt) || grant.expiresAt < 1))) {
      throw new Error("GRAPHQL_ADDRESS_GRANTS contiene un permiso inválido");
    }
    return [digest, Object.freeze({ userId: grant.userId, expiresAt: grant.expiresAt ?? null })];
  });
  return new Map(entries);
}

function principalFromAuthorization(authorization, grants, addressGrants, now = Date.now()) {
  const match = /^Bearer ([a-f0-9]{64})$/i.exec(authorization || "");
  if (!match) return { subject: "anonymous", role: "not_registered", userId: null, sellerUserId: null };
  const digest = createHash("sha256").update(match[1].toLowerCase()).digest("hex");
  const grant = grants.get(digest);
  if (grant) {
    if (now >= grant.expiresAt) return { subject: "anonymous", role: "not_registered", userId: null, sellerUserId: null };
    return grant;
  }
  const addressGrant = addressGrants.get(digest);
  if (addressGrant && (addressGrant.expiresAt === null || now < addressGrant.expiresAt)) {
    return Object.freeze({
      subject: String(addressGrant.userId), role: "buyer", userId: addressGrant.userId,
      sellerUserId: null, legacyAddressRead: true
    });
  }
  return { subject: "anonymous", role: "not_registered", userId: null, sellerUserId: null };
}

function canAccess(principal, operation, collection, document = {}) {
  if (!principal || principal.role === "not_registered") {
    return operation === "read" && ["col_products_reviews", "col_shipment_tracking"].includes(collection);
  }
  if (principal.legacyAddressRead) {
    return operation === "read" && collection === "col_users_adress" &&
      document.user_id === principal.userId;
  }
  if (["superadmin", "admin"].includes(principal.role)) {
    return ["read", "create", "update", "delete"].includes(operation) &&
      ["col_users_adress", "col_products_reviews", "col_shipment_tracking"].includes(collection);
  }
  if (principal.role === "buyer") {
    return ["col_users_adress", "col_products_reviews"].includes(collection) &&
      ["read", "create", "update", "delete"].includes(operation) &&
      document.user_id === principal.userId;
  }
  if (principal.role === "seller") {
    return collection === "col_shipment_tracking" &&
      ["read", "create", "update", "delete"].includes(operation) &&
      document.seller_user_id === principal.sellerUserId;
  }
  if (principal.role === "support") {
    return operation === "read" && collection === "col_shipment_tracking";
  }
  if (principal.role === "common") {
    return operation === "read" && ["col_products_reviews", "col_shipment_tracking"].includes(collection);
  }
  return false;
}

module.exports = { BUSINESS_ROLES, parsePrincipalGrants, parseAddressGrants, principalFromAuthorization, canAccess };
