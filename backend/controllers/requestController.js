const Collection = require("../models/Collection");
const Request = require("../models/Request");
const Log = require("../models/Log");
const Environment = require("../models/Environment");
const axios = require("axios");
const crypto = require("crypto");
const { validateTargetUrl } = require("../utils/ssrfProtection");
const { payloadSize } = require("../middlewares/metrics");
const { context, propagation, trace, SpanStatusCode } = require("@opentelemetry/api");
const { flushPendingSpans } = require("../config/tracing");
const { fetchTrace } = require("../services/traceService");

const blockedForwardHeaders = new Set([
  "content-length", "transfer-encoding", "host", "connection", "cookie", "authorization", "proxy-authorization", "x-api-key"
]);

/**
 * After a request completes and the trace has been flushed, attempt to confirm
 * the trace is stored in Jaeger and update the Log record accordingly.
 * This runs in the background — the HTTP response has already been sent.
 */
async function updateTraceStatusInBackground(requestId, traceId, ownerId) {
  try {
    const traceData = await fetchTrace(traceId);
    const newStatus = traceData ? "available" : "not_available";
    await Log.updateOne({ requestId, ownerId }, { $set: { traceStatus: newStatus } });
    console.log(`Trace status updated: requestId=${requestId} traceId=${traceId} status=${newStatus}`);
  } catch (error) {
    // Don't crash — this is a best-effort background update.
    const newStatus = error.status === 503 || error.status === 504 ? "not_available" : "not_available";
    await Log.updateOne({ requestId, ownerId }, { $set: { traceStatus: newStatus } }).catch(() => {});
    console.error(`Failed to confirm trace in Jaeger for requestId=${requestId}:`, error.message);
  }
}

const secretHeaderNames = /^(authorization|cookie|set-cookie|proxy-authorization|x-api-key)$/i;

function sanitizedHeaders(headers = {}) {
  return Object.fromEntries(Object.entries(headers).map(([key, value]) => [
    key,
    secretHeaderNames.test(key) ? "[REDACTED]" : value,
  ]));
}

function safeEndpoint(value) {
  try {
    const parsed = new URL(value);
    return `${parsed.origin}${parsed.pathname}`;
  } catch {
    return String(value).split("?")[0];
  }
}

function networkErrorType(error) {
  if (error.response) return null;
  const types = {
    ECONNABORTED: "timeout",
    ETIMEDOUT: "timeout",
    ECONNREFUSED: "connection_refused",
    ECONNRESET: "connection_reset",
    EPIPE: "connection_reset",
    ENOTFOUND: "dns_resolution",
    EAI_AGAIN: "dns_resolution",
    ENETUNREACH: "network_unreachable",
    EHOSTUNREACH: "network_unreachable",
    ERR_CANCELED: "aborted",
    CERT_HAS_EXPIRED: "tls",
    DEPTH_ZERO_SELF_SIGNED_CERT: "tls",
    UNABLE_TO_VERIFY_LEAF_SIGNATURE: "tls",
    ERR_TLS_CERT_ALTNAME_INVALID: "tls",
  };
  return types[error.code] || null;
}

async function saveExecutionRecord(record) {
  try {
    await Log.create(record);
  } catch (error) {
    console.error("Failed to persist API execution record:", error.message);
  }
}

