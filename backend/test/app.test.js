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

test("protected API endpoints reject anonymous requests", async () => {
  await withServer(async (baseUrl) => {
    const response = await fetch(`${baseUrl}/api/traces/not-a-trace-id`);
    assert.equal(response.status, 401);
    assert.match((await response.json()).error, /log in/i);
  });
});

test("session endpoint reports an anonymous visitor without an auth error", async () => {
  await withServer(async (baseUrl) => {
    const response = await fetch(`${baseUrl}/api/auth/me`);
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { user: null });
  });
});

test("registration validates input before creating a user", async () => {
  await withServer(async (baseUrl) => {
    const response = await fetch(`${baseUrl}/api/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: "Test User", email: "test@example.com", password: "short" }),
    });
    assert.equal(response.status, 400);
    assert.match((await response.json()).error, /at least 8 characters/i);

    const emptyResponse = await fetch(`${baseUrl}/api/auth/register`, { method: "POST" });
    assert.equal(emptyResponse.status, 400);
    assert.match((await emptyResponse.json()).error, /name/i);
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
