import { Router } from "express";
import { z } from "zod";
import { prisma } from "./db.js";
import { requireAuth } from "./auth.js";

export const educationRouter = Router();

educationRouter.use(requireAuth);

const lessonIdSchema = z.string()
  .min(1)
  .max(80)
  .regex(/^[a-zA-Z0-9_-]+$/);

const dateSchema = z.string().datetime();

const quizSchema = z.object({
  score: z.number().int().min(0).max(100),
  total: z.number().int().min(1).max(100),
  completedAt: dateSchema
}).strict().refine(
  (quiz) => quiz.score <= quiz.total,
  { message: "Invalid quiz score" }
);

const progressSchema = z.object({
  completedLessonIds: z.array(lessonIdSchema).max(100),

  completedAt: z.record(
    lessonIdSchema,
    dateSchema
  ),

  readingProgress: z.record(
    lessonIdSchema,
    z.number().int().min(0).max(100)
  ),

  bookmarkedLessonIds: z.array(lessonIdSchema).max(100),

  quizScores: z.record(
    lessonIdSchema,
    quizSchema
  )
}).strict().refine(
  (progress) =>
    Object.keys(progress.completedAt).length <= 100 &&
    Object.keys(progress.readingProgress).length <= 100 &&
    Object.keys(progress.quizScores).length <= 100,
  { message: "Progress limit exceeded" }
);

const updateSchema = z.object({
  progress: progressSchema
}).strict();

const emptyProgress = {
  completedLessonIds: [],
  completedAt: {},
  readingProgress: {},
  bookmarkedLessonIds: [],
  quizScores: {}
};

// Retrieve education progress

educationRouter.get("/progress", async (_req, res) => {
  try {
    const saved = await prisma.educationProgress.findUnique({
      where: {
        userId: res.locals.authUserId
      }
    });

    if (!saved) {
      res.json({
        schemaVersion: 1,
        progress: emptyProgress
      });
      return;
    }

    if (saved.schemaVersion !== 1) {
      res.status(409).json({
        error: "Unsupported progress version"
      });
      return;
    }

    const result = progressSchema.safeParse(saved.progress);

    if (!result.success) {
      res.status(500).json({
        error: "Stored progress could not be read"
      });
      return;
    }

    res.json({
      schemaVersion: 1,
      progress: result.data
    });
  } catch {
    res.status(500).json({
      error: "Unable to retrieve learning progress"
    });
  }
});

// Save education progress

educationRouter.put("/progress", async (req, res) => {
  const result = updateSchema.safeParse(req.body);

  if (!result.success) {
    res.status(400).json({
      error: "Invalid learning progress"
    });
    return;
  }

  try {
    const userId = res.locals.authUserId;

    await prisma.educationProgress.upsert({
      where: { userId },

      create: {
        userId,
        schemaVersion: 1,
        progress: result.data.progress
      },

      update: {
        schemaVersion: 1,
        progress: result.data.progress
      }
    });

    res.status(204).send();
  } catch {
    res.status(500).json({
      error: "Unable to save learning progress"
    });
  }
});