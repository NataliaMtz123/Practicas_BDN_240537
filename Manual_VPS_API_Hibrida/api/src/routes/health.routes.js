"use strict";

const express = require("express");
const config = require("../config/env");
const { asyncHandler } = require("../utils/errors");
const { testConnection } = require("../db/postgres");
const { testMongo, isMongoReady } = require("../db/mongo");

const router = express.Router();
const startedAt = Date.now();

router.get("/", (req, res) => {
  res.json({
    status: "ok",
    service: "ecommerce-u3-api",
    version: "1.0.0",
    environment: config.nodeEnv,
    uptime_seconds: Math.floor((Date.now() - startedAt) / 1000),
    timestamp: new Date().toISOString()
  });
});

router.get("/ready", asyncHandler(async (req, res) => {
  const checks = { postgresql: { status: "down" }, mongodb: { status: "down" } };
  let ready = true;
  try {
    const info = await testConnection();
    checks.postgresql = { status: "up", database: info.database };
  } catch (error) {
    ready = false;
    checks.postgresql = { status: "down", error: "PostgreSQL no disponible" };
  }
  if (isMongoReady()) {
    try {
      const info = await testMongo();
      checks.mongodb = { status: "up", database: info.database };
    } catch (error) {
      checks.mongodb = { status: "degraded", error: "MongoDB no disponible" };
    }
  } else {
    checks.mongodb = { status: "degraded", error: "MongoDB no conectado; las rutas SQL siguen disponibles" };
  }
  res.status(ready && checks.mongodb.status === "up" ? 200 : 503).json({
    status: ready ? (checks.mongodb.status === "up" ? "ready" : "degraded") : "not_ready",
    checks,
    timestamp: new Date().toISOString()
  });
}));

module.exports = router;
