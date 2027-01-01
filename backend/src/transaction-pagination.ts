import { z } from "zod";

export const DEFAULT_TRANSACTION_LIMIT = 25;
export const MAX_TRANSACTION_LIMIT = 100;

export const TRANSACTION_CATEGORIES = [
  "salary",
  "freelance",
  "gifts",
  "housing",
  "groceries",
  "dining",
  "transport",
  "utilities",
  "health",
  "entertainment",
  "shopping",
  "education",
  "other"
] as const;

const dateSchema = z.string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((value) => {
    if (value.startsWith("0000-")) return false;

    const date = new Date(`${value}T00:00:00.000Z`);

    return (
      Number.isFinite(date.getTime()) &&
      date.toISOString().slice(0, 10) === value
    );
  }, "Invalid calendar date");

const timestampSchema = z.string()
  .refine((value) => {
    const date = new Date(value);

    return (
      Number.isFinite(date.getTime()) &&
      date.toISOString() === value
    );
  }, "Invalid timestamp");

const cursorSchema = z.object({
  date: dateSchema,
  createdAt: timestampSchema,
  id: z.string().uuid()
}).strict();

export type TransactionCursor = z.infer<typeof cursorSchema>;

export function encodeTransactionCursor(
  cursor: TransactionCursor
): string {
  const validated = cursorSchema.parse(cursor);

  return Buffer.from(
    JSON.stringify(validated),
    "utf8"
  ).toString("base64url");
}

export function decodeTransactionCursor(
  token: string
): TransactionCursor {
  if (
    token.length === 0 ||
    token.length > 512 ||
    !/^[A-Za-z0-9_-]+$/.test(token)
  ) {
    throw new Error("Invalid transaction cursor");
  }

  try {
    const bytes = Buffer.from(token, "base64url");

    if (bytes.toString("base64url") !== token) {
      throw new Error("Invalid cursor encoding");
    }

    return cursorSchema.parse(
      JSON.parse(bytes.toString("utf8"))
    );
  } catch {
    throw new Error("Invalid transaction cursor");
  }
}

const limitSchema = z.string()
  .regex(/^[1-9]\d{0,2}$/)
  .optional()
  .transform((value) =>
    value === undefined
      ? DEFAULT_TRANSACTION_LIMIT
      : Number(value)
  )
  .refine(
    (value) => value <= MAX_TRANSACTION_LIMIT,
    "Transaction page size exceeds the maximum"
  );

const querySchema = z.object({
  limit: limitSchema,

  cursor: z.string()
    .min(1)
    .max(512)
    .optional(),

  q: z.string()
    .max(100)
    .refine(
      (value) => !/[\u0000-\u001f\u007f]/.test(value),
      "Invalid search characters"
    )
    .trim()
    .optional(),

  type: z.enum([
    "income",
    "expense"
  ]).optional(),

  category: z.enum(
    TRANSACTION_CATEGORIES
  ).optional(),

  from: dateSchema.optional(),

  to: dateSchema.optional()
}).strict().refine(
  (input) =>
    !input.from ||
    !input.to ||
    input.from <= input.to,
  {
    message: "Start date must not be after the end date",
    path: ["from"]
  }
);

export function parseTransactionPageQuery(
  input: unknown
) {
  const query = querySchema.parse(input);

  return {
    ...query,
    q: query.q || undefined,
    cursor: query.cursor
      ? decodeTransactionCursor(query.cursor)
      : undefined
  };
}

export type TransactionPageQuery =
  ReturnType<typeof parseTransactionPageQuery>;

// Treat wildcard characters as literal search text.
export function escapeTransactionSearch(
  value: string
): string {
  return value.replace(/[\\%_]/g, "\\$&");
}
