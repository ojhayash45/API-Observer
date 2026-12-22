# API Observer

Build an HTTP request, inspect the response, and follow the call across services. API Observer connects each execution to its request history, dashboard metrics, and OpenTelemetry trace.

**[Open API Observer](https://api-observer-ojhay4ad63af.indonesiacentral.cloudapp.azure.com/)** · [Sign in](https://api-observer-ojhay4ad63af.indonesiacentral.cloudapp.azure.com/login) · [Check API health](https://api-observer-ojhay4ad63af.indonesiacentral.cloudapp.azure.com/api/health)

## Live workspace

| Page | What you can do |
| --- | --- |
| [API Builder](https://api-observer-ojhay4ad63af.indonesiacentral.cloudapp.azure.com/builder) | Send a request and inspect its status, response body, headers, and duration. |
| [Dashboard](https://api-observer-ojhay4ad63af.indonesiacentral.cloudapp.azure.com/dashboard) | Filter recorded runs by endpoint, time, method, status, or latency. |
| [Request History](https://api-observer-ojhay4ad63af.indonesiacentral.cloudapp.azure.com/history) | Review previous requests and open a trace with **Trace API**. |

Workspace pages require sign-in. Registration on the Azure deployment is restricted to the owner's network. To try the full workflow without a hosted account, [run it locally](#run-locally-with-docker). Each account has its own request history, analytics, saved requests, and traces.

## Request workflow

[![API Observer workflow from the React builder through Express and the target API to MongoDB, Prometheus, and Jaeger](frontend/public/full-api-flow.svg)](frontend/public/full-api-flow.svg)

[Open the full-size diagram](https://api-observer-ojhay4ad63af.indonesiacentral.cloudapp.azure.com/full-api-flow.svg) · [View the SVG in this repository](frontend/public/full-api-flow.svg)

The Express backend authenticates the session, validates the target, and sends the request. It stores the execution record in MongoDB and returns the response and trace ID to the Builder. Prometheus collects metrics separately, and Jaeger receives spans from instrumented services.

### Follow a request across services

```mermaid
sequenceDiagram
    participant UI as API Builder
    participant API as Express
    participant O as Order
    participant P as Payment
    participant I as Inventory
    participant DB as MongoDB
    participant J as Jaeger
    UI->>API: Send authenticated request
    API->>API: Validate target and start trace
    API->>O: POST /orders
    O->>P: POST /payments
    P->>I: POST /inventory/reserve
    I-->>P: Reservation result
    P-->>O: Payment result
    O-->>API: Order result
    API->>DB: Save execution for this account
    API-->>UI: Response and trace ID
    Note over API,J: Instrumented services export spans asynchronously
    UI->>API: Select Trace API
    API->>DB: Check trace ownership
    API->>J: Fetch trace by ID
    J-->>API: Spans
    API-->>UI: Service timeline
```

1. Sign in and open **API Builder**.
2. Choose **POST** and enter `http://order-service:3100/orders`. This internal address works through the Builder on the hosted site and in the full Docker stack.
3. Enter a JSON body such as `{"item":"notebook","quantity":1}` and select **Send**.
4. Select **Trace API** beside the response. Compare the Order, Payment, and Inventory spans to see where time was spent. If the trace is still being collected, retry after a few seconds.
5. Open **Request History** or **Dashboard** to review your execution.

The demo services simulate an order. They do not charge a card or reserve real inventory. For an external request, try `GET https://jsonplaceholder.typicode.com/users/1`. External APIs that do not export spans to this Jaeger instance show only the outbound call.

## Run locally with Docker

Install Docker with Docker Compose, then run these commands from a terminal.

```sh
git clone https://github.com/ojhayash45/API-Observer.git
cd API-Observer
docker compose up -d --build
docker compose ps
```

Open [the local app](http://localhost:8080), select **Register**, and create a local account. Local accounts are separate from the hosted site.

| Local service | Address |
| --- | --- |
| Frontend | [localhost:8080](http://localhost:8080) |
| Backend health | [localhost:3000/api/health](http://localhost:3000/api/health) |
| Prometheus targets | [localhost:9090/targets](http://localhost:9090/targets) |
| Grafana | [localhost:3002](http://localhost:3002) |
| Jaeger | [localhost:16686](http://localhost:16686) |

The development Compose file publishes service ports and uses development credentials. Run it on a trusted machine. The [Azure override](compose.azure.yml) publishes only the HTTPS gateway and its HTTP redirect. MongoDB, Jaeger, Prometheus, Grafana, and the demo services stay private.

To stop the local stack while retaining its named MongoDB volume, run `docker compose down`.

## Local development

For development outside the full Compose stack, install Node.js 20 or later, npm, and MongoDB. Start MongoDB first. Use separate PowerShell terminals from the repository root.

**Backend**

```powershell
cd backend
if (!(Test-Path .env)) { Copy-Item .env.example .env }
npm ci
$env:PORT = "3001"
npm start
```

**Frontend**

```powershell
cd frontend
npm ci
$env:PORT = "3003"
$env:REACT_APP_API_URL = "http://localhost:3001"
npm start
```

Open [localhost:3003](http://localhost:3003). To monitor this backend using Docker Desktop, run the following command from the repository root.

```sh
docker compose -f docker-compose.yml -f docker-compose.local-monitoring.yml up -d prometheus grafana
```

## Configuration

See [backend/.env.example](backend/.env.example) for local defaults. Keep credentials out of Git. The full local Compose stack reads `AUTH_JWT_SECRET` from a root `.env` file. Without a persistent secret, sessions expire when the backend restarts.

| Variable | Purpose |
| --- | --- |
| `MONGO_URI`, `PORT`, `CORS_ORIGIN` | Database connection, listening port, and allowed frontend origin |
| `AUTH_JWT_SECRET`, `COOKIE_SECURE` | Session signing and HTTPS-only cookies |
| `EXECUTION_ORIGINS` | Allowed target origins on Azure, including JSONPlaceholder, HTTPBin, and the internal order service |
| `ALLOW_LOCAL_DEMO_TARGETS` | Relaxes local target checks for development. Keep disabled on public deployments. |
| `REQUEST_TIMEOUT_MS`, `MAX_RESPONSE_SIZE_BYTES` | Outbound time and response size limits |
| `OTEL_EXPORTER_OTLP_ENDPOINT`, `OTEL_SERVICE_NAME`, `JAEGER_QUERY_URL` | Trace export, service identity, and trace retrieval |
| `SLOW_REQUEST_THRESHOLD_MS` | Default dashboard threshold for slow requests |

## Verification

After installing both sets of npm dependencies, start local MongoDB on port 27017. The account isolation test uses a temporary database and removes it after the test.

```sh
npm --prefix backend test
npm --prefix frontend run build
docker compose config --quiet
```

## Troubleshooting

- **MongoDB connection refused** — Check `MONGO_URI` or start the local database with `docker compose up -d mongodb`.
- **Target blocked** — Check the deployment's allowed origins. The internal order URL requires the demo services on the backend's Docker network.
- **Missing trace** — Retry **Trace API** after a few seconds. Check that the backend can reach Jaeger and that the execution belongs to your account.
- **Empty Grafana panels** — Check [Prometheus targets](http://localhost:9090/targets) and confirm the backend is reporting metrics.
