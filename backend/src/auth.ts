import "dotenv/config";
import { Router, type RequestHandler } from "express";
import { rateLimit } from "express-rate-limit";
import jwt from "jsonwebtoken";
import { z } from "zod";
import {
  randomBytes,
  createHash,
  scrypt,
  timingSafeEqual
} from "node:crypto";
import { prisma } from "./db.js";
import {
  newPasswordError,
  isExistingPasswordValid,
} from "./password-policy.js";
import { loadVerificationCodeSecret } from "./verification-codes.js";
import {
  issueAccountActionToken,
  verifyAccountEmail,
  resetAccountPassword,
} from "./account-token-store.js";

import {
  loadEmailConfig,
  sendAccountActionEmail,
  sendPasswordChangedEmail,
} from "./email-service.js";

export const authRouter = Router();

const JWT_SECRET = process.env.JWT_SECRET ?? "";

if (!/^[a-f0-9]{128}$/i.test(JWT_SECRET)) {
  throw new Error("JWT_SECRET must be a 128-character hex string");
}

const ISSUER = "finwise-ai";
const AUDIENCE = "finwise-api";

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 15,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: "Too many attempts. Please try again later."
  }
});

const existingPasswordSchema = z.string().refine(
  isExistingPasswordValid,
  { message: "Invalid password length" },
);

const newPasswordSchema = z.string().refine(
  (password) => newPasswordError(password) === null,
  { message: "Choose a strong password of 15-128 characters" },
);

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(254),
  password: existingPasswordSchema
});

const registerSchema = loginSchema.extend({
  name: z.string().trim().min(2).max(100),
  password: newPasswordSchema
});

const publicUser = {
  id: true,
  name: true,
  email: true,
  createdAt: true
} as const;

// Password hashing

function deriveKey(password: string, salt: Buffer): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(
      password,
      salt,
      64,
      {
        N: 32768,
        r: 8,
        p: 3,
        maxmem: 64 * 1024 * 1024
      },
      (error, key) => {
        if (error) reject(error);
        else resolve(key);
      }
    );
  });
}

async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const key = await deriveKey(password, salt);

  return `scrypt:${salt.toString("hex")}:${key.toString("hex")}`;
}

async function verifyPassword(
  password: string,
  storedHash: string
): Promise<boolean> {
  const match = /^scrypt:([a-f0-9]{32}):([a-f0-9]{128})$/i
    .exec(storedHash);

  if (!match) return false;

  const salt = Buffer.from(match[1]!, "hex");
  const expected = Buffer.from(match[2]!, "hex");
  const actual = await deriveKey(password, salt);

  return timingSafeEqual(expected, actual);
}

const dummyHash =
  `scrypt:${randomBytes(16).toString("hex")}:` +
  randomBytes(64).toString("hex");

// Register

authRouter.post("/register", authLimiter, async (req, res) => {
  const result = registerSchema.safeParse(req.body);

  if (!result.success) {
    res.status(400).json({
      error: "Invalid registration details"
    });
    return;
  }

  const { name, email, password } = result.data;

  try {
    const passwordHash = await hashPassword(password);

    const user = await prisma.user.create({
      data: { name, email, passwordHash },
      select: publicUser
    });

    res.status(201).json({
      message: "Registration successful",
      user
    });
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "P2002"
    ) {
      res.status(409).json({
        error: "Email already registered"
      });
      return;
    }

    res.status(500).json({
      error: "Registration failed"
    });
  }
});

// Login

authRouter.post("/login", authLimiter, async (req, res) => {
  const result = loginSchema.safeParse(req.body);

  if (!result.success) {
    res.status(400).json({
      error: "Invalid login details"
    });
    return;
  }

  const { email, password } = result.data;

  try {
    const user = await prisma.user.findUnique({
      where: { email }
    });

    const valid = await verifyPassword(
      password,
      user?.passwordHash ?? dummyHash
    );

    if (!user || !valid) {
      res.status(401).json({
        error: "Invalid email or password"
      });
      return;
    }

    const token = jwt.sign({ authVersion: user.authVersion }, JWT_SECRET, {
      algorithm: "HS256",
      subject: user.id,
      issuer: ISSUER,
      audience: AUDIENCE,
      expiresIn: "1h"
    });

    res.json({
      message: "Login successful",
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email
      }
    });
  } catch {
    res.status(500).json({
      error: "Login failed"
    });
  }
});

