const client = require("prom-client");

client.collectDefaultMetrics();

const requestCounter = new client.Counter({
  name: "api_requests_total",
  help: "Total backend API requests",
  labelNames: ["method", "status_class"],
});

const requestDuration = new client.Histogram({
  name: "api_request_duration_milliseconds",
  help: "Backend request duration",
  labelNames: ["route"],
  buckets: [50, 100, 250, 500, 1000, 2500, 5000, 10000],
});

const requestErrors = new client.Counter({
  name: "api_request_errors_total",
  help: "Backend requests ending with a 4xx or 5xx status",
  labelNames: ["status_class"],
});

const payloadSize = new client.Histogram({
  name: "api_payload_size_bytes",
  help: "Backend request and response payload sizes",
  labelNames: ["direction"],
  buckets: [128, 512, 1024, 4096, 16384, 65536, 1048576, 10485760],
});

const methodCounter = new client.Counter({
  name: "api_request_count_by_method_total",
  help: "Backend request count by bounded HTTP method",
  labelNames: ["method"],
});

const statusCounter = new client.Counter({
  name: "api_status_codes_total",
  help: "Backend request count by bounded status class",
  labelNames: ["status_class"],
});

const metricsMiddleware = (req, res, next) => {
  const start = process.hrtime.bigint();

  res.on("finish", () => {
    const durationMs = Number(process.hrtime.bigint() - start) / 1e6;
    const method = ["GET", "POST", "PUT", "PATCH", "DELETE"].includes(req.method) ? req.method : "OTHER";
    const statusClass = `${Math.floor(res.statusCode / 100)}xx`;

    requestCounter.inc({ method, status_class: statusClass });
    methodCounter.inc({ method });
    statusCounter.inc({ status_class: statusClass });
    requestDuration.observe({ route: req.path.includes("execute") ? "/api/requests/execute" : req.path }, durationMs);

    if (res.statusCode >= 400) requestErrors.inc({ status_class: statusClass });

    const requestBytes = Number(req.get("content-length") || 0);
    if (requestBytes) payloadSize.observe({ direction: "request" }, requestBytes);
  });

  next();
};

module.exports = { metricsMiddleware, client, payloadSize, requestDuration, requestErrors };