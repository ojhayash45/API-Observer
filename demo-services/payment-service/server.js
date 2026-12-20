const { NodeSDK } = require("@opentelemetry/sdk-node");
const { OTLPTraceExporter } = require("@opentelemetry/exporter-trace-otlp-http");
const { getNodeAutoInstrumentations } = require("@opentelemetry/auto-instrumentations-node");
const { trace, SpanStatusCode } = require("@opentelemetry/api");

const sdk = new NodeSDK({ serviceName: "payment-service", traceExporter: new OTLPTraceExporter({ url: `${process.env.OTEL_EXPORTER_OTLP_ENDPOINT || "http://jaeger:4318"}/v1/traces` }), instrumentations: [getNodeAutoInstrumentations()] });
sdk.start();

const express = require("express");
const { context, propagation } = require("@opentelemetry/api");
const app = express();
app.use(express.json());

app.post("/payments", async (req, res) => {
  const tracer = trace.getTracer("payment-service");
  await tracer.startActiveSpan("process-payment", async (span) => {
    await new Promise((resolve) => setTimeout(resolve, Number(process.env.PAYMENT_DELAY_MS || 1500)));
    if (process.env.PAYMENT_FAIL === "true") {
      span.setStatus({ code: SpanStatusCode.ERROR, message: "Payment failed" });
      span.end();
      return res.status(402).json({ success: false, error: "Payment failed" });
    }
    try {
      const inventoryHeaders = { "content-type": "application/json" };
      propagation.inject(context.active(), inventoryHeaders);
      const inventoryResponse = await fetch(`${process.env.INVENTORY_SERVICE_URL || "http://inventory-service:3102"}/inventory/reserve`, {
        method: "POST",
        headers: inventoryHeaders,
        body: JSON.stringify(req.body || {}),
        signal: AbortSignal.timeout(10000),
      });
      const inventory = await inventoryResponse.json();
      if (!inventoryResponse.ok) throw new Error(`Inventory service returned HTTP ${inventoryResponse.status}`);
      span.setAttribute("http.status_code", 200);
      span.end();
      res.json({ success: true, paymentId: `pay-${Date.now()}`, inventory });
    } catch (error) {
      span.setStatus({ code: SpanStatusCode.ERROR, message: error.message });
      span.end();
      res.status(502).json({ success: false, error: "Inventory service failed" });
    }
  });
});

app.listen(Number(process.env.PORT || 3101), () => console.log("Payment service listening"));
