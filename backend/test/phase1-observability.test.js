const test = require("node:test");
const assert = require("node:assert/strict");
const { validateTargetUrl, isBlockedIp } = require("../utils/ssrfProtection");

test("blocks loopback localhost by default", async () => {
  await assert.rejects(() => validateTargetUrl("http://localhost:3100/orders"), /blocked|Loopback/i);
});

test("allows explicitly enabled local demo targets", async () => {
  const parsed = await validateTargetUrl("http://localhost:3100/orders", true);
  assert.equal(parsed.protocol, "http:");
});

test("blocks private IPv4 ranges", () => {
  assert.equal(isBlockedIp("10.0.0.2"), true);
  assert.equal(isBlockedIp("172.20.1.4"), true);
  assert.equal(isBlockedIp("192.168.1.1"), true);
  assert.equal(isBlockedIp("8.8.8.8"), false);
});

test("rejects unsupported URL protocols", async () => {
  await assert.rejects(() => validateTargetUrl("file:///etc/passwd"), /HTTP and HTTPS/i);
});

test("blocks cloud metadata endpoint", async () => {
  await assert.rejects(() => validateTargetUrl("http://169.254.169.254/latest/meta-data"), /metadata/i);
});
