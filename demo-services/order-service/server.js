const { NodeSDK } = require("@opentelemetry/sdk-node");
const { OTLPTraceExporter } = require("@opentelemetry/exporter-trace-otlp-http");
const { getNodeAutoInstrumentations } = require("@opentelemetry/auto-instrumentations-node");
const { trace, SpanStatusCode } = require("@opentelemetry/api");

const sdk = new NodeSDK({ serviceName: "order-service", traceExporter: new OTLPTraceExporter({ url: `${process.env.OTEL_EXPORTER_OTLP_ENDPOINT || "http://jaeger:4318"}/v1/traces` }), instrumentations: [getNodeAutoInstrumentations()] });
sdk.start();

const express = require("express");
const { context, propagation } = require("@opentelemetry/api");
const app = express();
app.use(express.json());

app.post("/orders", async (req, res) => {
  const tracer = trace.getTracer("order-service");
  await tracer.startActiveSpan("create-order", async (span) => {
    span.setAttribute("order.service", "order-service");
    await new Promise((resolve) => setTimeout(resolve, Number(process.env.ORDER_DELAY_MS || 200)));
    try {
      const paymentHeaders = { "content-type": "application/json" };
      propagation.inject(context.active(), paymentHeaders);
      const paymentResponse = await fetch(`${process.env.PAYMENT_SERVICE_URL || "http://payment-service:3101"}/payments`, {
        method: "POST",
        headers: paymentHeaders,
        body: JSON.stringify(req.body || {}),
        signal: AbortSignal.timeout(10000),
      });
      const payment = await paymentResponse.json();
      if (!paymentResponse.ok) throw new Error(`Payment service returned HTTP ${paymentResponse.status}`);
      span.setAttribute("http.status_code", 200);
      span.end();
      res.json({ success: true, orderId: `order-${Date.now()}`, payment });
    } catch (error) {
      span.setStatus({ code: SpanStatusCode.ERROR, message: error.message });
      span.end();
      res.status(502).json({ success: false, error: "Payment service failed" });
    }
  });
});

app.listen(Number(process.env.PORT || 3100), () => console.log("Order service listening"));
