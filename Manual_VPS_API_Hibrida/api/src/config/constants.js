"use strict";

const ROLES = Object.freeze({
  SUPERADMIN: "superadmin",
  ADMIN: "admin",
  SELLER: "seller",
  BUYER: "buyer",
  SUPPORT: "support",
  COMMON: "common",
  NOT_REGISTERED: "not_registered"
});

const AUTHENTICATED_ROLES = Object.freeze([
  ROLES.SUPERADMIN, ROLES.ADMIN, ROLES.SELLER,
  ROLES.BUYER, ROLES.SUPPORT, ROLES.COMMON
]);

const ALL_ROLES = Object.freeze([...AUTHENTICATED_ROLES, ROLES.NOT_REGISTERED]);

const ORDER_STATUSES = Object.freeze([
  "Registered", "Payed", "Canceled", "Delivered", "Devolved", "Attended", "Sended"
]);

const ORDER_TRANSITIONS = Object.freeze({
  Registered: ["Payed", "Canceled", "Attended"],
  Payed: ["Sended", "Canceled", "Devolved"],
  Sended: ["Delivered", "Devolved"],
  Delivered: ["Devolved", "Attended"],
  Attended: ["Payed", "Canceled"],
  Devolved: ["Attended"],
  Canceled: []
});

const SHIPMENT_STATUSES = Object.freeze([
  "Pending", "LabelCreated", "ReadyToShip", "InTransit", "OutForDelivery",
  "Delivered", "DeliveryFailed", "Lost", "Returned"
]);

const MONGO_SHIPMENT_STATUSES = Object.freeze([
  "pending", "preparing", "in_transit", "delivered", "canceled", "returned"
]);

const AUDIT_OPERATIONS = Object.freeze([
  "CREATE", "READ", "UPDATE", "DELETE", "AUTH", "LOGIN", "DENIED", "ERROR", "SIMULATION", "GRAPHQL"
]);

const AUDIT_OUTCOMES = Object.freeze(["SUCCESS", "DENIED", "ERROR", "PENDING"]);

const MANAGE_ROLES = Object.freeze([ROLES.SUPERADMIN, ROLES.ADMIN]);
const ELEVATED_ROLES = Object.freeze([ROLES.SUPERADMIN, ROLES.ADMIN, ROLES.SUPPORT]);

module.exports = {
  ROLES,
  AUTHENTICATED_ROLES,
  ALL_ROLES,
  ORDER_STATUSES,
  ORDER_TRANSITIONS,
  SHIPMENT_STATUSES,
  MONGO_SHIPMENT_STATUSES,
  AUDIT_OPERATIONS,
  AUDIT_OUTCOMES,
  MANAGE_ROLES,
  ELEVATED_ROLES
};
