"use strict";

const mongoose = require("mongoose");

const baseBusiness = {
  demo: { type: Boolean, default: false },
  source: { type: String, enum: ["etl", "api", "graphql", "simulation", "isolated_test"] },
  creation_date: { type: Date, default: Date.now },
  last_update: { type: Date, default: Date.now },
  etl_hash: { type: String }
};

const addressSchema = new mongoose.Schema({
  _id: { type: String, required: true },
  user_id: { type: Number, required: true, min: 1, index: true },
  address_id: { type: String, required: true, unique: true },
  street: { type: String, required: true },
  exterior_number: { type: String, required: true },
  interior_number: { type: String, default: null },
  neighborhood: { type: String, required: true },
  city: { type: String, required: true },
  state: { type: String, required: true },
  postal_code: { type: String, required: true, match: /^[0-9]{5}$/ },
  country: { type: String, enum: ["MX"], default: "MX" },
  status: { type: Boolean, default: true, index: true },
  ...baseBusiness
}, { collection: "col_users_adress", versionKey: false, strict: true });

const reviewSchema = new mongoose.Schema({
  _id: { type: String, required: true },
  review_id: { type: String, required: true, unique: true },
  user_id: { type: Number, required: true, index: true },
  product_id: { type: Number, required: true, index: true },
  product_sku: { type: String, required: true },
  seller_user_id: { type: Number, index: true },
  rating: { type: Number, required: true, min: 1, max: 5 },
  comment: { type: String, maxlength: 1000, default: "" },
  verified_purchase: { type: Boolean, default: false },
  status: { type: Boolean, default: true, index: true },
  ...baseBusiness
}, { collection: "col_products_reviews", versionKey: false, strict: true });

const trackingEventSchema = new mongoose.Schema({
  sequence_no: { type: Number, required: true, min: 1 },
  occurred_at: { type: Date, required: true },
  status: {
    type: String,
    required: true,
    enum: ["pending", "preparing", "in_transit", "delivered", "canceled", "returned"]
  },
  description: { type: String, maxlength: 300 }
}, { _id: false });

const trackingSchema = new mongoose.Schema({
  _id: { type: String, required: true },
  shipment_id: { type: String, required: true, unique: true },
  order_id: { type: Number, required: true, index: true },
  seller_order_id: { type: Number, index: true },
  seller_user_id: { type: Number, index: true },
  tracking_number: { type: String, required: true },
  carrier: { type: String, required: true },
  package_no: { type: Number, min: 1 },
  simulation_only: { type: Boolean, default: false },
  order_status: {
    type: String,
    enum: ["Pending", "Accepted", "Preparing", "Sent", "Delivered", "Canceled", "Returned"],
    default: "Pending"
  },
  status: {
    type: String,
    enum: ["pending", "preparing", "in_transit", "delivered", "canceled", "returned"],
    default: "pending"
  },
  estimated_delivery: { type: Date, default: null },
  events: { type: [trackingEventSchema], default: [] },
  ...baseBusiness
}, { collection: "col_shipment_tracking", versionKey: false, strict: true });

const logSchema = new mongoose.Schema({
  _id: { type: String, required: true },
  timestamp: { type: Date, default: Date.now, index: true },
  source: { type: String, default: "api" },
  operation: { type: String, required: true },
  authenticated_user: { type: String, required: true },
  role: { type: String, required: true },
  source_ip: { type: String, default: null },
  collection: { type: String, required: true },
  document_id: { type: String, default: null },
  description: { type: String, required: true },
  operation_status: { type: String, default: "success" },
  previous_data: { type: Object, default: null },
  new_data: { type: Object, default: null },
  request_id: { type: String, index: true },
  job_id: { type: String },
  actor_id: { type: Number },
  actor_role: { type: String },
  engine: { type: String },
  resource: { type: String },
  record_id: { type: String },
  method: { type: String },
  endpoint: { type: String },
  outcome: { type: String },
  http_status: { type: Number },
  duration_ms: { type: Number }
}, { collection: "col_logs", versionKey: false, strict: false, suppressReservedKeysWarning: true });

function model(name, schema) {
  return mongoose.models[name] || mongoose.model(name, schema);
}

module.exports = {
  Address: model("U3Address", addressSchema),
  Review: model("U3Review", reviewSchema),
  Tracking: model("U3Tracking", trackingSchema),
  Log: model("U3Log", logSchema),
  schemas: { addressSchema, reviewSchema, trackingSchema, logSchema }
};
