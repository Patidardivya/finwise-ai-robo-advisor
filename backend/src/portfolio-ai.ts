import "dotenv/config";
import { z } from "zod";

const profileSchema = z.object({
  questionnaireVersion: z.literal(1),
  riskLevel: z.enum([
    "CONSERVATIVE",
    "MODERATE",
    "AGGRESSIVE"
  ]),
  riskScore: z.number().int().min(0).max(100)
});

const allocationSchema = z.object({
  assetClass: z.enum([
    "EQUITY",
    "FIXED_INCOME",
    "CASH"
  ]),
  percentage: z.number().int().min(0).max(100)
});

const simulationSchema = profileSchema.extend({
  engineVersion: z.literal("rules-v1"),
  allocations: z.array(allocationSchema).length(3),
  totalAllocation: z.literal(100),
  purpose: z.literal("EDUCATIONAL_SIMULATION"),
  notice: z.string().min(1).max(1000)
});

export async function generatePortfolioSimulation(
  input: unknown
) {
  const request = profileSchema.parse(input);

  const baseUrl = process.env.AI_SERVICE_URL;

  if (!baseUrl) {
    throw new Error("AI_SERVICE_URL is missing");
  }

  const response = await fetch(
    new URL("/portfolio/simulate", baseUrl),
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify(request),
      signal: AbortSignal.timeout(5000)
    }
  );

  if (!response.ok) {
    throw new Error("Portfolio service unavailable");
  }

  const simulation = simulationSchema.parse(
    await response.json()
  );

  const total = simulation.allocations.reduce(
    (sum, item) => sum + item.percentage,
    0
  );

  const uniqueAssets = new Set(
    simulation.allocations.map(
      (item) => item.assetClass
    )
  );

  if (
    total !== 100 ||
    uniqueAssets.size !== 3 ||
    simulation.riskLevel !== request.riskLevel ||
    simulation.riskScore !== request.riskScore ||
    simulation.questionnaireVersion !== request.questionnaireVersion
  ) {
    throw new Error("Invalid portfolio simulation response");
  }

  return simulation;
}