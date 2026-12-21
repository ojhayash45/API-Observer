# API Observability with Distributed Tracing

A MERN-style API testing and observability platform for executing HTTP requests, recording execution analytics in MongoDB, and viewing OpenTelemetry traces inside the application.

## Architecture

- React frontend: request builder, filtered analytics dashboard, request history, and in-app trace explorer
- Express backend: request execution, SSRF protection, MongoDB analytics, Jaeger trace proxy, Prometheus metrics
- MongoDB-backed accounts with hashed passwords and protected workspace/API access
- OpenTelemetry: per-execution root spans, W3C trace context propagation, OTLP export to internal Jaeger
- MongoDB: request and observability records
- Demo chain: Order Service -> Payment Service -> Inventory Service
- Prometheus: metrics scraping
- Grafana: provisioned Prometheus datasource and API observability dashboard

## Prerequisites

- Node.js 20+
- npm
- Docker and Docker Compose
- MongoDB only for non-Docker local execution

## Quick Start

1. Start the complete stack:

```powershell
cd "C:\Users\DeepShika\OneDrive\Desktop\Screen\Final_Year_Project - Copy"
docker compose up --build
```

2. Open:

- Frontend: http://localhost:8080
- Backend health: http://localhost:3000/api/health
- Prometheus: http://localhost:9090
- Grafana: http://localhost:3002 (admin/admin)

Jaeger is available only on the Docker Compose network. The application backend queries it internally; its UI and collector ports are not published to the host.

Open the frontend and choose **Register** to create an account. Sign in to access the dashboard, API builder, request history, and tracing workspace.

For sessions that remain valid after a backend restart, set `AUTH_JWT_SECRET` in a `.env` file at the repository root. Generate a strong value with:

```powershell
node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"
```

Set `COOKIE_SECURE=true` when serving the application over HTTPS. If no auth secret is configured, the backend generates a temporary key and existing sessions expire when it restarts.

## Local Development

Backend:

```powershell
cd backend
copy .env.example .env
npm install
npm start
```

Frontend:

```powershell
cd frontend
npm install
set REACT_APP_API_URL=http://localhost:3001
npm start
```

Local monitoring (with the backend running on port 3001):

```powershell
docker compose -f docker-compose.yml -f docker-compose.local-monitoring.yml up -d prometheus grafana
```

Open Prometheus at http://localhost:9090 and Grafana at http://localhost:3002 (admin/admin). The local Prometheus configuration scrapes the host backend through Docker Desktop.

## Environment

See `backend/.env.example`. Important variables:

- `MONGO_URI`: MongoDB connection string
- `PORT`: backend port
- `CORS_ORIGIN`: allowed frontend origin
- `REQUEST_TIMEOUT_MS`: downstream HTTP timeout
- `MAX_RESPONSE_SIZE_BYTES`: downstream response limit
- `ALLOW_LOCAL_DEMO_TARGETS`: enables only explicitly approved local demo targets
- `OTEL_EXPORTER_OTLP_ENDPOINT`: OTLP collector endpoint
- `OTEL_SERVICE_NAME`: backend service name
- `JAEGER_QUERY_URL`: Jaeger query API used only by the backend
- `SLOW_REQUEST_THRESHOLD_MS`: default dashboard slow-request threshold (milliseconds)
- `AUTH_JWT_SECRET`: secret used to sign login sessions; keep this private
- `COOKIE_SECURE`: set to `true` when the frontend is served over HTTPS

## Execute a Request

1. Open the API Builder.
2. Enter a public target URL or a Compose demo URL.
3. For the local demo flow, set `ALLOW_LOCAL_DEMO_TARGETS=true` and use:

```text
POST http://order-service:3100/orders
```

When running the frontend outside Docker, use `http://localhost:3100/orders`.

Example demo body:

```json
{"orderId":"demo-1","amount":250,"item":"laptop"}
```

The backend creates a root span and propagates its W3C `traceparent` to downstream services. The returned trace ID belongs to that span and is attached to the stored request record. Use **Trace API** in the builder, dashboard, or history to fetch that exact trace through the backend; Jaeger is not opened separately. External APIs that are not instrumented appear as an outbound client span, while their internal work cannot be shown.

The Dashboard reads actual execution records and supports time range, endpoint, method, status, latency, slow/failure, search, and table pagination/sorting filters. The slow threshold can also be changed in the dashboard. Network errors without an HTTP response are counted separately from HTTP status codes.

Analytics are served at `GET /api/analytics` with query filters. Traces are proxied at `GET /api/traces/:traceId`. Execution records include a unique request ID, exact trace/span IDs, timestamps, status, duration, and classified network errors; raw request bodies and query parameter values are not copied into execution logs.

## Demo Trace

Send a POST request to the Order service through the API Builder and click **Trace API** beside the response. The trace is queried from internal Jaeger and displayed in the application.

To demonstrate failure tracing:

```powershell
docker compose up -d inventory-service
docker compose run --rm -e INVENTORY_FAIL=true inventory-service
```

The configured delays are 200 ms at Order, 1500 ms at Payment, and 300 ms at Inventory by default. Override `ORDER_DELAY_MS`, `PAYMENT_DELAY_MS`, `INVENTORY_DELAY_MS`, `PAYMENT_FAIL`, and `INVENTORY_FAIL` in `docker-compose.yml`.

## Security

The execution engine:

- stores passwords as bcrypt hashes and uses HTTP-only, same-site session cookies
- requires a valid session for the workspace and API endpoints
- accepts only HTTP and HTTPS
- blocks localhost and loopback targets by default
- blocks private, internal, link-local, and IPv6 loopback ranges
- blocks cloud metadata endpoints
- resolves DNS and validates every resolved address
- revalidates redirect destinations
- applies timeouts and response size limits
- removes cookies, authorization, API keys, proxy authorization, and host headers from forwarding/redaction paths

## Tests

```powershell
cd backend
npm test
cd ../frontend
npm run build
cd ..
docker compose config
```

Backend tests cover health, metrics, loopback protection, private IP protection, metadata protection, and protocol validation. Database integration and browser end-to-end tests require running MongoDB and the full Compose stack.

## Troubleshooting

- MongoDB connection refused: start `docker compose up -d mongodb` or set `MONGO_URI` correctly.
- Target blocked: verify it is public and not a private/internal address.
- Local demo blocked: set `ALLOW_LOCAL_DEMO_TARGETS=true`.
- Trace is not yet available: use **Trace API** again after a short wait and verify the backend can reach Jaeger on the Compose network.
- Grafana has no values: verify Prometheus shows the backend target at http://localhost:9090/targets and that `/metrics` contains data.
