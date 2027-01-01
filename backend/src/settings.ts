import { Router } from "express";
import { z } from "zod";
import { prisma } from "./db.js";
import { requireAuth } from "./auth.js";
import { DISPLAY_CURRENCIES } from "./exchange-rates.js";

import type {
  UserPreferences
} from "./generated/prisma/client.js";

export const settingsRouter = Router();

settingsRouter.use(requireAuth);

const notificationsSchema = z.object({
  budgetAlerts: z.boolean().optional(),
  goalReminders: z.boolean().optional(),
  weeklySummary: z.boolean().optional(),
  mentorTips: z.boolean().optional()
}).strict();

const settingsSchema = z.object({
  theme: z.enum([
    "light",
    "dark",
    "system"
  ]).optional(),

  currency: z.enum(DISPLAY_CURRENCIES).optional(),

  notifications: notificationsSchema.optional()
}).strict();

const defaultSettings = {
  theme: "system",
  currency: "INR",
  notifications: {
    budgetAlerts: false,
    goalReminders: false,
    weeklySummary: false,
    mentorTips: false
  }
} as const;

function settingsDto(settings: UserPreferences) {
  return {
    theme: settings.theme,
    currency: DISPLAY_CURRENCIES.find((code) => code === settings.currency) ?? "INR",
    notifications: {
      budgetAlerts: settings.budgetAlerts,
      goalReminders: settings.goalReminders,
      weeklySummary: settings.weeklySummary,
      mentorTips: settings.mentorTips
    }
  };
}

// Retrieve user settings

settingsRouter.get("/", async (_req, res) => {
  try {
    const settings = await prisma.userPreferences.findUnique({
      where: {
        userId: res.locals.authUserId
      }
    });

    res.json(
      settings
        ? settingsDto(settings)
        : defaultSettings
    );
  } catch {
    res.status(500).json({
      error: "Unable to retrieve settings"
    });
  }
});

// Update user settings

settingsRouter.patch("/", async (req, res) => {
  const result = settingsSchema.safeParse(req.body);

  if (!result.success) {
    res.status(400).json({
      error: "Invalid settings"
    });
    return;
  }

  const { notifications, ...preferences } = result.data;

  const data = {
    ...preferences,
    ...notifications
  };

  try {
    const settings = await prisma.userPreferences.upsert({
      where: {
        userId: res.locals.authUserId
      },
      create: {
        userId: res.locals.authUserId,
        ...data
      },
      update: data
    });

    res.json(settingsDto(settings));
  } catch {
    res.status(500).json({
      error: "Unable to save settings"
    });
  }
});