exports.executeRequest = async (req, res) => {
  const { method = "GET", url, headers = {}, queryParams = {}, body } = req.body || {};
  const ownerId = req.user.id;
  const normalizedMethod = String(method).toUpperCase();

  if (!url) return res.status(400).json({ error: "Target URL is required" });
  if (!["GET", "POST", "PUT", "PATCH", "DELETE"].includes(normalizedMethod)) {
    return res.status(400).json({ error: "Unsupported HTTP method" });
  }

  const requestId = crypto.randomUUID();
  const startedAt = new Date();
  const timerStartedAt = Date.now();
  const endpoint = safeEndpoint(url);
  const span = trace.getTracer("api-observability").startSpan("api.execute", {
    root: true,
    attributes: {
      "http.request.method": normalizedMethod,
      "url.path": endpoint,
      "api.request.id": requestId,
    },
  });
  const spanContext = span.spanContext();
  const traceId = /^[0-9a-f]{32}$/i.test(spanContext.traceId)
    ? spanContext.traceId
    : crypto.randomBytes(16).toString("hex");
  const spanId = /^[0-9a-f]{16}$/i.test(spanContext.spanId)
    ? spanContext.spanId
    : undefined;
  const activeContext = trace.setSpan(context.active(), span);
  let requestSize = 0;

  return context.with(activeContext, async () => {
    try {
      const allowLocalDemo = process.env.ALLOW_LOCAL_DEMO_TARGETS === "true";
      let currentUrl = await validateTargetUrl(url, allowLocalDemo);

      const outboundHeaders = {};
      for (const [key, value] of Object.entries(headers)) {
        if (key && !blockedForwardHeaders.has(key.toLowerCase())) {
          outboundHeaders[key] = value;
        }
      }

      const requestPayload = body && typeof body === "object" ? JSON.stringify(body) : (body || "");
      requestSize = Buffer.byteLength(requestPayload, "utf8");
      let response;

      for (let redirects = 0; redirects <= 5; redirects += 1) {
        propagation.inject(context.active(), outboundHeaders);
        response = await axios({
          method: normalizedMethod,
          url: currentUrl.toString(),
          proxy: false,
          params: queryParams,
          headers: outboundHeaders,
          data: ["GET", "DELETE"].includes(normalizedMethod) ? undefined : body,
          timeout: Number(process.env.REQUEST_TIMEOUT_MS || 30000),
          maxContentLength: Number(process.env.MAX_RESPONSE_SIZE_BYTES || 10485760),
          maxRedirects: 0,
          validateStatus: () => true,
          responseType: "text",
          transformResponse: [(value) => value],
        });

        if (![301, 302, 303, 307, 308].includes(response.status) || !response.headers.location) break;
        currentUrl = await validateTargetUrl(new URL(response.headers.location, currentUrl).toString(), allowLocalDemo);
      }

      let parsedData = response.data;
      try { parsedData = JSON.parse(response.data); } catch {}

      const responseSize = Buffer.byteLength(typeof response.data === "string" ? response.data : JSON.stringify(response.data), "utf8");
      const responseTime = Date.now() - timerStartedAt;
      const completedAt = new Date();
      const success = response.status >= 200 && response.status < 400;
      span.setAttribute("http.response.status_code", response.status);
      if (response.status >= 400) {
        span.setStatus({ code: SpanStatusCode.ERROR, message: `HTTP ${response.status}` });
      }

      payloadSize.observe({ direction: "request" }, requestSize);
      payloadSize.observe({ direction: "response" }, responseSize);

      await saveExecutionRecord({
        ownerId,
        requestId,
        url: endpoint,
        method: normalizedMethod,
        statusCode: response.status,
        status: response.status,
        responseTime,
        requestSize,
        responseSize,
        success,
        traceId,
        spanId,
        startedAt,
        completedAt,
        traceStatus: "pending",
        sanitizedRequestMetadata: { headers: sanitizedHeaders(headers) },
        response: parsedData,
        responseHeaders: sanitizedHeaders(response.headers),
      });

      return res.status(200).json({
        success,
        status: response.status,
        statusText: response.statusText,
        data: parsedData,
        headers: sanitizedHeaders(response.headers),
        responseTime,
        requestSize,
        responseSize,
        method: normalizedMethod,
        url: endpoint,
        requestId,
        traceId,
        spanId,
        traceStatus: "pending",
      });
    } catch (error) {
      const responseTime = Date.now() - timerStartedAt;
      const statusCode = error.response?.status;
      const networkType = networkErrorType(error);
      const isTimeout = networkType === "timeout";
      span.recordException(error);
      span.setAttribute("error.type", networkType || error.code || "request_error");
      span.setStatus({ code: SpanStatusCode.ERROR, message: error.message });

      await saveExecutionRecord({
        ownerId,
        requestId,
        url: endpoint,
        method: normalizedMethod,
        statusCode,
        responseTime,
        requestSize,
        responseSize: 0,
        success: false,
        traceId,
        spanId,
        startedAt,
        completedAt: new Date(),
        networkError: Boolean(networkType),
        errorType: networkType || (statusCode ? "http_error" : "request_error"),
        traceStatus: "pending",
        sanitizedRequestMetadata: { headers: sanitizedHeaders(headers) },
        error: { message: error.message, code: error.code || null },
      });

      return res.status(isTimeout ? 504 : 400).json({
        success: false,
        error: isTimeout ? "Target request timed out" : error.message,
        errorType: networkType || (statusCode ? "http_error" : "request_error"),
        networkError: Boolean(networkType),
        status: statusCode,
        responseTime,
        requestId,
        traceId,
        spanId,
        traceStatus: "pending",
      });
    } finally {
      // End the span first, then force-flush so OTLP exporter sends it to Jaeger
      // before the response arrives at the client and the client queries for the trace.
      span.end();
      await flushPendingSpans();
      // Fire-and-forget: confirm trace in Jaeger and update the DB record.
      // This runs after the HTTP response has been sent to the client.
      setImmediate(() => updateTraceStatusInBackground(requestId, traceId, ownerId));
    }
  });
};