// Reusable authentication middleware

export const requireAuth: RequestHandler = async (req, res, next) => {
  res.setHeader("Cache-Control", "no-store");

  const authorization = req.headers.authorization;
  const match = /^Bearer (\S+)$/i.exec(authorization ?? "");

  if (!match) {
    res.status(401).json({
      error: "Authentication required"
    });
    return;
  }

  let userId: string;
  let tokenVersion: number;

  try {
    const decoded = jwt.verify(match[1]!, JWT_SECRET, {
      algorithms: ["HS256"],
      issuer: ISSUER,
      audience: AUDIENCE
    });

    if (
      typeof decoded === "string" ||
      typeof decoded.exp !== "number"
    ) {
      throw new Error("Invalid token");
    }

    userId = z.string().uuid().parse(decoded.sub);

    tokenVersion = z.number()
      .int()
      .min(0)
      .parse(decoded.authVersion);
  } catch {
    res.status(401).json({
      error: "Invalid or expired token"
    });
    return;
  }

  try {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, authVersion: true }
    });

    if (!user || user.authVersion !== tokenVersion) {
      res.status(401).json({
        error: "Session expired. Please sign in again."
      });
      return;
    }

    res.locals.authUserId = user.id;
    res.locals.authVersion = user.authVersion;
    next();
  } catch {
    res.status(503).json({
      error: "Authentication service unavailable"
    });
  }
};

// Authenticated profile

authRouter.get("/me", requireAuth, async (_req, res) => {
  try {
    const user = await prisma.user.findUnique({
      where: {
        id: res.locals.authUserId
      },
      select: publicUser
    });

    if (!user) {
      res.status(404).json({
        error: "User not found"
      });
      return;
    }

    res.json({ user });
  } catch {
    res.status(500).json({
      error: "Unable to retrieve profile"
    });
  }
});


// Update authenticated user profile

const profileUpdateSchema = z.object({
  name: z.string().trim().min(2).max(100)
}).strict();

authRouter.patch("/me", requireAuth, async (req, res) => {
  const result = profileUpdateSchema.safeParse(req.body);

  if (!result.success) {
    res.status(400).json({
      error: "Invalid profile details"
    });
    return;
  }

  try {
    const user = await prisma.user.update({
      where: {
        id: res.locals.authUserId
      },
      data: {
        name: result.data.name
      },
      select: publicUser
    });

    res.json({ user });
  } catch {
    res.status(500).json({
      error: "Unable to update profile"
    });
  }
});

// Change account password

const passwordChangeLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 8,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: "Too many password change attempts"
  }
});

const passwordChangeSchema = z.object({
  currentPassword: existingPasswordSchema,
  newPassword: newPasswordSchema
}).strict().refine(
  (input) => input.currentPassword !== input.newPassword,
  {
    message: "New password must be different",
    path: ["newPassword"]
  }
);

authRouter.post("/change-password",
  requireAuth,
  passwordChangeLimiter,
  async (req, res) => {
    const result = passwordChangeSchema.safeParse(req.body);

    if (!result.success) {
      res.status(400).json({
        error: "Invalid password details"
      });
      return;
    }

    const { currentPassword, newPassword } = result.data;

    try {
      const user = await prisma.user.findUnique({
        where: {
          id: res.locals.authUserId
        },
        select: {
          id: true,
          passwordHash: true,
          authVersion: true
        }
      });

      if (!user || user.authVersion !== res.locals.authVersion) {
        res.status(401).json({
          error: "Session expired"
        });
        return;
      }

      const valid = await verifyPassword(
        currentPassword,
        user.passwordHash
      );

      if (!valid) {
        res.status(403).json({
          error: "Current password is incorrect"
        });
        return;
      }

      const passwordHash = await hashPassword(newPassword);

      const updated = await prisma.user.updateMany({
        where: {
          id: user.id,
          authVersion: user.authVersion,
          passwordHash: user.passwordHash
        },
        data: {
          passwordHash,
          authVersion: {
            increment: 1
          }
        }
      });

      if (updated.count !== 1) {
        res.status(409).json({
          error: "Account changed. Please sign in again."
        });
        return;
      }

      res.status(204).send();
    } catch {
      res.status(500).json({
        error: "Unable to change password"
      });
    }
  }
);

