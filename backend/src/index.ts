import express from "express";
import { apiSecurityHeaders, requireJsonBody, apiNotFound, apiErrorHandler } from "./security.js";
import { prisma } from "./db.js";
import { checkAIService } from "./ai.js";
import { authRouter } from "./auth.js";
import { riskRouter } from "./risk.js";
import { portfolioRouter } from "./portfolio.js";
import { financeRouter } from "./finance.js";
import { mentorRouter } from "./mentor.js";
import { settingsRouter } from "./settings.js";
import { educationRouter } from "./education.js";

const app = express();
const PORT = 4000;

app.disable("x-powered-by");
app.disable("etag");
app.use(apiSecurityHeaders);
app.use(requireJsonBody);
app.use(express.json({
  limit: "16kb",
  inflate: false
}));
app.use("/api/auth", authRouter);
app.use("/api/risk", riskRouter);
app.use("/api/portfolio", portfolioRouter);
app.use("/api/finance", financeRouter);
app.use("/api/mentor", mentorRouter);
app.use("/api/settings", settingsRouter);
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

app.use(apiNotFound);
app.use(apiErrorHandler);

app.listen(PORT, "127.0.0.1", () => {
  console.log(`FinWise AI backend running on http://127.0.0.1:${PORT}`);
});
