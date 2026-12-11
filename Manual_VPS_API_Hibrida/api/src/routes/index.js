"use strict";

const express = require("express");

const router = express.Router();

router.use("/health", require("./health.routes"));
router.use("/auth", require("./auth.routes"));
router.use("/users", require("./users.routes"));
router.use("/products", require("./products.routes"));
router.use("/categories", require("./categories.routes"));
router.use("/orders", require("./orders.routes"));
router.use("/carts", require("./carts.routes"));
router.use("/shipments", require("./shipments.routes"));
router.use("/payments", require("./payments.routes"));
const paymentCatalogRoutes = require("./payment-catalogs.routes");
router.use("/payment-method-types", paymentCatalogRoutes.paymentMethodTypes);
router.use("/payment-methods", paymentCatalogRoutes.paymentMethods);
router.use("/refunds", require("./refunds.routes"));
router.use("/returns", require("./returns.routes"));
router.use("/cancellations", require("./cancellations.routes"));
router.use("/resources", require("./resources.routes"));
router.use("/hybrid", require("./hybrid.routes"));
router.use("/logs", require("./logs.routes"));
router.use("/simulation", require("./simulation.routes"));
router.use("/wishlist", require("./wishlist.routes"));

module.exports = router;