// ✅ IMPORT BOTH (important)
const { executeWithRetry } = require("../services/apiExecutor");

// ✅ Create Request
exports.createRequest = async (req, res) => {
  const ownerId = req.user.id;
  const { name, method, url, headers, queryParams, body } = req.body || {};
  const collectionId = req.params.collectionId ?? req.body?.collectionId;
  if (collectionId != null && (typeof collectionId !== "string" || !await Collection.exists({ _id: collectionId, ownerId }))) {
    return res.status(404).json({ error: "Collection not found" });
  }
  const request = await Request.create({ ownerId, collectionId, name, method, url, headers, queryParams, body });
  res.json(request);
};

// ✅ Run Single Request (WITH RETRY)
exports.runRequest = async (req, res) => {
  let span;
  try {
    const request = await Request.findOne({ _id: req.params.id, ownerId: req.user.id });
    if (!request) {
      return res.status(404).json({ error: "Request not found" });
    }

    const env = await Environment.findOne({ name: "dev", ownerId: req.user.id });
    const envVars = env ? Object.fromEntries(env.variables) : {};
    const io = req.app.get("io");
    const requestId = crypto.randomUUID();
    const startedAt = new Date();
    const endpoint = safeEndpoint(request.url);
    span = trace.getTracer("api-observability").startSpan("api.execute.saved-request", {
      root: true,
      attributes: {
        "http.request.method": request.method,
        "url.path": endpoint,
        "api.request.id": requestId,
      },
    });
    const spanContext = span.spanContext();
    const traceId = /^[0-9a-f]{32}$/i.test(spanContext.traceId)
      ? spanContext.traceId
      : crypto.randomBytes(16).toString("hex");
    const spanId = /^[0-9a-f]{16}$/i.test(spanContext.spanId) ? spanContext.spanId : undefined;
    const activeContext = trace.setSpan(context.active(), span);

    io?.to("user:" + req.user.id).emit("api-started", {
      requestId,
      message: "API execution started"
    });

    const steps = [];
    const timerStartedAt = Date.now();
    steps.push({ step: "API Received", time: 0 });
    const result = await context.with(activeContext, () => executeWithRetry(request, envVars));
    const apiTime = result.time || 0;
    const totalTime = Date.now() - timerStartedAt;
    const completedAt = new Date();
    const networkType = result.errorCode ? networkErrorType({ code: result.errorCode }) : null;

    steps.push({ step: "External API Call", time: apiTime });
    steps.push({ step: "Processing Overhead", time: Math.max(0, totalTime - apiTime) });
    steps.push({ step: "Total Time", time: totalTime });
    span.setAttribute("http.response.status_code", result.status || 0);
    if (!result.success) {
      span.setStatus({ code: SpanStatusCode.ERROR, message: result.error || "Request failed" });
      if (result.error) span.recordException(new Error(result.error));
    }

    const tracedResult = { ...result, requestId, traceId, spanId, traceStatus: "pending" };
    io?.to("user:" + req.user.id).emit("api-finished", {
      requestId,
      result: tracedResult,
      steps,
    });

    await Log.create({
      ownerId: req.user.id,
      requestId,
      url: endpoint,
      method: request.method,
      status: result.status,
      statusCode: result.status,
      responseTime: totalTime,
      success: Boolean(result.success),
      traceId,
      spanId,
      startedAt,
      completedAt,
      networkError: Boolean(networkType),
      errorType: networkType || (result.status ? "http_error" : "request_error"),
      traceStatus: "pending",
      sanitizedRequestMetadata: { headers: sanitizedHeaders(request.headers) },
      response: result.data || result.error,
      steps
    });

    return res.json(tracedResult);
  } catch (err) {
    if (span) {
      span.recordException(err);
      span.setStatus({ code: SpanStatusCode.ERROR, message: err.message });
    }
    return res.status(500).json({ error: err.message });
  } finally {
    span?.end();
  }
};
// ✅ Save request into collection
exports.saveToCollection = exports.createRequest;
