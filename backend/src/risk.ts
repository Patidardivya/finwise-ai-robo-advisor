import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { prisma } from "./db.js";
import { requireAuth } from "./auth.js";

import {
  questionnaire,
  QUESTIONNAIRE_VERSION,
  riskAssessmentSchema,
  calculateRiskScore
} from "./risk-engine.js";

export const riskRouter = Router();

const assessmentLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: "Too many assessment requests"
  }
});

// Get questionnaire

riskRouter.get("/questionnaire", (_req, res) => {
  res.json({
    version: QUESTIONNAIRE_VERSION,
    questions: questionnaire.map((question) => ({
      ...question,
      options: question.options.map((label, value) => ({
        value,
        label
      }))
    }))
  });
});

// Create risk assessment

riskRouter.post(
  "/assess",
  requireAuth,
  assessmentLimiter,
  async (req, res) => {
    const result = riskAssessmentSchema.safeParse(req.body);

    if (!result.success) {
      res.status(400).json({
        error: "Invalid questionnaire answers",
        details: result.error.issues.map((issue) => ({
          field: issue.path.join("."),
          message: issue.message
        }))
      });
      return;
    }

    const { questionnaireVersion, answers } = result.data;
    const scores = calculateRiskScore(answers);

    try {
      const assessment = await prisma.riskAssessment.create({
        data: {
          userId: res.locals.authUserId,
          questionnaireVersion,
          answers,
          ...scores
        }
      });

      res.status(201).json({
        message: "Risk assessment completed",
        assessment
      });
    } catch {
      res.status(500).json({
        error: "Unable to save risk assessment"
      });
    }
  }
);

// Get latest risk profile

riskRouter.get("/profile", requireAuth, async (_req, res) => {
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

    res.json({ assessment });
  } catch {
    res.status(500).json({
      error: "Unable to retrieve risk profile"
    });
  }
});

// Get assessment history

riskRouter.get("/history", requireAuth, async (_req, res) => {
  try {
    const assessments = await prisma.riskAssessment.findMany({
      where: {
        userId: res.locals.authUserId
      },
      orderBy: [
        { createdAt: "desc" },
        { id: "desc" }
      ],
      take: 50
    });

    res.json({ assessments });
  } catch {
    res.status(500).json({
      error: "Unable to retrieve assessment history"
    });
  }
});