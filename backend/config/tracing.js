const { NodeSDK } = require("@opentelemetry/sdk-node");
const { OTLPTraceExporter } = require("@opentelemetry/exporter-trace-otlp-http");
const { getNodeAutoInstrumentations } = require("@opentelemetry/auto-instrumentations-node");

const sdk = new NodeSDK({
  serviceName: process.env.OTEL_SERVICE_NAME || "api-observability-backend",
  traceExporter: new OTLPTraceExporter({
    url: `${process.env.OTEL_EXPORTER_OTLP_ENDPOINT || "http://localhost:4318"}/v1/traces`,
  }),
  instrumentations: [getNodeAutoInstrumentations()],
});

sdk.start();

async function flushPendingSpans() {
  try {
    const tracerProvider = sdk._tracerProvider;
    if (tracerProvider && typeof tracerProvider.forceFlush === "function") {
      await tracerProvider.forceFlush();
    }
  } catch (error) {
    console.error("OpenTelemetry flush failed:", error.message);
  }
}

async function shutdownTracing() {
  try {
    await sdk.shutdown();
  } catch (error) {
    console.error("OpenTelemetry shutdown failed:", error.message);
  }
}

console.log("OpenTelemetry tracing initialized");

module.exports = { flushPendingSpans, shutdownTracing };