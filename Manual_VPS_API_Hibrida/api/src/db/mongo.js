"use strict";

const mongoose = require("mongoose");
const config = require("../config/env");

mongoose.set("strictQuery", true);
mongoose.set("bufferCommands", false);

const u3Documents = Object.freeze({ source: { $in: ["api", "graphql", "simulation", "isolated_test"] } });

let lastError = null;

async function connectMongo() {
  if (mongoose.connection.readyState === 1) return mongoose.connection;
  try {
    await mongoose.connect(config.mongoUri, {
      dbName: config.mongoDb,
      serverSelectionTimeoutMS: 5000,
      connectTimeoutMS: 5000,
      maxPoolSize: 10,
      autoCreate: !config.isProduction,
      autoIndex: !config.isProduction
    });
    lastError = null;
    return mongoose.connection;
  } catch (error) {
    lastError = error;
    throw error;
  }
}

function isMongoReady() {
  return mongoose.connection.readyState === 1;
}

function getDb() {
  if (!isMongoReady() || !mongoose.connection.db) {
    const error = new Error("MongoDB no está disponible");
    error.code = "MONGO_UNAVAILABLE";
    error.status = 503;
    throw error;
  }
  return mongoose.connection.db;
}

async function testMongo() {
  const db = getDb();
  await db.command({ ping: 1 });
  return { database: db.databaseName };
}

async function closeMongo() {
  if (mongoose.connection.readyState !== 0) await mongoose.disconnect();
}

module.exports = {
  mongoose,
  connectMongo,
  isMongoReady,
  getDb,
  u3Documents,
  testMongo,
  closeMongo,
  getLastError: () => lastError
};
