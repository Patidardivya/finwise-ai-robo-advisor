import re
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, model_validator


ENGINE_VERSION = "mentor-rules-v1"


class MentorMessage(BaseModel):
    model_config = ConfigDict(extra="forbid")

    role: Literal["user", "assistant"]
    content: str = Field(min_length=1, max_length=1200)


class MentorRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    messages: list[MentorMessage] = Field(
        min_length=1,
        max_length=10
    )

    @model_validator(mode="after")
    def validate_conversation(self):
        if self.messages[-1].role != "user":
            raise ValueError("The last message must be a user question")

        for message in self.messages:
            if not message.content.strip():
                raise ValueError("Messages cannot be empty")

            if message.role == "user" and len(message.content) > 500:
                raise ValueError("User questions must not exceed 500 characters")

        return self


class MentorResponse(BaseModel):
    content: str
    engineVersion: str
    purpose: Literal["FINANCIAL_EDUCATION"] = "FINANCIAL_EDUCATION"


TOPICS = [
    (
        r"\b(compound|compounding)\b",
        """Compound interest occurs when interest is calculated on both the original amount and previously accumulated interest.

For example, 1,000 rupees earning a hypothetical fixed annual rate of 10% becomes 1,100 rupees after one year and 1,210 rupees after two years.

This example assumes annual compounding, no fees and no withdrawals. Actual investment returns are uncertain, and losses are possible."""
    ),
    (
        r"\b(emergency|rainy day|safety net)\b",
        """An emergency fund is money reserved for unexpected essential expenses.

The appropriate amount depends on regular expenses, income stability and personal responsibilities.

FinWise Savings Goals lets you track a target and contributions over time."""
    ),
    (
        r"\b(needs|wants|essential)\b",
        """Needs are essential expenses, such as housing, basic food and utilities.

Wants are optional expenses, such as entertainment and nonessential purchases.

The distinction depends on individual circumstances. Reviewing expense categories can help you understand the difference."""
    ),
    (
        r"\b(budget|budgeting|budgets)\b",
        """A budget is a plan for allocating income toward expenses and savings.

A category budget compares planned spending with recorded expenses.

For example, spending 2,500 rupees against a 5,000 rupee budget represents 50% of that budget."""
    ),
    (
        r"\b(saving|savings|save|habit)\b",
        """Saving means setting aside part of available income for future needs.

A savings goal connects a target amount, current savings and a target date.

FinWise can display your recorded progress and calculate the remaining amount."""
    ),
    (
        r"\b(spending|expenses|cash flow|transactions|categories|income)\b",
        """Cash flow describes money coming in and going out.

Net cash flow is calculated as income minus expenses.

Spending categories help show where recorded money was used. The FinWise dashboard calculates these figures from your saved transactions."""
    ),
    (
        r"\b(debt|loan|loans|interest|credit)\b",
        """Debt is money borrowed that must be repaid according to agreed terms.

Interest represents part of the cost of borrowing.

When comparing debt arrangements, important concepts include the interest rate, fees, repayment period and total repayment amount."""
    ),
    (
        r"\b(invest|investing|investment|stocks|bonds|portfolio|diversification)\b",
        """Investment diversification means spreading exposure across different investments or asset classes.

It may reduce concentration risk but does not guarantee returns or prevent losses.

The FinWise Portfolio Planner uses illustrative allocation models for educational purposes."""
    ),
]

PERSONAL_DECISION = re.compile(
    r"\b(should i (buy|sell|invest)|what should i (buy|sell)|"
    r"which (stock|stocks|crypto|fund)|"
    r"recommend (me|a|an|the)|"
    r"guaranteed return|best investment|investment for me)\b"
)

FALLBACK = """I am a rule-based financial education assistant.

I can explain budgeting, savings, emergency funds, cash flow, borrowing, compound growth and investment terminology.

Try asking a question about one of those topics. Please avoid sharing passwords, account numbers or other sensitive information."""


def answer_question(request: MentorRequest) -> MentorResponse:
    question = request.messages[-1].content.casefold().strip()

    if PERSONAL_DECISION.search(question):
        content = (
            "I'm not a financial advisor. I cannot recommend "
            "specific investments or tell you what to buy or sell. "
            "I can explain general financial concepts. "
            "For personal investment decisions, consult a qualified professional."
        )
    else:
        content = next(
            (
                answer
                for pattern, answer in TOPICS
                if re.search(pattern, question)
            ),
            FALLBACK
        )

    return MentorResponse(
        content=content,
        engineVersion=ENGINE_VERSION
    )