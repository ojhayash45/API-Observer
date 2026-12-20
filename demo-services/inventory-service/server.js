const { NodeSDK } = require("@opentelemetry/sdk-node");
const { OTLPTraceExporter } = require("@opentelemetry/exporter-trace-otlp-http");
const { getNodeAutoInstrumentations } = require("@opentelemetry/auto-instrumentations-node");
const { trace, SpanStatusCode } = require("@opentelemetry/api");

const sdk = new NodeSDK({ serviceName: "inventory-service", traceExporter: new OTLPTraceExporter({ url: `${process.env.OTEL_EXPORTER_OTLP_ENDPOINT || "http://jaeger:4318"}/v1/traces` }), instrumentations: [getNodeAutoInstrumentations()] });
sdk.start();

const express = require("express");
const app = express();
app.use(express.json());

app.post("/inventory/reserve", async (req, res) => {
  const tracer = trace.getTracer("inventory-service");
  await tracer.startActiveSpan("reserve-inventory", async (span) => {
    await new Promise((resolve) => setTimeout(resolve, Number(process.env.INVENTORY_DELAY_MS || 300)));
    if (process.env.INVENTORY_FAIL === "true") {
      span.setStatus({ code: SpanStatusCode.ERROR, message: "Inventory reservation failed" });
      span.end();
      return res.status(409).json({ success: false, error: "Inventory reservation failed" });
    }
    span.setAttribute("inventory.reserved", true);
    span.end();
    res.json({ success: true, reservationId: `inv-${Date.now()}` });
  });
});

app.listen(Number(process.env.PORT || 3102), () => console.log("Inventory service listening"));
