import { createHash } from "node:crypto";
import { Router, type Response } from "express";
import { z } from "zod";
import { prisma } from "./db.js";
import { requireAuth } from "./auth.js";
import type { Prisma } from "./generated/prisma/client.js";

import {
  parseTransactionPageQuery,
  encodeTransactionCursor,
  escapeTransactionSearch,
  type TransactionPageQuery
} from "./transaction-pagination.js";

import type {
  FinanceTransaction,
  FinanceBudget,
  FinanceGoal,
  FinanceContribution
} from "./generated/prisma/client.js";

export const financeRouter = Router();

financeRouter.use(requireAuth);

const categories = [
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

const incomeCategories = new Set([
  "salary",
  "freelance",
  "gifts"
]);

const moneySchema = z.number()
  .int()
  .min(1)
  .max(100_000_000_000);

const dateSchema = z.string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((value) => {
    const date = new Date(`${value}T00:00:00.000Z`);

    return !Number.isNaN(date.getTime()) &&
      date.toISOString().slice(0, 10) === value;
  }, "Invalid date");

const transactionSchema = z.object({
  description: z.string().trim().min(1).max(200),
  amountPaise: moneySchema,
  currency: z.literal("INR"),
  type: z.enum(["income", "expense"]),
  category: z.enum(categories),
  date: dateSchema,
  note: z.string().trim().max(500).optional()
}).strict().refine(
  (input) => input.type === "income"
    ? incomeCategories.has(input.category)
    : !incomeCategories.has(input.category),
  {
    message: "Category does not match transaction type",
    path: ["category"]
  }
);

const idSchema = z.string().uuid();

function dateOnly(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function toPaiseNumber(amount: bigint): number {
  const number = Number(amount);

  if (!Number.isSafeInteger(number)) {
    throw new Error("Invalid stored monetary value");
  }

  return number;
}

function transactionDto(transaction: FinanceTransaction) {
  return {
    id: transaction.id,
    description: transaction.description,
    amountPaise: toPaiseNumber(transaction.amountPaise),
    currency: transaction.currency,
    type: transaction.type,
    category: transaction.category,
    date: dateOnly(transaction.date),
    note: transaction.note ?? undefined
  };
}

function budgetDto(budget: FinanceBudget) {
  return {
    id: budget.id,
    category: budget.category,
    limitPaise: toPaiseNumber(budget.limitPaise),
    currency: budget.currency
  };
}

function contributionDto(contribution: FinanceContribution) {
  return {
    id: contribution.id,
    amountPaise: toPaiseNumber(contribution.amountPaise),
    currency: contribution.currency,
    date: dateOnly(contribution.date)
  };
}

function goalDto(
  goal: FinanceGoal & {
    contributions: FinanceContribution[]
  }
) {
  return {
    id: goal.id,
    name: goal.name,
    targetAmountPaise: toPaiseNumber(goal.targetAmountPaise),
    savedAmountPaise: toPaiseNumber(goal.savedAmountPaise),
    currency: goal.currency,
    targetDate: dateOnly(goal.targetDate),
    createdAt: dateOnly(goal.createdAt),
    contributions: goal.contributions.map(contributionDto)
  };
}

function handleDatabaseError(error: unknown, res: Response) {
  if (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === "P2025"
  ) {
    res.status(404).json({
      error: "Record not found"
    });
    return;
  }

  res.status(500).json({
    error: "Financial operation failed"
  });
}

// Paginated transaction history

financeRouter.get("/transactions", async (req, res) => {
  res.setHeader("Cache-Control", "no-store");

  let query: TransactionPageQuery;

  try {
    query = parseTransactionPageQuery(req.query);
  } catch {
    res.status(400).json({
      error: "Invalid transaction query parameters"
    });

    return;
  }

  const userId: string = res.locals.authUserId;

  const where: Prisma.FinanceTransactionWhereInput = {
    userId
  };

  if (query.type) {
    where.type = query.type;
  }

  if (query.category) {
    where.category = query.category;
  }

  if (query.from || query.to) {
    where.date = {
      ...(query.from
        ? { gte: new Date(`${query.from}T00:00:00.000Z`) }
        : {}),

      ...(query.to
        ? { lte: new Date(`${query.to}T00:00:00.000Z`) }
        : {})
    };
  }

  if (query.q) {
    const search = escapeTransactionSearch(query.q);

    where.OR = [
      {
        description: {
          contains: search,
          mode: "insensitive"
        }
      },
      {
        note: {
          contains: search,
          mode: "insensitive"
        }
      }
    ];
  }

  let pageWhere: Prisma.FinanceTransactionWhereInput = where;

  // Select records strictly after the previous page's
  // final transaction in descending sort order.

  if (query.cursor) {
    const date = new Date(
      `${query.cursor.date}T00:00:00.000Z`
    );

    const createdAt = new Date(
      query.cursor.createdAt
    );

    pageWhere = {
      AND: [
        where,
        {
          OR: [
            {
              date: { lt: date }
            },
            {
              date,
              createdAt: { lt: createdAt }
            },
            {
              date,
              createdAt,
              id: { lt: query.cursor.id }
            }
          ]
        }
      ]
    };
  }

  try {
    const [records, totals, totalCount] =
      await prisma.$transaction(
        [
          prisma.financeTransaction.findMany({
            where: pageWhere,

            orderBy: [
              { date: "desc" },
              { createdAt: "desc" },
              { id: "desc" }
            ],

            take: query.limit + 1
          }),

          prisma.financeTransaction.groupBy({
            by: ["type"],
            where,

            _sum: {
              amountPaise: true
            },

            _count: {
              _all: true
            }
          }),

          prisma.financeTransaction.count({
            where: { userId }
          })
        ],
        {
          isolationLevel: "RepeatableRead"
        }
      );

    const hasMore = records.length > query.limit;

    const page = records.slice(0, query.limit);

    const last = page[page.length - 1];

    const nextCursor = hasMore && last
      ? encodeTransactionCursor({
          date: dateOnly(last.date),
          createdAt: last.createdAt.toISOString(),
          id: last.id
        })
      : null;

    const income = totals.find(
      (row) => row.type === "income"
    );

    const expenses = totals.find(
      (row) => row.type === "expense"
    );

    const matchingCount = totals.reduce(
      (sum, row) => sum + row._count._all,
      0
    );

    res.json({
      transactions: page.map(transactionDto),
      limit: query.limit,
      nextCursor,
      matchingCount,
      totalCount,

      totals: {
        incomePaise: toPaiseNumber(
          income?._sum.amountPaise ?? 0n
        ),

        expensePaise: toPaiseNumber(
          expenses?._sum.amountPaise ?? 0n
        ),

        currency: "INR"
      }
    });

  } catch (error) {
    handleDatabaseError(error, res);
  }
});

// Dashboard snapshot

financeRouter.get("/snapshot", async (_req, res) => {
  const userId = res.locals.authUserId;

  try {
    const [transactions, budgets, goals] = await Promise.all([
      prisma.financeTransaction.findMany({
        where: { userId },
        orderBy: [
          { date: "desc" },
          { createdAt: "desc" }
        ]
      }),

      prisma.financeBudget.findMany({
        where: { userId },
        orderBy: { category: "asc" }
      }),

      prisma.financeGoal.findMany({
        where: { userId },
        orderBy: { createdAt: "desc" },
        include: {
          contributions: {
            orderBy: { date: "desc" }
          }
        }
      })
    ]);

    res.json({
      transactions: transactions.map(transactionDto),
      budgets: budgets.map(budgetDto),
      goals: goals.map(goalDto)
    });
  } catch (error) {
    handleDatabaseError(error, res);
  }
});

// Bulk transaction import validation

const importTransactionSchema = transactionSchema.refine(
  (input) =>
    !input.date.startsWith("0000-") &&
    !/[\u0000-\u001f\u007f]/.test(input.description) &&
    !/[\u0000-\u001f\u007f]/.test(input.note ?? ""),
  {
    message: "Invalid transaction import fields"
  }
);

const transactionImportSchema = z.object({
  requestId: z.string().uuid(),
  transactions: z.array(importTransactionSchema).min(1).max(100)
}).strict();

// Atomic and retry-safe transaction import

financeRouter.post("/transactions/import", async (req, res) => {
  res.setHeader("Cache-Control", "no-store");

  const result = transactionImportSchema.safeParse(req.body);

  if (!result.success) {
    res.status(400).json({
      error: "Invalid transaction import details"
    });
    return;
  }

  const userId: string = res.locals.authUserId;
  const requestId = result.data.requestId.toLowerCase();

  const transactions = result.data.transactions.map((input) => ({
    description: input.description,
    amountPaise: input.amountPaise,
    currency: input.currency,
    type: input.type,
    category: input.category,
    date: input.date,
    note: input.note || null
  }));

  const payloadHash = createHash("sha256")
    .update(JSON.stringify(transactions))
    .digest("hex");

  try {
    const outcome = await prisma.$transaction(async (tx) => {

      // Reserve this request ID for the authenticated account.

      const reservation = await tx.financeImportBatch.createMany({
        data: [{
          userId,
          requestId,
          payloadHash,
          importedCount: transactions.length
        }],
        skipDuplicates: true
      });

      // An existing receipt means this request has already completed.

      if (reservation.count === 0) {
        const existing = await tx.financeImportBatch.findUniqueOrThrow({
          where: {
            userId_requestId: {
              userId,
              requestId
            }
          },
          select: {
            payloadHash: true,
            importedCount: true
          }
        });

        if (existing.payloadHash !== payloadHash) {
          return {
            conflict: true as const
          };
        }

        return {
          conflict: false as const,
          importedCount: existing.importedCount,
          replayed: true
        };
      }

      // Save all transactions together.

      const imported = await tx.financeTransaction.createMany({
        data: transactions.map((input) => ({
          userId,
          description: input.description,
          amountPaise: BigInt(input.amountPaise),
          currency: input.currency,
          type: input.type,
          category: input.category,
          date: new Date(`${input.date}T00:00:00.000Z`),
          note: input.note
        }))
      });

      if (imported.count !== transactions.length) {
        throw new Error("Incomplete transaction import");
      }

      return {
        conflict: false as const,
        importedCount: imported.count,
        replayed: false
      };

    }, {
      isolationLevel: "ReadCommitted"
    });

    if (outcome.conflict) {
      res.status(409).json({
        error: "Import request ID was already used with different data"
      });
      return;
    }

    res.status(outcome.replayed ? 200 : 201).json({
      requestId,
      importedCount: outcome.importedCount,
      replayed: outcome.replayed
    });

  } catch {
    res.status(500).json({
      error: "Transaction import failed. Please retry the same request."
    });
  }
});

// Create transaction

financeRouter.post("/transactions", async (req, res) => {
  const result = transactionSchema.safeParse(req.body);

  if (!result.success) {
    res.status(400).json({
      error: "Invalid transaction details"
    });
    return;
  }

  const input = result.data;

  try {
    const transaction = await prisma.financeTransaction.create({
      data: {
        userId: res.locals.authUserId,
        description: input.description,
        amountPaise: BigInt(input.amountPaise),
        currency: input.currency,
        type: input.type,
        category: input.category,
        date: new Date(`${input.date}T00:00:00.000Z`),
        note: input.note ?? null
      }
    });

    res.status(201).json(transactionDto(transaction));
  } catch (error) {
    handleDatabaseError(error, res);
  }
});

// Update transaction

financeRouter.put("/transactions/:id", async (req, res) => {
  const id = idSchema.safeParse(req.params.id);
  const result = transactionSchema.safeParse(req.body);

  if (!id.success || !result.success) {
    res.status(400).json({
      error: "Invalid transaction details"
    });
    return;
  }

  const input = result.data;

  try {
    const transaction = await prisma.financeTransaction.update({
      where: {
        id: id.data,
        userId: res.locals.authUserId
      },
      data: {
        description: input.description,
        amountPaise: BigInt(input.amountPaise),
        currency: input.currency,
        type: input.type,
        category: input.category,
        date: new Date(`${input.date}T00:00:00.000Z`),
        note: input.note ?? null
      }
    });

    res.json(transactionDto(transaction));
  } catch (error) {
    handleDatabaseError(error, res);
  }
});

// Delete transaction

financeRouter.delete("/transactions/:id", async (req, res) => {
  const id = idSchema.safeParse(req.params.id);

  if (!id.success) {
    res.status(400).json({
      error: "Invalid transaction ID"
    });
    return;
  }

  try {
    await prisma.financeTransaction.delete({
      where: {
        id: id.data,
        userId: res.locals.authUserId
      }
    });

    res.status(204).send();
  } catch (error) {
    handleDatabaseError(error, res);
  }
});

// Budget validation

const budgetSchema = z.object({
  category: z.enum(categories),
  limitPaise: moneySchema,
  currency: z.literal("INR")
}).strict().refine(
  (input) => !incomeCategories.has(input.category),
  {
    message: "Budgets require an expense category",
    path: ["category"]
  }
);

function handleBudgetError(error: unknown, res: Response) {
  if (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === "P2002"
  ) {
    res.status(409).json({
      error: "A budget already exists for this category"
    });
    return;
  }

  handleDatabaseError(error, res);
}

// Create budget

financeRouter.post("/budgets", async (req, res) => {
  const result = budgetSchema.safeParse(req.body);

  if (!result.success) {
    res.status(400).json({
      error: "Invalid budget details"
    });
    return;
  }

  const input = result.data;

  try {
    const budget = await prisma.financeBudget.create({
      data: {
        userId: res.locals.authUserId,
        category: input.category,
        limitPaise: BigInt(input.limitPaise),
        currency: input.currency
      }
    });

    res.status(201).json(budgetDto(budget));
  } catch (error) {
    handleBudgetError(error, res);
  }
});

// Update budget

financeRouter.put("/budgets/:id", async (req, res) => {
  const id = idSchema.safeParse(req.params.id);
  const result = budgetSchema.safeParse(req.body);

  if (!id.success || !result.success) {
    res.status(400).json({
      error: "Invalid budget details"
    });
    return;
  }

  const input = result.data;

  try {
    const budget = await prisma.financeBudget.update({
      where: {
        id: id.data,
        userId: res.locals.authUserId
      },
      data: {
        category: input.category,
        limitPaise: BigInt(input.limitPaise),
        currency: input.currency
      }
    });

    res.json(budgetDto(budget));
  } catch (error) {
    handleBudgetError(error, res);
  }
});

// Delete budget

financeRouter.delete("/budgets/:id", async (req, res) => {
  const id = idSchema.safeParse(req.params.id);

  if (!id.success) {
    res.status(400).json({
      error: "Invalid budget ID"
    });
    return;
  }

  try {
    await prisma.financeBudget.delete({
      where: {
        id: id.data,
        userId: res.locals.authUserId
      }
    });

    res.status(204).send();
  } catch (error) {
    handleDatabaseError(error, res);
  }
});


// Savings goal validation

const goalSchema = z.object({
  name: z.string().trim().min(1).max(100),
  targetAmountPaise: moneySchema,
  savedAmountPaise: z.number()
    .int()
    .min(0)
    .max(100_000_000_000),
  targetDate: dateSchema,
  currency: z.literal("INR")
}).strict();

const contributionSchema = z.object({
  amountPaise: moneySchema,
  date: dateSchema,
  currency: z.literal("INR")
}).strict();

const goalContributions = {
  contributions: {
    orderBy: { date: "desc" as const }
  }
};

// Create savings goal

financeRouter.post("/goals", async (req, res) => {
  const result = goalSchema.safeParse(req.body);

  if (!result.success) {
    res.status(400).json({
      error: "Invalid savings goal details"
    });
    return;
  }

  const input = result.data;

  try {
    const goal = await prisma.financeGoal.create({
      data: {
        userId: res.locals.authUserId,
        name: input.name,
        targetAmountPaise: BigInt(input.targetAmountPaise),
        savedAmountPaise: BigInt(input.savedAmountPaise),
        targetDate: new Date(`${input.targetDate}T00:00:00.000Z`),
        currency: input.currency
      },
      include: goalContributions
    });

    res.status(201).json(goalDto(goal));
  } catch (error) {
    handleDatabaseError(error, res);
  }
});

// Update savings goal

financeRouter.put("/goals/:id", async (req, res) => {
  const id = idSchema.safeParse(req.params.id);
  const result = goalSchema.safeParse(req.body);

  if (!id.success || !result.success) {
    res.status(400).json({
      error: "Invalid savings goal details"
    });
    return;
  }

  const input = result.data;

  try {
    const goal = await prisma.financeGoal.update({
      where: {
        id: id.data,
        userId: res.locals.authUserId
      },
      data: {
        name: input.name,
        targetAmountPaise: BigInt(input.targetAmountPaise),
        savedAmountPaise: BigInt(input.savedAmountPaise),
        targetDate: new Date(`${input.targetDate}T00:00:00.000Z`),
        currency: input.currency
      },
      include: goalContributions
    });

    res.json(goalDto(goal));
  } catch (error) {
    handleDatabaseError(error, res);
  }
});

// Delete savings goal

financeRouter.delete("/goals/:id", async (req, res) => {
  const id = idSchema.safeParse(req.params.id);

  if (!id.success) {
    res.status(400).json({
      error: "Invalid savings goal ID"
    });
    return;
  }

  try {
    await prisma.financeGoal.delete({
      where: {
        id: id.data,
        userId: res.locals.authUserId
      }
    });

    res.status(204).send();
  } catch (error) {
    handleDatabaseError(error, res);
  }
});

// Add savings contribution

financeRouter.post(
  "/goals/:id/contributions",
  async (req, res) => {
    const id = idSchema.safeParse(req.params.id);
    const result = contributionSchema.safeParse(req.body);

    if (!id.success || !result.success) {
      res.status(400).json({
        error: "Invalid contribution details"
      });
      return;
    }

    const input = result.data;
    const amount = BigInt(input.amountPaise);

    try {
      const contribution = await prisma.$transaction(
        async (tx) => {
          const goal = await tx.financeGoal.update({
            where: {
              id: id.data,
              userId: res.locals.authUserId,
              savedAmountPaise: {
                lte: 100_000_000_000n - amount
              }
            },
            data: {
              savedAmountPaise: {
                increment: amount
              }
            }
          });

          return tx.financeContribution.create({
            data: {
              goalId: goal.id,
              amountPaise: amount,
              date: new Date(`${input.date}T00:00:00.000Z`),
              currency: input.currency
            }
          });
        }
      );

      res.status(201).json(
        contributionDto(contribution)
      );
    } catch (error) {
      handleDatabaseError(error, res);
    }
  }
);
