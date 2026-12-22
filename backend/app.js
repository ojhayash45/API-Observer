const express = require("express");
const cors = require("cors");
const cookieParser = require("cookie-parser");
require("dotenv").config();

const app = express();
const { corsOptions } = require("./config/cors");

if (process.env.OWNER_IP) {
  const rateLimit = require("express-rate-limit");
  app.set("trust proxy", 1);
  app.use((req, res, next) => {
    if (req.get("origin") && req.get("origin") !== process.env.CORS_ORIGIN) {
      return res.sendStatus(403);
    }
    next();
  });
  app.use("/api/requests", rateLimit({ windowMs: 60000, limit: 30 }));
}
app.use(cors(corsOptions));
app.use(express.json({ limit: process.env.REQUEST_BODY_LIMIT || "1mb" }));
app.use(cookieParser());
app.use(require("./middlewares/metrics").metricsMiddleware);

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

app.use("/api", (req, res, next) => {
  res.set("Cache-Control", "private, no-store");
  next();
});
app.use("/api/auth", require("./routes/authRoutes"));
app.use("/api", require("./middlewares/requireAuth"));
app.use("/api/requests", require("./routes/requestRoutes"));
app.use("/api/collections", require("./routes/collectionRoutes"));
app.use("/api/logs", require("./routes/logRoutes"));
app.use("/api/request-history", require("./routes/logRoutes"));
app.use("/api/analytics", require("./routes/analyticsRoutes"));
app.use("/api/traces", require("./routes/traceRoutes"));

app.use((err, req, res, next) => {
  console.error(err);
  res.status(err.status || 500).json({ error: err.message || "Internal server error" });
});

module.exports = app;