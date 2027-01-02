import { prisma } from "./db.js";

import {
  type AccountTokenPurpose,
} from "./account-tokens.js";

import {
  createVerificationCode,
  createPasswordResetCode,
  hashPasswordResetCode,
  MAX_PASSWORD_RESET_ATTEMPTS,
  hashVerificationCode,
  isVerificationCode,
  verificationHashesMatch,
  MAX_VERIFICATION_ATTEMPTS,
} from "./verification-codes.js";

export const TOKEN_RESEND_COOLDOWN_MS = 60_000;

type AccountIdentity = {
  id: string;
  email: string;
  authVersion: number;
};

export async function issueAccountActionToken(
  identity: AccountIdentity,
  purpose: AccountTokenPurpose,
) {
  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw`
      SELECT "id"
      FROM "User"
      WHERE "id" = ${identity.id}::uuid
      FOR UPDATE
    `;

    const user = await tx.user.findUnique({
      where: { id: identity.id },
      select: {
        id: true,
        email: true,
        authVersion: true,
        emailVerifiedAt: true,
      },
    });

    if (
      !user ||
      user.email !== identity.email ||
      user.authVersion !== identity.authVersion
    ) {
      return null;
    }

    if (
      purpose === "EMAIL_VERIFICATION" &&
      user.emailVerifiedAt !== null
    ) {
      return null;
    }

    if (
      purpose === "PASSWORD_RESET" &&
      user.emailVerifiedAt === null
    ) {
      return null;
    }

    const now = new Date();

    const previous = await tx.accountActionToken.findUnique({
      where: {
        userId_purpose: {
          userId: user.id,
          purpose,
        },
      },
    });

    if (
      previous &&
      previous.expiresAt > now &&
      now.getTime() - previous.issuedAt.getTime() <
        TOKEN_RESEND_COOLDOWN_MS
    ) {
      return null;
    }

    let generated = purpose === "EMAIL_VERIFICATION"
      ? createVerificationCode(user, now)
      : createPasswordResetCode(user, now);

    while (previous?.tokenHash === generated.tokenHash) {
      generated = purpose === "EMAIL_VERIFICATION"
        ? createVerificationCode(user, now)
        : createPasswordResetCode(user, now);
    }

    const values = {
      tokenHash: generated.tokenHash,
      email: user.email,
      authVersion: user.authVersion,
      issuedAt: now,
      expiresAt: generated.expiresAt,
      failedAttempts: 0,
    };

    await tx.accountActionToken.upsert({
      where: {
        userId_purpose: {
          userId: user.id,
          purpose,
        },
      },
      create: {
        userId: user.id,
        purpose,
        ...values,
      },
      update: values,
    });

    // Internal email delivery only.
    // Never expose this token in an API response.
    return {
      email: user.email,
      token: generated.token,
      expiresAt: generated.expiresAt,
      failedAttempts: 0,
    };
  }, {
    isolationLevel: "ReadCommitted",
  });
}

export async function verifyAccountEmail(
  identity: AccountIdentity,
  token: unknown,
): Promise<boolean> {
  if (!isVerificationCode(token)) {
    return false;
  }

  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw`
      SELECT "id"
      FROM "User"
      WHERE "id" = ${identity.id}::uuid
      FOR UPDATE
    `;

    const user = await tx.user.findUnique({
      where: { id: identity.id },
      select: {
        id: true,
        email: true,
        authVersion: true,
        emailVerifiedAt: true,
      },
    });

    if (
      !user ||
      user.email !== identity.email ||
      user.authVersion !== identity.authVersion ||
      user.emailVerifiedAt !== null
    ) {
      return false;
    }

    const stored = await tx.accountActionToken.findUnique({
      where: {
        userId_purpose: {
          userId: user.id,
          purpose: "EMAIL_VERIFICATION",
        },
      },
    });

    const now = new Date();

    if (
      !stored ||
      stored.email !== user.email ||
      stored.authVersion !== user.authVersion ||
      stored.expiresAt <= now ||
      stored.failedAttempts >= MAX_VERIFICATION_ATTEMPTS
    ) {
      return false;
    }

    const tokenHash = hashVerificationCode(token, user);

    if (
      !tokenHash ||
      !verificationHashesMatch(
        stored.tokenHash,
        tokenHash,
      )
    ) {
      await tx.accountActionToken.updateMany({
        where: {
          id: stored.id,
          tokenHash: stored.tokenHash,
          failedAttempts: {
            lt: MAX_VERIFICATION_ATTEMPTS,
          },
        },
        data: {
          failedAttempts: {
            increment: 1,
          },
        },
      });

      return false;
    }

    const consumed = await tx.accountActionToken.deleteMany({
      where: {
        id: stored.id,
        tokenHash,
        purpose: "EMAIL_VERIFICATION",
        expiresAt: { gt: now },
        failedAttempts: {
          lt: MAX_VERIFICATION_ATTEMPTS,
        },
      },
    });

    if (consumed.count !== 1) {
      return false;
    }

    await tx.user.update({
      where: { id: user.id },
      data: { emailVerifiedAt: now },
    });

    return true;
  }, {
    isolationLevel: "ReadCommitted",
  });
}

