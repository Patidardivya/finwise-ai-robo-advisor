import test from "node:test";
import assert from "node:assert/strict";

const BASE = "http://127.0.0.1:4000/api";

const options = {
  skip: process.env.FINWISE_RUN_INTEGRATION !== "1"
};

async function call(path, init = {}) {
  return fetch(`${BASE}${path}`, {
    ...init,
    redirect: "error",
    signal: AbortSignal.timeout(10000)
  });
}

test("API security headers are present", options, async () => {
  const response = await call("/health");

  assert.equal(response.status, 200);

  assert.equal(
    response.headers.get("cache-control"),
    "no-store"
  );

  assert.equal(
    response.headers.get("x-content-type-options"),
    "nosniff"
  );

  assert.equal(
    response.headers.get("x-frame-options"),
    "DENY"
  );

  assert.equal(
    response.headers.get("referrer-policy"),
    "no-referrer"
  );

  assert.ok(
    response.headers
      .get("content-security-policy")
      ?.includes("frame-ancestors 'none'")
  );

  assert.equal(
    response.headers.get("x-powered-by"),
    null
  );
});

test("unknown endpoints return JSON 404", options, async () => {
  const response = await call("/nonexistent-test-endpoint");

  assert.equal(response.status, 404);

  const data = await response.json();

  assert.equal(data.error, "Endpoint not found");
});

test("malformed JSON is rejected", options, async () => {
  const response = await call("/auth/login", {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: "{invalid"
  });

  assert.equal(response.status, 400);

  const data = await response.json();

  assert.equal(data.error, "Invalid request");
  assert.equal("stack" in data, false);
});

test("oversized request body is rejected", options, async () => {
  const response = await call("/auth/login", {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      data: "x".repeat(17000)
    })
  });

  assert.equal(response.status, 413);

  const data = await response.json();

  assert.equal(
    data.error,
    "Request body is too large"
  );
});

test("unsupported content type is rejected", options, async () => {
  const response = await call("/auth/login", {
    method: "POST",
    headers: {
      "Content-Type": "text/plain"
    },
    body: "invalid"
  });

  assert.equal(response.status, 415);
});

test("unauthenticated private responses are not cached", options, async () => {
  const response = await call("/finance/snapshot");

  assert.equal(response.status, 401);

  assert.equal(
    response.headers.get("cache-control"),
    "no-store"
  );
});

test("empty POST requests reach authentication", options, async () => {
  const response = await call("/portfolio/generate", {
    method: "POST"
  });

  assert.equal(response.status, 401);
});
