import express from "express";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join, extname } from "node:path";
import { apiSecurityHeaders, requireJsonBody, apiNotFound, apiErrorHandler } from "./security.js";
import { prisma } from "./db.js";
import { checkAIService } from "./ai.js";
import { authRouter } from "./auth.js";
import { riskRouter } from "./risk.js";
import { portfolioRouter } from "./portfolio.js";
import { financeRouter } from "./finance.js";
import { mentorRouter } from "./mentor.js";
import { settingsRouter } from "./settings.js";
import { exchangeRatesRouter } from "./exchange-rate-router.js";
import { educationRouter } from "./education.js";

const app = express();
const PORT = Number(process.env.PORT ?? "4000");
const HOST = process.env.HOST ?? "127.0.0.1";

const serveFrontend =
  process.env.SERVE_FRONTEND === "true";

if (!Number.isInteger(PORT) || PORT < 1 || PORT > 65535) {
  throw new Error("Invalid server port");
}

app.disable("x-powered-by");
app.disable("etag");
app.use("/api", apiSecurityHeaders);
app.use("/api", requireJsonBody);
app.use("/api", express.json({
  limit: "16kb",
  inflate: false
}));
app.use("/api/auth", authRouter);
app.use("/api/risk", riskRouter);
app.use("/api/portfolio", portfolioRouter);
app.use("/api/finance", financeRouter);
app.use("/api/mentor", mentorRouter);
app.use("/api/settings", settingsRouter);
app.use("/api/exchange-rates", exchangeRatesRouter);
app.use("/api/education", educationRouter);

app.get("/api/health", (_req, res) => {
  res.json({
    status: "ok",
    service: "FinWise AI Backend"
  });
});

app.get("/api/health/db", async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.json({ status: "ok", database: "connected" });
  } catch {
    res.status(503).json({
      status: "error",
      database: "unavailable"
    });
  }
});

app.get("/api/health/ai", async (_req, res) => {
  try {
    await checkAIService();
    res.json({
      status: "ok",
      aiService: "connected"
    });
  } catch {
    res.status(503).json({
      status: "error",
      aiService: "unavailable"
    });
  }
});

app.use("/api", apiNotFound);

// Serve the production React application

if (serveFrontend) {
  const frontendDist = fileURLToPath(
    new URL("../../dist/", import.meta.url)
  );

  const frontendIndex = join(frontendDist, "index.html");

  if (!existsSync(frontendIndex)) {
    throw new Error("Frontend production build is missing");
  }

  app.use((_req, res, next) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("X-Frame-Options", "DENY");
    res.setHeader("Referrer-Policy", "no-referrer");

    res.setHeader(
      "Content-Security-Policy",
      "frame-ancestors 'none'; object-src 'none'; base-uri 'self'"
    );

    next();
  });

  app.use(express.static(frontendDist, {
    index: false
  }));

  app.get("/{*path}", (req, res, next) => {
    if (
      !req.accepts("html") ||
      req.path.startsWith("/assets/") ||
      extname(req.path)
    ) {
      next();
      return;
    }

    res.setHeader("Cache-Control", "no-store");
    res.sendFile(frontendIndex);
  });
}

app.use(apiNotFound);
app.use(apiErrorHandler);

app.listen(PORT, HOST, () => {
  console.log(`FinWise AI backend running on http://${HOST}:${PORT}`);
});