// Account export and deletion

const accountActionLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 8,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: "Too many account requests"
  }
});

const accountPasswordSchema = z.object({
  currentPassword: existingPasswordSchema
}).strict();

const deleteAccountSchema = accountPasswordSchema.extend({
  confirmation: z.literal("DELETE")
}).strict();

// Export account data

authRouter.post("/export",
  requireAuth,
  accountActionLimiter,
  async (req, res) => {
    const result = accountPasswordSchema.safeParse(req.body);

    if (!result.success) {
      res.status(400).json({
        error: "Current password is required"
      });
      return;
    }

    try {
      const userId = res.locals.authUserId;
      const authVersion = res.locals.authVersion;

      const user = await prisma.user.findUnique({
        where: {
          id: userId,
          authVersion
        },
        select: {
          passwordHash: true
        }
      });

      if (!user) {
        res.status(401).json({
          error: "Session expired"
        });
        return;
      }

      const valid = await verifyPassword(
        result.data.currentPassword,
        user.passwordHash
      );

      if (!valid) {
        res.status(403).json({
          error: "Current password is incorrect"
        });
        return;
      }

      const account = await prisma.user.findUnique({
        where: {
          id: userId,
          authVersion
        },
        select: {
          id: true,
          name: true,
          email: true,
          createdAt: true,
          updatedAt: true,

          preferences: true,
          educationProgress: true,

          financeTransactions: true,
          financeBudgets: true,

          financeGoals: {
            include: {
              contributions: true
            }
          },

          riskAssessments: {
            include: {
              portfolioSimulations: true
            }
          }
        }
      });

      if (!account) {
        res.status(401).json({
          error: "Session expired"
        });
        return;
      }

      const exportData = {
        application: "FinWise AI",
        exportVersion: 1,
        exportedAt: new Date().toISOString(),
        account
      };

      const json = JSON.stringify(
        exportData,
        (_key, value) =>
          typeof value === "bigint"
            ? value.toString()
            : value,
        2
      );

      res.attachment("finwise-account-export.json");
      res.type("application/json");
      res.send(json);

    } catch {
      res.status(500).json({
        error: "Unable to export account data"
      });
    }
  }
);

// Permanently delete account

authRouter.post("/delete-account",
  requireAuth,
  accountActionLimiter,
  async (req, res) => {
    const result = deleteAccountSchema.safeParse(req.body);

    if (!result.success) {
      res.status(400).json({
        error: "Password and DELETE confirmation are required"
      });
      return;
    }

    try {
      const userId = res.locals.authUserId;
      const authVersion = res.locals.authVersion;

      const user = await prisma.user.findUnique({
        where: {
          id: userId,
          authVersion
        },
        select: {
          id: true,
          passwordHash: true,
          authVersion: true
        }
      });

      if (!user) {
        res.status(401).json({
          error: "Session expired"
        });
        return;
      }

      const valid = await verifyPassword(
        result.data.currentPassword,
        user.passwordHash
      );

      if (!valid) {
        res.status(403).json({
          error: "Current password is incorrect"
        });
        return;
      }

      const deleted = await prisma.user.deleteMany({
        where: {
          id: user.id,
          authVersion: user.authVersion,
          passwordHash: user.passwordHash
        }
      });

      if (deleted.count !== 1) {
        res.status(409).json({
          error: "Account changed. Please sign in again."
        });
        return;
      }

      res.status(204).send();

    } catch {
      res.status(500).json({
        error: "Unable to delete account"
      });
    }
  }
);

// Email verification

const verificationRequestLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  keyGenerator: (_req, res) =>
    String(res.locals.authUserId),
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: "Too many verification requests. Please try again later."
  }
});

const verificationConfirmLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  keyGenerator: (_req, res) =>
    String(res.locals.authUserId),
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: "Too many verification attempts. Please try again later."
  }
});

const verificationRequestSchema = z.object({}).strict();

const verificationConfirmSchema = z.object({
  token: z.string().trim().length(8).regex(/^[0-9]{8}$/)
}).strict();

