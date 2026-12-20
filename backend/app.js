const express = require("express");
const cors = require("cors");
require("dotenv").config();

const app = express();
const { corsOptions } = require("./config/cors");

app.use(cors(corsOptions));
app.use(express.json({ limit: process.env.REQUEST_BODY_LIMIT || "1mb" }));
app.use(require("./middlewares/metrics").metricsMiddleware);

app.use("/api/requests", require("./routes/requestRoutes"));
app.use("/api/collections", require("./routes/collectionRoutes"));
app.use("/api/logs", require("./routes/logRoutes"));
app.use("/api/request-history", require("./routes/logRoutes"));
app.use("/api/analytics", require("./routes/analyticsRoutes"));
app.use("/api/traces", require("./routes/traceRoutes"));

app.get("/api/health", (req, res) => {
  res.json({
    status: "ok",
    service: "api-observability-backend",
    timestamp: new Date().toISOString(),
  });
});

app.get("/metrics", async (req, res) => {
  const { client } = require("./middlewares/metrics");
  res.set("Content-Type", client.register.contentType);
  res.end(await client.register.metrics());
});

app.use((err, req, res, next) => {
  console.error(err);
  res.status(err.status || 500).json({ error: err.message || "Internal server error" });
});

module.exports = app;