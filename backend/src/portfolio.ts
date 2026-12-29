import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { prisma } from "./db.js";
import { requireAuth } from "./auth.js";
import { generatePortfolioSimulation } from "./portfolio-ai.js";

export const portfolioRouter = Router();

const portfolioLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: "Too many portfolio requests"
  }
});

const assessmentDetails = {
  id: true,
  questionnaireVersion: true,
  riskScore: true,
  riskLevel: true,
  createdAt: true
} as const;

// Generate portfolio simulation

portfolioRouter.post(
  "/generate",
  requireAuth,
  portfolioLimiter,
  async (_req, res) => {
    try {
      const assessment = await prisma.riskAssessment.findFirst({
        where: {
          userId: res.locals.authUserId
        },
        orderBy: [
          { createdAt: "desc" },
          { id: "desc" }
        ]
      });

      if (!assessment) {
        res.status(409).json({
          error: "Complete a risk assessment first"
        });
        return;
      }

      if (assessment.questionnaireVersion !== 1) {
        res.status(409).json({
          error: "Unsupported questionnaire version"
        });
        return;
      }

      let simulation;

      try {
        simulation = await generatePortfolioSimulation({
          questionnaireVersion: assessment.questionnaireVersion,
          riskLevel: assessment.riskLevel,
          riskScore: assessment.riskScore
        });
      } catch {
        res.status(502).json({
          error: "Portfolio simulation service unavailable"
        });
        return;
      }

      const portfolio = await prisma.portfolioSimulation.create({
        data: {
          riskAssessmentId: assessment.id,
          engineVersion: simulation.engineVersion,
          allocations: simulation.allocations,
          totalAllocation: simulation.totalAllocation,
          purpose: simulation.purpose,
          notice: simulation.notice
        },
        include: {
          riskAssessment: {
            select: assessmentDetails
          }
        }
      });

      res.status(201).json({
        message: "Portfolio simulation generated",
        portfolio
      });
    } catch {
      res.status(500).json({
        error: "Unable to generate portfolio"
      });
    }
  }
);

// Get latest portfolio simulation

portfolioRouter.get("/latest", requireAuth, async (_req, res) => {
  try {
    const portfolio = await prisma.portfolioSimulation.findFirst({
      where: {
        riskAssessment: {
          userId: res.locals.authUserId
        }
      },
      orderBy: [
        { createdAt: "desc" },
        { id: "desc" }
      ],
      include: {
        riskAssessment: {
          select: assessmentDetails
        }
      }
    });

    res.json({ portfolio });
  } catch {
    res.status(500).json({
      error: "Unable to retrieve portfolio"
    });
  }
});

// Get portfolio history

portfolioRouter.get("/history", requireAuth, async (_req, res) => {
  try {
    const portfolios = await prisma.portfolioSimulation.findMany({
      where: {
        riskAssessment: {
          userId: res.locals.authUserId
        }
      },
      orderBy: [
        { createdAt: "desc" },
        { id: "desc" }
      ],
      take: 50,
      include: {
        riskAssessment: {
          select: assessmentDetails
        }
      }
    });

    res.json({ portfolios });
  } catch {
    res.status(500).json({
      error: "Unable to retrieve portfolio history"
    });
  }
});