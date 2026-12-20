const test = require("node:test");
const assert = require("node:assert/strict");
const app = require("../app");

async function withServer(run) {
  const server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  try {
    await run(`http://127.0.0.1:${server.address().port}`);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

test("health endpoint returns service status", async () => {
  await withServer(async (baseUrl) => {
    const response = await fetch(`${baseUrl}/api/health`);
    assert.equal(response.status, 200);
    const body = await response.json();
    assert.equal(body.status, "ok");
  });
});

test("metrics endpoint exposes Prometheus content", async () => {
  await withServer(async (baseUrl) => {
    const response = await fetch(`${baseUrl}/metrics`);
    assert.equal(response.status, 200);
    const body = await response.text();
    assert.match(body, /api_requests_total|process_cpu_user_seconds/);
  });
});

test("trace proxy rejects malformed trace IDs", async () => {
  await withServer(async (baseUrl) => {
    const response = await fetch(`${baseUrl}/api/traces/not-a-trace-id`);
    assert.equal(response.status, 400);
    assert.match((await response.json()).error, /32-character hexadecimal/i);
  });
});

test("analytics rejects invalid custom date ranges", async () => {
  await withServer(async (baseUrl) => {
    const response = await fetch(`${baseUrl}/api/analytics?range=custom&from=not-a-date&to=not-a-date`);
    assert.equal(response.status, 400);
    assert.match((await response.json()).error, /valid from and to dates/i);
  });
});

test("request-history delete alias rejects malformed IDs", async () => {
  await withServer(async (baseUrl) => {
    const response = await fetch(`${baseUrl}/api/request-history/not-an-object-id`, { method: "DELETE" });
    assert.equal(response.status, 400);
    assert.match((await response.json()).error, /Invalid record ID/i);
  });
});

test("allows the configured 3003 frontend origin", async () => {
  await withServer(async (baseUrl) => {
    const response = await fetch(`${baseUrl}/api/health`, {
      headers: { Origin: "http://localhost:3003" },
    });
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("access-control-allow-origin"), "http://localhost:3003");
    assert.equal(response.headers.get("access-control-allow-credentials"), "true");
  });
});

test("handles OPTIONS preflight for history", async () => {
  await withServer(async (baseUrl) => {
    const response = await fetch(`${baseUrl}/api/logs`, {
      method: "OPTIONS",
      headers: {
        Origin: "http://localhost:3003",
        "Access-Control-Request-Method": "GET",
        "Access-Control-Request-Headers": "content-type,authorization",
      },
    });
    assert.equal(response.status, 204);
    assert.equal(response.headers.get("access-control-allow-origin"), "http://localhost:3003");
    assert.match(response.headers.get("access-control-allow-methods") || "", /GET/);
  });
});
