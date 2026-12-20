const axios = require("axios");

function tagMap(tags = []) {
  return Object.fromEntries(tags.map(({ key, value }) => [key, value]));
}

function normalizeTrace(traceData) {
  const trace = traceData?.data?.[0];
  if (!trace || !Array.isArray(trace.spans) || trace.spans.length === 0) return null;

  const spans = trace.spans.map((span) => {
    const tags = tagMap(span.tags);
    const process = trace.processes?.[span.processID] || {};
    const parent = (span.references || []).find((reference) => reference.refType === "CHILD_OF");
    const start = Number(span.startTime);
    const duration = Number(span.duration);
    const end = start + duration;
    const endpointValue = tags["http.url"] || tags["url.full"] || tags["http.target"] || tags["url.path"];
    let endpoint = endpointValue;
    if (endpointValue) {
      try {
        const parsed = new URL(endpointValue);
        endpoint = `${parsed.origin}${parsed.pathname}`;
      } catch {
        endpoint = String(endpointValue).split("?")[0];
      }
    }

    return {
      spanId: span.spanID,
      parentSpanId: parent?.spanID || null,
      serviceName: process.serviceName || "unknown service",
      operationName: span.operationName,
      startMicroseconds: start,
      startTime: new Date(start / 1000).toISOString(),
      endTime: new Date(end / 1000).toISOString(),
      startOffsetMs: 0,
      durationMs: duration / 1000,
      httpMethod: tags["http.method"] || tags["http.request.method"] || null,
      endpoint: endpoint || null,
      statusCode: tags["http.status_code"] || tags["http.response.status_code"] || null,
      error: String(tags.error).toLowerCase() === "true" || tags["otel.status_code"] === "ERROR" || Number(tags["http.status_code"] || tags["http.response.status_code"]) >= 500,
      tags,
      logs: (span.logs || []).map((log) => ({
        timestamp: new Date(Number(log.timestamp) / 1000).toISOString(),
        fields: tagMap(log.fields),
      })),
    };
  });

  const earliest = Math.min(...trace.spans.map((span) => Number(span.startTime)));
  const latest = Math.max(...trace.spans.map((span) => Number(span.startTime) + Number(span.duration)));
  const spanById = new Map(spans.map((span) => [span.spanId, span]));
  spans.forEach((span) => {
    span.startOffsetMs = (span.startMicroseconds - earliest) / 1000;
    delete span.startMicroseconds;
    let parentId = span.parentSpanId;
    while (parentId && spanById.has(parentId)) {
      span.depth = (span.depth || 0) + 1;
      parentId = spanById.get(parentId).parentSpanId;
    }
    if (span.depth === undefined) span.depth = 0;
  });
  spans.sort((left, right) => left.startOffsetMs - right.startOffsetMs);

  return {
    traceId: trace.traceID,
    startTime: new Date(earliest / 1000).toISOString(),
    endTime: new Date(latest / 1000).toISOString(),
    durationMs: (latest - earliest) / 1000,
    spans,
  };
}

// Delay helper
function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Fetch a trace from Jaeger with retry logic to account for OTLP ingestion lag.
 *
 * Strategy:
 *  - Wait an initial 1 500 ms before the first attempt so the OTel SDK has time
 *    to flush and Jaeger has time to index the spans.
 *  - Then retry up to 8 times with 800 ms between each attempt (total wait ≈ 8 s).
 *  - Return null only after a confirmed 404 on every attempt.
 *  - Throw typed errors for timeouts (504) and Jaeger unavailability (503).
 */
async function fetchTrace(traceId) {
  const baseUrl = (process.env.JAEGER_QUERY_URL || "http://localhost:16686").replace(/\/+$/, "");
  const MAX_ATTEMPTS = 8;
  const RETRY_DELAY_MS = 800;
  const INITIAL_DELAY_MS = 1500;

  // Give the OTel exporter time to flush before the first query.
  await sleep(INITIAL_DELAY_MS);

  let lastError;

  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt += 1) {
    try {
      const { data } = await axios.get(`${baseUrl}/api/traces/${traceId}`, { timeout: 8000 });
      const normalized = normalizeTrace(data);
      if (normalized) return normalized;
      // normalizeTrace returned null — treat as a missing trace and retry.
    } catch (error) {
      lastError = error;

      if (error.code === "ECONNABORTED" || error.code === "ETIMEDOUT") {
        const timeoutError = new Error("Tracing backend request timed out");
        timeoutError.status = 504;
        timeoutError.cause = error;
        throw timeoutError;
      }

      if (!error.response) {
        // Network-level failure (Jaeger container not reachable)
        const unavailableError = new Error(`Tracing backend unavailable: ${error.message}`);
        unavailableError.status = 503;
        unavailableError.cause = error;
        console.error("Jaeger query failed", { baseUrl, traceId, code: error.code, message: error.message });
        throw unavailableError;
      }

      if (error.response.status !== 404) {
        const unavailableError = new Error(`Tracing backend returned HTTP ${error.response.status}`);
        unavailableError.status = error.response.status >= 500 ? 503 : error.response.status;
        unavailableError.cause = error;
        console.error("Jaeger query failed", { baseUrl, traceId, status: error.response.status });
        throw unavailableError;
      }

      // 404 — Jaeger hasn't ingested the spans yet. Retry after a delay.
    }

    if (attempt < MAX_ATTEMPTS - 1) {
      console.log(`Jaeger trace not yet available (attempt ${attempt + 1}/${MAX_ATTEMPTS}), retrying in ${RETRY_DELAY_MS} ms…`, { traceId });
      await sleep(RETRY_DELAY_MS);
    }
  }

  // After all retries, the trace is genuinely not in Jaeger.
  return null;
}

module.exports = { fetchTrace, normalizeTrace };
