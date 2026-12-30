import test from "node:test";
import assert from "node:assert/strict";

import {
  calculateRiskScore,
  riskAssessmentSchema,
  questionnaire,
  QUESTIONNAIRE_VERSION
} from "../src/risk-engine.js";

function answers(tolerance: number, capacity: number) {
  return {
    lossReaction: tolerance,
    volatilityComfort: tolerance,
    uncertaintyComfort: tolerance,
    investmentHorizon: capacity,
    emergencySavings: capacity,
    incomeStability: capacity
  };
}

test("questionnaire contains six unique questions", () => {
  assert.equal(QUESTIONNAIRE_VERSION, 1);
  assert.equal(questionnaire.length, 6);

  const ids = questionnaire.map((question) => question.id);

  assert.equal(new Set(ids).size, 6);

  for (const question of questionnaire) {
    assert.equal(question.options.length, 4);
  }
});

test("minimum answers produce conservative risk", () => {
  assert.deepEqual(
    calculateRiskScore(answers(0, 0)),
    {
      toleranceScore: 0,
      capacityScore: 0,
      riskScore: 0,
      riskLevel: "CONSERVATIVE"
    }
  );
});

test("moderate answers produce moderate risk", () => {
  assert.deepEqual(
    calculateRiskScore({
      ...answers(2, 2),
      incomeStability: 1
    }),
    {
      toleranceScore: 67,
      capacityScore: 56,
      riskScore: 56,
      riskLevel: "MODERATE"
    }
  );
});

test("maximum answers produce aggressive risk", () => {
  assert.deepEqual(
    calculateRiskScore(answers(3, 3)),
    {
      toleranceScore: 100,
      capacityScore: 100,
      riskScore: 100,
      riskLevel: "AGGRESSIVE"
    }
  );
});

test("low financial capacity limits overall risk", () => {
  const result = calculateRiskScore(answers(3, 1));

  assert.equal(result.toleranceScore, 100);
  assert.equal(result.capacityScore, 33);
  assert.equal(result.riskScore, 33);
  assert.equal(result.riskLevel, "CONSERVATIVE");
});

test("low risk tolerance limits overall risk", () => {
  const result = calculateRiskScore(answers(1, 3));

  assert.equal(result.riskScore, 33);
  assert.equal(result.riskLevel, "CONSERVATIVE");
});

test("valid assessment is accepted", () => {
  const result = riskAssessmentSchema.safeParse({
    questionnaireVersion: 1,
    answers: answers(2, 2)
  });

  assert.equal(result.success, true);
});

test("invalid assessment answers are rejected", () => {
  for (const invalid of [-1, 4, 99, 1.5, "2", null]) {
    const result = riskAssessmentSchema.safeParse({
      questionnaireVersion: 1,
      answers: {
        ...answers(2, 2),
        lossReaction: invalid
      }
    });

    assert.equal(result.success, false);
  }
});

test("unsupported questionnaire version is rejected", () => {
  const result = riskAssessmentSchema.safeParse({
    questionnaireVersion: 2,
    answers: answers(2, 2)
  });

  assert.equal(result.success, false);
});

test("unexpected answer fields are rejected", () => {
  const result = riskAssessmentSchema.safeParse({
    questionnaireVersion: 1,
    answers: {
      ...answers(2, 2),
      unexpectedField: 3
    }
  });

  assert.equal(result.success, false);
});

test("all 4096 possible answer combinations remain valid", () => {
  for (let i = 0; i < 4096; i++) {
    const input = {
      lossReaction: i & 3,
      volatilityComfort: (i >> 2) & 3,
      uncertaintyComfort: (i >> 4) & 3,
      investmentHorizon: (i >> 6) & 3,
      emergencySavings: (i >> 8) & 3,
      incomeStability: (i >> 10) & 3
    };

    const result = calculateRiskScore(input);

    assert.ok(Number.isInteger(result.riskScore));
    assert.ok(result.riskScore >= 0);
    assert.ok(result.riskScore <= 100);

    assert.equal(
      result.riskScore,
      Math.min(result.toleranceScore, result.capacityScore)
    );

    const expectedLevel =
      result.riskScore <= 33
        ? "CONSERVATIVE"
        : result.riskScore <= 66
          ? "MODERATE"
          : "AGGRESSIVE";

    assert.equal(result.riskLevel, expectedLevel);
  }
});