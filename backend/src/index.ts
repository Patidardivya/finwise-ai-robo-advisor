import express from "express";
import { prisma } from "./db.js";

const app = express();
const PORT = 4000;

app.disable("x-powered-by");
app.use(express.json());

app.get("/api/health", (_req, res) => {
  res.json({
    status: "ok",
    service: "FinWise AI Backend"
  });
});

app.get("/api/health/db", async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;

    res.json({
      status: "ok",
      database: "connected"
    });
  } catch {
    res.status(503).json({
      status: "error",
      database: "unavailable"
    });
  }
});

app.listen(PORT, "127.0.0.1", () => {
  console.log(`FinWise AI backend running on http://127.0.0.1:${PORT}`);
});
