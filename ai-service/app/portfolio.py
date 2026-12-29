from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, model_validator


RiskLevel = Literal["CONSERVATIVE", "MODERATE", "AGGRESSIVE"]

ENGINE_VERSION = "rules-v1"

ALLOCATION_TEMPLATES = {
    "CONSERVATIVE": {
        "EQUITY": 20,
        "FIXED_INCOME": 50,
        "CASH": 30
    },
    "MODERATE": {
        "EQUITY": 50,
        "FIXED_INCOME": 35,
        "CASH": 15
    },
    "AGGRESSIVE": {
        "EQUITY": 75,
        "FIXED_INCOME": 20,
        "CASH": 5
    }
}


class PortfolioRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    questionnaireVersion: Literal[1]
    riskLevel: RiskLevel
    riskScore: int = Field(ge=0, le=100, strict=True)

    @model_validator(mode="after")
    def validate_risk_profile(self):
        if self.riskScore <= 33:
            expected_level = "CONSERVATIVE"
        elif self.riskScore <= 66:
            expected_level = "MODERATE"
        else:
            expected_level = "AGGRESSIVE"

        if self.riskLevel != expected_level:
            raise ValueError("Risk level does not match risk score")

        return self


class AssetAllocation(BaseModel):
    assetClass: Literal["EQUITY", "FIXED_INCOME", "CASH"]
    percentage: int = Field(ge=0, le=100)


class PortfolioSimulation(BaseModel):
    engineVersion: str
    questionnaireVersion: int
    riskLevel: RiskLevel
    riskScore: int
    allocations: list[AssetAllocation]
    totalAllocation: int
    purpose: str
    notice: str


def simulate_portfolio(
    request: PortfolioRequest
) -> PortfolioSimulation:

    template = ALLOCATION_TEMPLATES[request.riskLevel]

    allocations = [
        AssetAllocation(
            assetClass=asset_class,
            percentage=percentage
        )
        for asset_class, percentage in template.items()
    ]

    return PortfolioSimulation(
        engineVersion=ENGINE_VERSION,
        questionnaireVersion=request.questionnaireVersion,
        riskLevel=request.riskLevel,
        riskScore=request.riskScore,
        allocations=allocations,
        totalAllocation=sum(template.values()),
        purpose="EDUCATIONAL_SIMULATION",
        notice=(
            "Illustrative allocation only. "
            "Not a validated investment recommendation."
        )
    )