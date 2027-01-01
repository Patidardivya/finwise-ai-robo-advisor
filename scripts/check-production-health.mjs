import { performance } from "node:perf_hooks";
import { setTimeout as delay } from "node:timers/promises";

const BASE = "https://finwise-ai-robo-advisor.onrender.com";

const checks = [
  {
    name: "Backend",
    path: "/api/health",
    expected: {
      status: "ok",
      service: "FinWise AI Backend",
    },
  },
  {
    name: "Database",
    path: "/api/health/db",
    expected: {
      status: "ok",
      database: "connected",
    },
  },
  {
    name: "AI service",
    path: "/api/health/ai",
    expected: {
      status: "ok",
      aiService: "connected",
    },
  },
];

async function checkHealth(check) {
  for (let attempt = 1; attempt <= 2; attempt++) {
    const started = performance.now();

    let result = "Request failed";

    try {
      const response = await fetch(
        `${BASE}${check.path}`,
        {
          method: "GET",
          redirect: "error",
          signal: AbortSignal.timeout(90000),
          headers: {
            Accept: "application/json",
          },
        },
      );

      if (response.status !== 200) {
        result = `HTTP ${response.status}`;
      } else {
        const data = await response.json();

        const valid = data !== null &&
          typeof data === "object" &&
          Object.entries(check.expected).every(
            ([key, value]) => data[key] === value,
          );

        if (valid) {
          const elapsed = Math.round(
            performance.now() - started,
          );

          console.log(
            `[PASS] ${check.name}: ${elapsed} ms`,
          );

          return true;
        }

        result = "Unexpected health response";
      }
    } catch (error) {
      result = error?.name === "TimeoutError"
        ? "Request timed out"
        : "Connection or response error";
    }

    console.warn(
      `[WARNING] ${check.name}, attempt ${attempt}: ${result}`,
    );

    if (attempt === 1) {
      await delay(10000);
    }
  }

  console.error(`[FAIL] ${check.name}`);

  return false;
}

console.log("FinWise AI production health check");
console.log("Target:", BASE);
console.log("Time:", new Date().toISOString());

let passed = 0;

for (const check of checks) {
  if (await checkHealth(check)) {
    passed++;
  }
}

console.log(`${passed}/${checks.length} health checks passed.`);

if (passed !== checks.length) {
  process.exitCode = 1;
} else {
  console.log("Production services are healthy.");
}
