import { z } from "zod";

export const QUESTIONNAIRE_VERSION = 1;

export const questionnaire = [
  {
    id: "lossReaction",
    category: "tolerance",
    question: "How would you feel if your investments temporarily fell in value?",
    options: [
      "Very uncomfortable",
      "Somewhat uncomfortable",
      "Somewhat comfortable",
      "Very comfortable"
    ]
  },
  {
    id: "volatilityComfort",
    category: "tolerance",
    question: "How comfortable are you with fluctuations in investment value?",
    options: [
      "Not comfortable",
      "Slightly comfortable",
      "Moderately comfortable",
      "Very comfortable"
    ]
  },
  {
    id: "uncertaintyComfort",
    category: "tolerance",
    question: "How comfortable are you with uncertain investment outcomes?",
    options: [
      "Not comfortable",
      "Slightly comfortable",
      "Moderately comfortable",
      "Very comfortable"
    ]
  },
  {
    id: "investmentHorizon",
    category: "capacity",
    question: "When do you expect to need the invested money?",
    options: [
      "Less than 1 year",
      "1 to 3 years",
      "3 to 7 years",
      "More than 7 years"
    ]
  },
  {
    id: "emergencySavings",
    category: "capacity",
    question: "How many months of essential expenses do your emergency savings cover?",
    options: [
      "Less than 1 month",
      "1 to 3 months",
      "3 to 6 months",
      "More than 6 months"
    ]
  },
  {
    id: "incomeStability",
    category: "capacity",
    question: "How stable is your current income?",
    options: [
      "Highly uncertain",
      "Somewhat uncertain",
      "Mostly stable",
      "Very stable"
    ]
  }
] as const;

const answer = z.number().int().min(0).max(3);

export const riskAssessmentSchema = z.object({
  questionnaireVersion: z.literal(QUESTIONNAIRE_VERSION),
  answers: z.object({
    lossReaction: answer,
    volatilityComfort: answer,
    uncertaintyComfort: answer,
    investmentHorizon: answer,
    emergencySavings: answer,
    incomeStability: answer
  }).strict()
}).strict();

type RiskAnswers =
  z.infer<typeof riskAssessmentSchema>["answers"];

export function calculateRiskScore(answers: RiskAnswers) {
  const toleranceTotal =
    answers.lossReaction +
    answers.volatilityComfort +
    answers.uncertaintyComfort;

  const capacityTotal =
    answers.investmentHorizon +
    answers.emergencySavings +
    answers.incomeStability;

  const toleranceScore =
    Math.round((toleranceTotal / 9) * 100);

  const capacityScore =
    Math.round((capacityTotal / 9) * 100);

  const riskScore = Math.min(
    toleranceScore,
    capacityScore
  );

  const riskLevel: "CONSERVATIVE" | "MODERATE" | "AGGRESSIVE" =
    riskScore <= 33
      ? "CONSERVATIVE"
      : riskScore <= 66
        ? "MODERATE"
        : "AGGRESSIVE";

  return {
    toleranceScore,
    capacityScore,
    riskScore,
    riskLevel
  };
}