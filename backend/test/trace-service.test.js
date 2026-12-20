const test = require("node:test");
const assert = require("node:assert/strict");
const { normalizeTrace } = require("../services/traceService");

test("normalizes Jaeger spans into a parent-linked timeline", () => {
  const trace = normalizeTrace({
    data: [{
      traceID: "a".repeat(32),
      processes: {
        p1: { serviceName: "api-backend" },
        p2: { serviceName: "payment-service" },
      },
      spans: [
        {
          traceID: "a".repeat(32),
          spanID: "1".repeat(16),
          operationName: "POST /orders",
          processID: "p1",
          startTime: 1000000,
          duration: 100000,
          tags: [{ key: "http.method", value: "POST" }, { key: "http.status_code", value: 201 }],
          references: [],
        },
        {
          traceID: "a".repeat(32),
          spanID: "2".repeat(16),
          operationName: "payment.authorize",
          processID: "p2",
          startTime: 1025000,
          duration: 25000,
          tags: [{ key: "error", value: true }],
          references: [{ refType: "CHILD_OF", spanID: "1".repeat(16) }],
        },
      ],
    }],
  });

  assert.equal(trace.traceId, "a".repeat(32));
  assert.equal(trace.durationMs, 100);
  assert.equal(trace.spans[0].serviceName, "api-backend");
  assert.equal(trace.spans[1].parentSpanId, "1".repeat(16));
  assert.equal(trace.spans[1].startOffsetMs, 25);
  assert.equal(trace.spans[1].depth, 1);
  assert.equal(trace.spans[1].error, true);
});

test("returns null for a trace with no spans", () => {
  assert.equal(normalizeTrace({ data: [] }), null);
});