authRouter.get("/email-verification/status",
  requireAuth,
  async (_req, res) => {
    try {
      const user = await prisma.user.findUnique({
        where: {
          id: res.locals.authUserId,
          authVersion: res.locals.authVersion
        },
        select: {
          emailVerifiedAt: true
        }
      });

      if (!user) {
        res.status(401).json({
          error: "Session expired"
        });
        return;
      }

      let deliveryAvailable = false;

      try {
        deliveryAvailable = loadEmailConfig() !== null;

        if (deliveryAvailable) {
          loadVerificationCodeSecret();
        }
      } catch {
        deliveryAvailable = false;
      }

      res.json({
        verified: user.emailVerifiedAt !== null,
        deliveryAvailable
      });
    } catch {
      res.status(503).json({
        error: "Unable to retrieve verification status"
      });
    }
  }
);

authRouter.post("/email-verification/request",
  requireAuth,
  verificationRequestLimiter,
  async (req, res) => {
    const result = verificationRequestSchema.safeParse(
      req.body === undefined ? {} : req.body
    );

    if (!result.success) {
      res.status(400).json({
        error: "Invalid verification request"
      });
      return;
    }

    try {
      const user = await prisma.user.findUnique({
        where: {
          id: res.locals.authUserId,
          authVersion: res.locals.authVersion
        },
        select: {
          id: true,
          email: true,
          authVersion: true,
          emailVerifiedAt: true
        }
      });

      if (!user) {
        res.status(401).json({
          error: "Session expired"
        });
        return;
      }

      if (user.emailVerifiedAt !== null) {
        res.status(409).json({
          error: "Email is already verified"
        });
        return;
      }

      const config = loadEmailConfig();

      if (!config) {
        res.status(503).json({
          error: "Email delivery is currently unavailable"
        });
        return;
      }

      const issued = await issueAccountActionToken(
        user,
        "EMAIL_VERIFICATION"
      );

      if (!issued) {
        res.status(429).json({
          error: "Please wait before requesting another verification code"
        });
        return;
      }

      const delivery = await sendAccountActionEmail(
        config,
        issued.email,
        "EMAIL_VERIFICATION",
        issued.token
      );

      if (!delivery.accepted) {
        res.status(503).json({
          error: "Unable to send verification email. Please try again later."
        });
        return;
      }

      res.status(202).json({
        message: "Verification email requested successfully"
      });
    } catch {
      res.status(503).json({
        error: "Email verification is currently unavailable"
      });
    }
  }
);

authRouter.post("/email-verification/confirm",
  requireAuth,
  verificationConfirmLimiter,
  async (req, res) => {
    const result = verificationConfirmSchema.safeParse(req.body);

    if (!result.success) {
      res.status(400).json({
        error: "Invalid verification code"
      });
      return;
    }

    try {
      const user = await prisma.user.findUnique({
        where: {
          id: res.locals.authUserId,
          authVersion: res.locals.authVersion
        },
        select: {
          id: true,
          email: true,
          authVersion: true
        }
      });

      if (!user) {
        res.status(401).json({
          error: "Session expired"
        });
        return;
      }

      const verified = await verifyAccountEmail(
        user,
        result.data.token
      );

      if (!verified) {
        res.status(400).json({
          error: "Invalid, expired or locked verification code. Request a new code if necessary."
        });
        return;
      }

      res.json({
        verified: true
      });
    } catch {
      res.status(503).json({
        error: "Unable to verify email"
      });
    }
  }
);

// Password recovery

const resetRequestSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(254),
}).strict();

const resetConfirmSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(254),
  token: z.string().trim().length(8).regex(/^[0-9]{8}$/),
  newPassword: newPasswordSchema,
  confirmPassword: newPasswordSchema,
}).strict().refine(
  (value) => value.newPassword === value.confirmPassword,
  { message: "Passwords do not match" },
);

const resetRequestMessage = {
  message:
    "If an eligible account exists, password recovery instructions will be sent to its verified email address.",
};

const resetRequestLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: "Too many recovery requests. Please try again later.",
  },
});

const resetEmailLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 3,
  keyGenerator: (_req, res) =>
    createHash("sha256")
      .update(String(res.locals.recoveryEmail))
      .digest("hex"),
  standardHeaders: false,
  legacyHeaders: false,
  handler: (_req, res) => {
    res.status(202).json(resetRequestMessage);
  },
});

