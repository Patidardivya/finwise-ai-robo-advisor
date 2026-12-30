import "dotenv/config";
import { Router, type RequestHandler } from "express";
import { rateLimit } from "express-rate-limit";
import jwt from "jsonwebtoken";
import { z } from "zod";
import {
  randomBytes,
  scrypt,
  timingSafeEqual
} from "node:crypto";
import { prisma } from "./db.js";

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

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(254),
  password: z.string().min(1).max(128)
});

const registerSchema = loginSchema.extend({
  name: z.string().trim().min(2).max(100),
  password: z.string().min(8).max(15)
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

    const token = jwt.sign({}, JWT_SECRET, {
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
  } catch {
    res.status(401).json({
      error: "Invalid or expired token"
    });
    return;
  }

  try {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true }
    });

    if (!user) {
      res.status(401).json({
        error: "Authentication failed"
      });
      return;
    }

    res.locals.authUserId = user.id;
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
