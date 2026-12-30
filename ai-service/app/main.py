from fastapi import FastAPI

from .portfolio import (
    PortfolioRequest,
    PortfolioSimulation,
    simulate_portfolio
)

from .mentor import (
    MentorRequest,
    MentorResponse,
    answer_question
)
app = FastAPI(title="FinWise AI Service")


@app.get("/health")
def health():
    return {
        "status": "ok",
        "service": "FinWise AI ML Service"
    }


@app.post(
    "/portfolio/simulate",
    response_model=PortfolioSimulation
)
def portfolio_simulation(request: PortfolioRequest):
    return simulate_portfolio(request)


@app.post("/mentor/chat", response_model=MentorResponse)
def mentor_chat(request: MentorRequest):
    return answer_question(request)
