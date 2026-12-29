from fastapi import FastAPI

from .portfolio import (
    PortfolioRequest,
    PortfolioSimulation,
    simulate_portfolio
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