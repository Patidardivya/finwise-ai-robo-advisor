import { z } from "zod";
import {
  emailDeliveryBudget,
  type EmailDeliveryKind,
} from "./email-budget.js";
import { isVerificationCode } from "./verification-codes.js";

import {
  type AccountTokenPurpose,
} from "./account-tokens.js";

const BREVO_ENDPOINT =
  "https://api.brevo.com/v3/smtp/email";

const PUBLIC_ORIGIN =
  "https://finwise-ai-robo-advisor.onrender.com";

const emailSchema = z.string().email().max(254);

export type EmailConfig = {
  apiKey: string;
  senderEmail: string;
};

export type EmailDeliveryResult =
  | { accepted: true }
  | {
      accepted: false;
      reason: "provider_error" | "connection_error" | "quota_exhausted";
      status?: number;
    };

export function loadEmailConfig(
  env: NodeJS.ProcessEnv = process.env,
): EmailConfig | null {
  if (env.FINWISE_EMAIL_ENABLED !== "1") {
    return null;
  }

  const apiKey = env.BREVO_API_KEY?.trim() ?? "";
  const senderEmail = env.BREVO_SENDER_EMAIL?.trim() ?? "";

  if (
    apiKey.length < 30 ||
    /\s/.test(apiKey) ||
    !emailSchema.safeParse(senderEmail).success
  ) {
    throw new Error("Invalid email service configuration.");
  }

  return {
    apiKey,
    senderEmail,
  };
}

export function buildAccountEmail(
  purpose: AccountTokenPurpose,
  token: string,
) {
  if (!isVerificationCode(token)) {
    throw new Error("Invalid account action token.");
  }

  if (purpose === "EMAIL_VERIFICATION") {
    return {
      subject: "FinWise AI - Verify your email",
      textContent: [
        "Hello,",
        "",
        "You requested email verification for FinWise AI.",
        "",
        "Your 8-digit verification code:",
        token,
        "",
        "This code expires in 10 minutes.",
        "",
        `Open FinWise AI: ${PUBLIC_ORIGIN}`,
        "Sign in and enter the code in your account settings.",
        "",
        "Do not share this code with anyone.",
        "If you did not request verification, ignore this email.",
        "",
        "FinWise AI",
      ].join("\n"),
    };
  }

  if (purpose === "PASSWORD_RESET") {
    return {
      subject: "FinWise AI - Reset your password",
      textContent: [
        "Hello,",
        "",
        "A password reset was requested for your FinWise AI account.",
        "",
        "Your 8-digit password recovery code:",
        token,
        "",
        "This code expires in 10 minutes.",
        "",
        `Open FinWise AI: ${PUBLIC_ORIGIN}`,
        "Select Forgot password and follow the reset instructions.",
        "",
        "Your password remains unchanged until you complete the reset.",
        "Do not share this code with anyone.",
        "",
        "If you did not request a reset, ignore this email.",
        "",
        "FinWise AI",
      ].join("\n"),
    };
  }

  throw new Error("Unsupported email purpose.");
}

export async function sendAccountActionEmail(
  config: EmailConfig,
  recipient: string,
  purpose: AccountTokenPurpose,
  token: string,
  transport: typeof fetch = fetch,
  budget = emailDeliveryBudget,
): Promise<EmailDeliveryResult> {
  const message = buildAccountEmail(purpose, token);

  return sendEmail(config, recipient, message, transport, purpose, budget);
}

export async function sendPasswordChangedEmail(
  config: EmailConfig,
  recipient: string,
  transport: typeof fetch = fetch,
  budget = emailDeliveryBudget,
): Promise<EmailDeliveryResult> {
  return sendEmail(
    config,
    recipient,
    {
      subject: "FinWise AI - Password changed",
      textContent: [
        "Hello,",
        "",
        "Your FinWise AI account password was successfully reset.",
        "",
        "Previous authenticated sessions have been invalidated.",
        "",
        "If you did not make this change, secure your email account and recover your FinWise AI account immediately.",
        "",
        `Open FinWise AI: ${PUBLIC_ORIGIN}`,
        "",
        "FinWise AI",
      ].join("\n"),
    },
    transport,
    "PASSWORD_CHANGED",
    budget,
  );
}

async function sendEmail(
  config: EmailConfig,
  recipient: string,
  message: { subject: string; textContent: string },
  transport: typeof fetch,
  kind: EmailDeliveryKind,
  budget: typeof emailDeliveryBudget,
): Promise<EmailDeliveryResult> {
  if (!emailSchema.safeParse(recipient).success) {
    throw new Error("Invalid email recipient.");
  }

  if (!budget.reserve(kind)) {
    return {
      accepted: false,
      reason: "quota_exhausted",
    };
  }

  try {
    const response = await transport(BREVO_ENDPOINT, {
      method: "POST",
      redirect: "error",
      signal: AbortSignal.timeout(10000),
      headers: {
        "api-key": config.apiKey,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        sender: {
          name: "FinWise AI",
          email: config.senderEmail,
        },
        to: [{ email: recipient }],
        subject: message.subject,
        textContent: message.textContent,
      }),
    });

    await response.body?.cancel().catch(() => {});

    if (response.status !== 201) {
      return {
        accepted: false,
        reason: "provider_error",
        status: response.status,
      };
    }

    return { accepted: true };
  } catch {
    return {
      accepted: false,
      reason: "connection_error",
    };
  }
}
