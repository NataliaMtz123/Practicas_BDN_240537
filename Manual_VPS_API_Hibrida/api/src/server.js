"use strict";

const config = require("./config/env");
const { createApp } = require("./app");
const { testConnection, close } = require("./db/postgres");
const { connectMongo, closeMongo } = require("./db/mongo");

async function start() {
  const app = createApp();

  const pg = await testConnection();
  console.log(`[postgres] conectado a ${pg.database}`);

  try {
    await connectMongo();
    console.log(`[mongo] conectado a ${config.mongoDb}`);
  } catch (error) {
    // MongoDB es una dependencia degradable: la API informa el fallo en /health
    // y las operaciones híbridas quedan en estado PENDING para reconciliación.
    console.error(`[mongo] no disponible: ${error.message}`);
  }

  const server = app.listen(config.port, () => {
    console.log(`[api] escuchando en ${config.publicUrl}${config.basePath}`);
    console.log(`[api] Swagger UI en ${config.publicUrl}/docs`);
  });

  const shutdown = async (signal) => {
    console.log(`[api] ${signal}: cerrando ordenadamente`);
    server.close(async () => {
      await Promise.allSettled([close(), closeMongo()]);
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10000).unref();
  };

  process.on("SIGINT", () => shutdown("SIGINT"));
  process.on("SIGTERM", () => shutdown("SIGTERM"));
  process.on("unhandledRejection", (reason) => {
    console.error("[api] unhandledRejection:", reason);
  });
  process.on("uncaughtException", (error) => {
    console.error("[api] uncaughtException:", error);
    shutdown("uncaughtException");
  });

  return server;
}

start().catch((error) => {
  console.error("[api] no se pudo iniciar:", error.message);
  process.exit(1);
});
