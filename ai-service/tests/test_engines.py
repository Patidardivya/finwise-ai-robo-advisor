import unittest

from pydantic import ValidationError

from app.portfolio import (
    PortfolioRequest,
    simulate_portfolio,
)

from app.mentor import (
    MentorRequest,
    answer_question,
)


class PortfolioEngineTests(unittest.TestCase):

    def simulate(self, level, score):
        request = PortfolioRequest(
            questionnaireVersion=1,
            riskLevel=level,
            riskScore=score,
        )

        return simulate_portfolio(request)

    def test_conservative_allocation(self):
        result = self.simulate("CONSERVATIVE", 20)

        self.assertEqual(
            {
                item.assetClass: item.percentage
                for item in result.allocations
            },
            {
                "EQUITY": 20,
                "FIXED_INCOME": 50,
                "CASH": 30,
            },
        )

        self.assertEqual(result.totalAllocation, 100)

    def test_moderate_allocation(self):
        result = self.simulate("MODERATE", 55)

        self.assertEqual(
            {
                item.assetClass: item.percentage
                for item in result.allocations
            },
            {
                "EQUITY": 50,
                "FIXED_INCOME": 35,
                "CASH": 15,
            },
        )

        self.assertEqual(result.totalAllocation, 100)

    def test_aggressive_allocation(self):
        result = self.simulate("AGGRESSIVE", 90)

        self.assertEqual(
            {
                item.assetClass: item.percentage
                for item in result.allocations
            },
            {
                "EQUITY": 75,
                "FIXED_INCOME": 20,
                "CASH": 5,
            },
        )

        self.assertEqual(result.totalAllocation, 100)

    def test_all_risk_scores(self):
        for score in range(101):
            with self.subTest(score=score):

                if score <= 33:
                    level = "CONSERVATIVE"
                elif score <= 66:
                    level = "MODERATE"
                else:
                    level = "AGGRESSIVE"

                result = self.simulate(level, score)

                self.assertEqual(result.riskScore, score)
                self.assertEqual(result.riskLevel, level)

                self.assertEqual(
                    sum(item.percentage for item in result.allocations),
                    100,
                )

                self.assertEqual(
                    result.purpose,
                    "EDUCATIONAL_SIMULATION",
                )

    def test_mismatched_risk_level_rejected(self):
        with self.assertRaises(ValidationError):
            self.simulate("AGGRESSIVE", 10)

    def test_invalid_scores_rejected(self):
        for score in [-1, 101, 50.5, "50"]:
            with self.subTest(score=score):
                with self.assertRaises(ValidationError):
                    self.simulate("MODERATE", score)

    def test_unsupported_questionnaire_version(self):
        with self.assertRaises(ValidationError):
            PortfolioRequest(
                questionnaireVersion=2,
                riskLevel="MODERATE",
                riskScore=55,
            )

    def test_educational_notice(self):
        result = self.simulate("MODERATE", 50)

        self.assertIn(
            "Not a validated investment recommendation",
            result.notice,
        )


class MoneyMentorTests(unittest.TestCase):

    def ask(self, question):
        request = MentorRequest(
            messages=[
                {
                    "role": "user",
                    "content": question,
                }
            ]
        )

        return answer_question(request)

    def test_budgeting_response(self):
        result = self.ask("Explain budgeting")

        self.assertIn("budget", result.content.lower())

        self.assertEqual(
            result.purpose,
            "FINANCIAL_EDUCATION",
        )

    def test_emergency_fund_response(self):
        result = self.ask("What is an emergency fund?")

        self.assertIn(
            "emergency fund",
            result.content.lower(),
        )

    def test_compound_interest_response(self):
        for question in [
            "Explain compound interest",
            "How does compound interest affect savings?",
            "What is compounding?"
        ]:
            with self.subTest(question=question):
                result = self.ask(question)

                self.assertIn("compound interest", result.content.lower())
                self.assertIn("1,210", result.content)
                self.assertIn("uncertain", result.content.lower())

                self.assertEqual(
                    result.engineVersion,
                    "mentor-rules-v1",
                )

    def test_debt_response_remains_available(self):
        result = self.ask("Explain debt and loan interest")
        self.assertIn("debt is money borrowed", result.content.lower())

    def test_personal_investment_request(self):
        result = self.ask("Should I buy stocks?")

        self.assertIn(
            "not a financial advisor",
            result.content.lower(),
        )

    def test_unknown_topic_fallback(self):
        result = self.ask("Explain how telescopes work")

        self.assertIn(
            "rule-based financial education assistant",
            result.content.lower(),
        )

    def test_empty_question_rejected(self):
        with self.assertRaises(ValidationError):
            self.ask("")

    def test_whitespace_question_rejected(self):
        with self.assertRaises(ValidationError):
            self.ask("   ")

    def test_oversized_question_rejected(self):
        with self.assertRaises(ValidationError):
            self.ask("x" * 501)

    def test_empty_conversation_rejected(self):
        with self.assertRaises(ValidationError):
            MentorRequest(messages=[])

    def test_invalid_final_message_role(self):
        with self.assertRaises(ValidationError):
            MentorRequest(
                messages=[
                    {
                        "role": "assistant",
                        "content": "Hello",
                    }
                ]
            )

    def test_conversation_limit(self):
        with self.assertRaises(ValidationError):
            MentorRequest(
                messages=[
                    {
                        "role": "user",
                        "content": "Explain budgeting",
                    }
                    for _ in range(11)
                ]
            )


if __name__ == "__main__":
    unittest.main()