export const EMAIL_WINDOW_MS = 24 * 60 * 60 * 1000;

export const MAX_EMAIL_DELIVERIES = 200;

export const MAX_VERIFICATION_DELIVERIES = 150;

export type EmailDeliveryKind =
  | "EMAIL_VERIFICATION"
  | "PASSWORD_RESET"
  | "PASSWORD_CHANGED";

export function createEmailBudget(
  now: () => number = Date.now,
) {
  let attempts: {
    timestamp: number;
    kind: EmailDeliveryKind;
  }[] = [];

  return {
    reserve(kind: EmailDeliveryKind): boolean {
      const timestamp = now();

      attempts = attempts.filter(
        (attempt) =>
          timestamp - attempt.timestamp < EMAIL_WINDOW_MS,
      );

      if (attempts.length >= MAX_EMAIL_DELIVERIES) {
        return false;
      }

      if (
        kind === "EMAIL_VERIFICATION" &&
        attempts.filter(
          (attempt) =>
            attempt.kind === "EMAIL_VERIFICATION",
        ).length >= MAX_VERIFICATION_DELIVERIES
      ) {
        return false;
      }

      attempts.push({
        timestamp,
        kind,
      });

      return true;
    },
  };
}

export const emailDeliveryBudget = createEmailBudget();