export async function resetAccountPassword(
  email: string,
  token: unknown,
  createPasswordHash: () => Promise<string>,
): Promise<{ email: string } | null> {
  if (!isVerificationCode(token)) {
    return null;
  }

  const normalizedEmail = email.trim().toLowerCase();

  const candidate = await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`
      SELECT "id"
      FROM "User"
      WHERE "email" = ${normalizedEmail}
      FOR UPDATE
    `;

    const user = await tx.user.findUnique({
      where: { email: normalizedEmail },
      select: {
        id: true,
        email: true,
        authVersion: true,
        emailVerifiedAt: true,
      },
    });

    if (!user || user.emailVerifiedAt === null) {
      return null;
    }

    const stored = await tx.accountActionToken.findUnique({
      where: {
        userId_purpose: {
          userId: user.id,
          purpose: "PASSWORD_RESET",
        },
      },
    });

    if (
      !stored ||
      stored.email !== user.email ||
      stored.authVersion !== user.authVersion ||
      stored.expiresAt <= new Date() ||
      stored.failedAttempts >= MAX_PASSWORD_RESET_ATTEMPTS
    ) {
      return null;
    }

    const tokenHash = hashPasswordResetCode(token, user);

    if (
      !tokenHash ||
      !verificationHashesMatch(stored.tokenHash, tokenHash)
    ) {
      await tx.accountActionToken.updateMany({
        where: {
          id: stored.id,
          tokenHash: stored.tokenHash,
          failedAttempts: {
            lt: MAX_PASSWORD_RESET_ATTEMPTS,
          },
        },
        data: {
          failedAttempts: { increment: 1 },
        },
      });

      return null;
    }

    return {
      userId: user.id,
      tokenId: stored.id,
      tokenHash,
      issuedAt: stored.issuedAt,
      authVersion: user.authVersion,
    };

  }, {
    isolationLevel: "ReadCommitted",
  });

  if (!candidate) {
    return null;
  }

  // Hash the password without holding a database lock.
  const passwordHash = await createPasswordHash();

  if (!/^scrypt:[a-f0-9]{32}:[a-f0-9]{128}$/i.test(passwordHash)) {
    throw new Error("Invalid password hash.");
  }

  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw`
      SELECT "id"
      FROM "User"
      WHERE "id" = ${candidate.userId}::uuid
      FOR UPDATE
    `;

    const user = await tx.user.findUnique({
      where: { id: candidate.userId },
      select: {
        id: true,
        email: true,
        authVersion: true,
        emailVerifiedAt: true,
      },
    });

    if (
      !user ||
      user.email !== normalizedEmail ||
      user.emailVerifiedAt === null ||
      user.authVersion !== candidate.authVersion
    ) {
      return null;
    }

    const stored = await tx.accountActionToken.findUnique({
      where: {
        userId_purpose: {
          userId: user.id,
          purpose: "PASSWORD_RESET",
        },
      },
    });

    const now = new Date();

    if (
      !stored ||
      stored.id !== candidate.tokenId ||
      stored.tokenHash !== candidate.tokenHash ||
      stored.issuedAt.getTime() !== candidate.issuedAt.getTime() ||
      stored.email !== user.email ||
      stored.authVersion !== user.authVersion ||
      stored.expiresAt <= now ||
      stored.failedAttempts >= MAX_PASSWORD_RESET_ATTEMPTS
    ) {
      return null;
    }

    const consumed = await tx.accountActionToken.deleteMany({
      where: {
        id: stored.id,
        tokenHash: candidate.tokenHash,
        purpose: "PASSWORD_RESET",
        issuedAt: candidate.issuedAt,
        expiresAt: { gt: now },
        failedAttempts: {
          lt: MAX_PASSWORD_RESET_ATTEMPTS,
        },
      },
    });

    if (consumed.count !== 1) {
      return null;
    }

    await tx.user.update({
      where: { id: user.id },
      data: {
        passwordHash,
        authVersion: { increment: 1 },
      },
    });

    await tx.accountActionToken.deleteMany({
      where: { userId: user.id },
    });

    return { email: user.email };

  }, {
    isolationLevel: "ReadCommitted",
  });
}
