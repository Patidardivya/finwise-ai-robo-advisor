import {
  createHmac,
  randomInt,
  timingSafeEqual,
} from "node:crypto";

export const VERIFICATION_CODE_TTL_MS = 10 * 60 * 1000;

export const MAX_VERIFICATION_ATTEMPTS = 5;

type VerificationIdentity = {
  id: string;
  email: string;
  authVersion: number;
};

export function loadVerificationCodeSecret(
  env: NodeJS.ProcessEnv = process.env,
): string {
  const secret = env.ACCOUNT_CODE_SECRET ?? "";

  if (!/^[a-fA-F0-9]{64}$/.test(secret)) {
    throw new Error("Invalid verification code secret.");
  }

  return secret;
}

export function isVerificationCode(
  code: unknown,
): code is string {
  return (
    typeof code === "string" &&
    code.length === 8 &&
    /^[0-9]{8}$/.test(code)
  );
}

export function hashVerificationCode(
  code: unknown,
  identity: VerificationIdentity,
  secret: string = loadVerificationCodeSecret(),
): string | null {
  if (!isVerificationCode(code)) {
    return null;
  }

  if (!/^[a-fA-F0-9]{64}$/.test(secret)) {
    throw new Error("Invalid verification code secret.");
  }

  return createHmac(
    "sha256",
    Buffer.from(secret, "hex"),
  )
    .update(JSON.stringify([
      "finwise-email-verification-v1",
      identity.id,
      identity.email,
      identity.authVersion,
      code,
    ]))
    .digest("hex");
}

export function createVerificationCode(
  identity: VerificationIdentity,
  now: Date = new Date(),
  secret: string = loadVerificationCodeSecret(),
) {
  if (!Number.isFinite(now.getTime())) {
    throw new Error("Invalid verification code timestamp.");
  }

  const code = randomInt(100_000_000)
    .toString()
    .padStart(8, "0");

  const tokenHash = hashVerificationCode(
    code,
    identity,
    secret,
  );

  if (!tokenHash) {
    throw new Error("Verification code generation failed.");
  }

  return {
    token: code,
    tokenHash,
    expiresAt: new Date(
      now.getTime() + VERIFICATION_CODE_TTL_MS,
    ),
  };
}

export function verificationHashesMatch(
  expected: string,
  actual: string,
): boolean {
  if (
    !/^[a-f0-9]{64}$/.test(expected) ||
    !/^[a-f0-9]{64}$/.test(actual)
  ) {
    return false;
  }

  return timingSafeEqual(
    Buffer.from(expected, "hex"),
    Buffer.from(actual, "hex"),
  );
}

export const PASSWORD_RESET_CODE_TTL_MS = 10 * 60 * 1000;

export const MAX_PASSWORD_RESET_ATTEMPTS = 5;

export function hashPasswordResetCode(
  code: unknown,
  identity: VerificationIdentity,
  secret: string = loadVerificationCodeSecret(),
): string | null {
  if (!isVerificationCode(code)) {
    return null;
  }

  if (!/^[a-fA-F0-9]{64}$/.test(secret)) {
    throw new Error("Invalid recovery code secret.");
  }

  return createHmac(
    "sha256",
    Buffer.from(secret, "hex"),
  )
    .update(JSON.stringify([
      "finwise-password-reset-v1",
      identity.id,
      identity.email,
      identity.authVersion,
      code,
    ]))
    .digest("hex");
}

export function createPasswordResetCode(
  identity: VerificationIdentity,
  now: Date = new Date(),
  secret: string = loadVerificationCodeSecret(),
) {
  if (!Number.isFinite(now.getTime())) {
    throw new Error("Invalid recovery code timestamp.");
  }

  const code = randomInt(100_000_000)
    .toString()
    .padStart(8, "0");

  const tokenHash = hashPasswordResetCode(
    code,
    identity,
    secret,
  );

  if (!tokenHash) {
    throw new Error("Recovery code generation failed.");
  }

  return {
    token: code,
    tokenHash,
    expiresAt: new Date(
      now.getTime() + PASSWORD_RESET_CODE_TTL_MS,
    ),
  };
}
