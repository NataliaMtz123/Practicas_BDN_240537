"use strict";

const express = require("express");
const helmet = require("helmet");
const cors = require("cors");
const compression = require("compression");
const rateLimit = require("express-rate-limit");
const swaggerUi = require("swagger-ui-express");
const config = require("./config/env");
const { requestContext } = require("./middlewares/request-context");
const { requestAuditMiddleware } = require("./audit/service");
const { notFound, errorHandler } = require("./middlewares/error-handler");
const routes = require("./routes");
const healthRoutes = require("./routes/health.routes");
const openapi = require("./docs/openapi");

function createApp() {
  const app = express();
  app.disable("x-powered-by");
  app.set("trust proxy", config.trustProxy);

  app.use(helmet({
    contentSecurityPolicy: false,
    crossOriginEmbedderPolicy: false
  }));
  app.use(cors({ origin: config.corsOrigin === "*" ? true : config.corsOrigin.split(","), credentials: false }));
  app.use(compression());
  // El contexto debe existir antes de los analizadores de cuerpo: así un JSON
  // mal formado conserva X-Request-Id y el request_id correlacionable.
  app.use(requestContext);
  app.use(express.json({ limit: config.bodyLimit }));
  app.use(express.urlencoded({ extended: false, limit: config.bodyLimit }));

  const globalLimiter = rateLimit({
    windowMs: config.rateLimit.windowMs,
    max: config.rateLimit.max,
    standardHeaders: true,
    legacyHeaders: false,
    skip: (req) => req.path === "/health" || req.path === "/ready" || req.path.startsWith("/docs")
  });
  app.use(globalLimiter);

  app.use(requestAuditMiddleware);

  app.get("/openapi.json", (req, res) => res.json(openapi));
  app.get("/docs.json", (req, res) => res.json(openapi));
  app.use("/docs", swaggerUi.serve, swaggerUi.setup(openapi, {
    customSiteTitle: "E-Commerce U3 · API híbrida",
    customCss: `
      .swagger-ui .topbar { background: #12483d; }
      .swagger-ui .topbar-wrapper { min-height: 54px; }
      .swagger-ui .info { margin: 28px 0 24px; }
      .swagger-ui .info .title { color: #12483d; }
      .swagger-ui .scheme-container { background: #eef6f3; box-shadow: none; padding: 18px; }
      .swagger-ui .opblock-tag { border-bottom-color: #cbdcd8; }
      .swagger-ui .btn.authorize { color: #12483d; border-color: #177361; }
      .swagger-ui .btn.authorize svg { fill: #177361; }
      .swagger-ui .opblock .opblock-summary-description { color: #365953; }
    `,
    swaggerOptions: {
      persistAuthorization: false,
      displayRequestDuration: true,
      filter: true,
      deepLinking: true,
      docExpansion: "list",
      operationsSorter: "method",
      defaultModelsExpandDepth: 1
    }
  }));

  // Disponibilidad sin secretos, tanto en la raíz como bajo el prefijo versionado.
  app.use("/", healthRoutes);
  app.use("/health", healthRoutes);
  app.use(config.basePath, routes);
  app.use(notFound);
  app.use(errorHandler);

  return app;
}

module.exports = { createApp };
