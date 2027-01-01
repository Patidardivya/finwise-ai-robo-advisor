# FinWise AI - Robo Advisor

FinWise AI is a full-stack personal finance management,
financial education and portfolio simulation platform.

## Live Application

https://finwise-ai-robo-advisor.onrender.com

## Features

- User registration and JWT authentication
- Financial dashboard and spending analytics
- Advanced financial reports with monthly, quarterly, yearly and custom date ranges
- CSV transaction export and printable PDF financial reports
- Multi-currency display with ten currencies, account preferences and reference exchange rate conversion
- Income and expense management
- CSV transaction import with validation, duplicate warnings and atomic saving
- Server-side transaction pagination, filtering and search with on-demand financial data loading
- Category-based budgets
- Savings goals and contributions
- Investor risk assessment
- Educational portfolio simulations
- Rule-based Money Mentor
- Financial education and quizzes
- Persistent user preferences
- Account export and deletion

## Technology Stack

| Layer | Technology |
|-------|------------|
| Frontend | React, TypeScript, Vite, Tailwind CSS |
| Backend | Node.js, Express, TypeScript |
| Database | PostgreSQL, Prisma ORM |
| AI Service | Python, FastAPI, Pydantic |
| Authentication | JWT, Scrypt |
| Testing | Node Test Runner, Python unittest |
| CI | GitHub Actions |
| Deployment | Docker, Render |
| Cloud Database | Neon PostgreSQL |

## Architecture

```text
React Frontend
      |
Express REST API
      |
      +---- PostgreSQL / Prisma
      |
      +---- Python FastAPI Service
```

The browser communicates with Express.
Express manages authentication, validation,
database access and communication with FastAPI.

## Project Structure

```text
src/              React frontend
backend/          Express API and Prisma
ai-service/       Python educational engines
tests/            Frontend calculation tests
deploy/           Production startup configuration
docs/             Project documentation
.github/          GitHub Actions workflows
Dockerfile        Production container configuration
```

## Local Development

### Prerequisites

- Node.js 24
- Corepack and pnpm
- Python 3.14
- PostgreSQL

Install JavaScript dependencies:

```powershell
corepack pnpm install --frozen-lockfile
```

Configure the local PostgreSQL database and create
backend/.env using backend/.env.example as a reference.

Required backend environment variables:

- DATABASE_URL
- AI_SERVICE_URL
- JWT_SECRET

SHADOW_DATABASE_URL is used when needed for local
development migrations.

JWT_SECRET must contain 128 hexadecimal characters.
Never commit actual credentials.

Generate Prisma Client and apply existing migrations
to the configured local development database:

```powershell
corepack pnpm --filter @finwise/backend exec prisma generate
corepack pnpm --filter @finwise/backend exec prisma migrate deploy
```

### Start the Python service

From the ai-service directory, create a virtual
environment if one does not already exist.

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

### Start the backend

From the repository root:

```powershell
corepack pnpm --filter @finwise/backend dev
```

### Start the frontend

In a separate terminal at the repository root:

```powershell
$env:VITE_API_BASE_URL = "/api"
corepack pnpm run dev
```

Open http://127.0.0.1:3000.

## Health Checks

| Service | Endpoint |
|---------|----------|
| Frontend | http://127.0.0.1:3000 |
| Backend | http://127.0.0.1:4000/api/health |
| Database | http://127.0.0.1:4000/api/health/db |
| AI Service | http://127.0.0.1:4000/api/health/ai |

## Quality Checks

```powershell
corepack pnpm run typecheck
corepack pnpm run build
corepack pnpm --filter @finwise/backend typecheck
corepack pnpm --filter @finwise/backend build
```

The project also includes automated risk engine,
financial calculation, security and integration tests.

## Deployment

The production application is deployed using a
single Docker web service on Render with a Neon
PostgreSQL database.

Express serves the production React application.
FastAPI runs internally in the deployment container.

## Current Limitations

- Portfolio simulations use deterministic allocation rules.
- Money Mentor uses a rule-based educational engine.
- Transactions support manual entry and the FinWise CSV format. Direct bank synchronization is not implemented.
- Live market data and trained ML models are not
  currently integrated.
- Free hosting may experience cold starts.

FinWise AI is an educational demonstration and
is not a validated investment advisory service.

## Future Development

See [FinWise AI 2.0 Project Audit](docs/v2-project-audit.md)
for planned improvements.
