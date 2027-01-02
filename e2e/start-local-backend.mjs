import { randomBytes } from "node:crypto";

if (!process.env.DATABASE_URL) {
  throw new Error("Browser test database configuration missing.");
}

const url = new URL(process.env.DATABASE_URL);

const expectedDatabase = process.env.CI === "true"
  ? "/finwise_ci"
  : "/finwise_import_dev";

if (
  !["postgres:", "postgresql:"].includes(url.protocol) ||
  !["127.0.0.1", "localhost"].includes(url.hostname) ||
  !["", "5432"].includes(url.port) ||
  url.pathname !== expectedDatabase
) {
  throw new Error("Browser tests require an isolated local database.");
}

for (const key of url.searchParams.keys()) {
  if (key !== "schema" || url.searchParams.get(key) !== "public") {
    throw new Error("Unexpected test database connection parameter.");
  }
}

process.env.HOST = "127.0.0.1";
process.env.PORT = "3101";
process.env.SERVE_FRONTEND = "true";

process.env.FINWISE_EMAIL_ENABLED = "0";
delete process.env.BREVO_API_KEY;
delete process.env.BREVO_SENDER_EMAIL;
delete process.env.ACCOUNT_CODE_SECRET;
process.env.AI_SERVICE_URL = "http://127.0.0.1:8100";
process.env.JWT_SECRET = randomBytes(64).toString("hex");

console.log("Isolated browser testing database verified.");

await import("../backend/dist/index.js");