const resetGlobalLimiter = rateLimit({
  windowMs: 24 * 60 * 60 * 1000,
  limit: 100,
  keyGenerator: () => "password-recovery-global",
  standardHeaders: false,
  legacyHeaders: false,
  message: {
    error: "Password recovery is temporarily unavailable.",
  },
});

const resetConfirmLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: "Too many reset attempts. Please try again later.",
  },
});

// A bounded in-process queue avoids making response timing
// depend directly on account lookup or provider delivery.

const recoveryQueue: (() => Promise<void>)[] = [];

const MAX_RECOVERY_QUEUE = 5;

let recoveryWorkerRunning = false;

function enqueueRecovery(task: () => Promise<void>): boolean {
  if (recoveryQueue.length >= MAX_RECOVERY_QUEUE) {
    return false;
  }

  recoveryQueue.push(task);

  if (!recoveryWorkerRunning) {
    recoveryWorkerRunning = true;

    setImmediate(() => {
      void processRecoveryQueue();
    });
  }

  return true;
}

async function processRecoveryQueue() {
  try {
    while (recoveryQueue.length > 0) {
      const task = recoveryQueue.shift();

      if (!task) continue;

      try {
        await task();
      } catch {
        console.warn("Password recovery processing failed.");
      }
    }
  } finally {
    recoveryWorkerRunning = false;
  }
}

authRouter.post(
  "/password-reset/request",
  resetRequestLimiter,
  (req, res, next) => {
    res.setHeader("Cache-Control", "no-store");

    const result = resetRequestSchema.safeParse(req.body);

    if (!result.success) {
      res.status(400).json({
        error: "Enter a valid email address",
      });
      return;
    }

    res.locals.recoveryEmail = result.data.email;

    next();
  },
  resetEmailLimiter,
  resetGlobalLimiter,
  (_req, res) => {
    try {
      const config = loadEmailConfig();

      if (!config) {
        res.status(503).json({
          error: "Password recovery is temporarily unavailable",
        });
        return;
      }

      loadVerificationCodeSecret();

      const email: string = res.locals.recoveryEmail;

      const accepted = enqueueRecovery(async () => {
        const user = await prisma.user.findUnique({
          where: { email },
          select: {
            id: true,
            email: true,
            authVersion: true,
            emailVerifiedAt: true,
          },
        });

        if (!user || user.emailVerifiedAt === null) {
          return;
        }

        const issued = await issueAccountActionToken(
          user,
          "PASSWORD_RESET",
        );

        if (!issued) {
          return;
        }

        const delivery = await sendAccountActionEmail(
          config,
          issued.email,
          "PASSWORD_RESET",
          issued.token,
        );

        if (!delivery.accepted) {
          console.warn("Password recovery email delivery failed.");
        }
      });

      if (!accepted) {
        res.status(503).json({
          error: "Password recovery is temporarily unavailable",
        });
        return;
      }

      res.status(202).json(resetRequestMessage);

    } catch {
      res.status(503).json({
        error: "Password recovery is temporarily unavailable",
      });
    }
  },
);

authRouter.post(
  "/password-reset/confirm",
  resetConfirmLimiter,
  async (req, res) => {
    res.setHeader("Cache-Control", "no-store");

    const result = resetConfirmSchema.safeParse(req.body);

    if (!result.success) {
      res.status(400).json({
        error: "Invalid password reset details",
      });
      return;
    }

    try {
      const { email, token, newPassword } = result.data;

      const reset = await resetAccountPassword(
        email,
        token,
        () => hashPassword(newPassword),
      );

      if (!reset) {
        res.status(400).json({
          error: "Invalid, expired or previously used recovery code",
        });
        return;
      }

      // Notification failures must not undo a completed reset.
      try {
        const config = loadEmailConfig();

        if (config) {
          const delivery = await sendPasswordChangedEmail(
            config,
            reset.email,
          );

          if (!delivery.accepted) {
            console.warn("Password change notification failed.");
          }
        }
      } catch {
        console.warn("Password change notification unavailable.");
      }

      res.json({
        message: "Password reset successful. Please sign in again.",
      });

    } catch {
      res.status(503).json({
        error: "Unable to reset password at this time",
      });
    }
  },
);
