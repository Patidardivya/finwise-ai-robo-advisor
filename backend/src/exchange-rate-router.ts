import { Router } from "express";
import { requireAuth } from "./auth.js";
import { exchangeRateService } from "./exchange-rate-service.js";

export const exchangeRatesRouter = Router();

exchangeRatesRouter.use(requireAuth);

exchangeRatesRouter.get("/", async (_req, res) => {
  try {
    const result = await exchangeRateService.getRates();

    res.json(result);
  } catch {
    res.status(503).json({
      error: "Exchange rates are temporarily unavailable"
    });
  }
});
