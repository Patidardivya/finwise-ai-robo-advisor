from fastapi import FastAPI

app = FastAPI(title="FinWise AI Service")

@app.get("/health")
def health():
    return {
        "status": "ok",
        "service": "FinWise AI ML Service"
    }
