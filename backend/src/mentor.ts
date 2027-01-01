import "dotenv/config";
import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { requireAuth } from "./auth.js";

export const mentorRouter = Router();

const mentorLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: "Too many mentor requests. Try again later."
  }
});

const messageSchema = z.object({
  role: z.enum(["user", "assistant"]),
  content: z.string().trim().min(1).max(1200)
}).strict().refine(
  (message) =>
    message.role !== "user" ||
    message.content.length <= 500,
  {
    message: "User questions cannot exceed 500 characters"
  }
);

const requestSchema = z.object({
  messages: z.array(messageSchema).min(1).max(10),
  allowExternalAi: z.boolean().default(false)
}).strict().refine(
  (request) =>
    request.messages[request.messages.length - 1]?.role === "user",
  {
    message: "Last message must be a user question"
  }
);

const responseSchema = z.object({
  content: z.string().min(1).max(1200),
  engineVersion: z.enum(["mentor-rules-v1", "mentor-openrouter-v1"]),
  purpose: z.literal("FINANCIAL_EDUCATION")
});

mentorRouter.post(
  "/chat",
  requireAuth,
  mentorLimiter,
  async (req, res) => {
    res.setHeader("Cache-Control", "no-store");

    const result = requestSchema.safeParse(req.body);

    if (!result.success) {
      res.status(400).json({
        error: "Invalid mentor conversation"
      });
      return;
    }

    try {
      const baseUrl = process.env.AI_SERVICE_URL;

      if (!baseUrl) {
        throw new Error("AI_SERVICE_URL is missing");
      }

      const response = await fetch(
        new URL("/mentor/chat", baseUrl),
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify(result.data),
          redirect: "error",
          signal: AbortSignal.timeout(result.data.allowExternalAi ? 35000 : 5000)
        }
      );

      if (!response.ok) {
        throw new Error("Mentor service unavailable");
      }

      const reply = responseSchema.parse(
        await response.json()
      );

      if (
        !result.data.allowExternalAi &&
        reply.engineVersion === "mentor-openrouter-v1"
      ) {
        throw new Error("Unexpected external AI response");
      }

      res.json({
        message: {
          id: randomUUID(),
          role: "assistant",
          content: reply.content,
          createdAt: new Date().toISOString()
        },
        engineVersion: reply.engineVersion,
        purpose: reply.purpose
      });
    } catch {
      res.status(502).json({
        error: "Money Mentor service unavailable. Please try again."
      });
    }
  }
);