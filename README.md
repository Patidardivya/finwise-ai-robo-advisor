# FinWise AI - Robo Advisor

FinWise AI is a full-stack personal finance management,
financial education and portfolio simulation platform.

## Live Application

https://finwise-ai-robo-advisor.onrender.com

## Features

- User registration and JWT authentication
- Email verification and optional verification onboarding
- Secure password recovery and password reset notifications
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
- Hybrid Money Mentor with optional OpenRouter AI responses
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
| Testing | Node Test Runner, Python unittest, Playwright |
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

### Browser Testing

Playwright provides eight automated browser tests covering authentication,
transactions, pagination, financial reports, CSV export and Money Mentor.

Install Chromium:

    corepack pnpm exec playwright install --only-shell chromium

Run browser tests:

    corepack pnpm run test:e2e:types
    corepack pnpm run test:e2e
    corepack pnpm run test:e2e:fullstack

Full-stack tests require an activated Python environment,
a generated Prisma client and a migrated isolated PostgreSQL database.

Local tests use finwise_import_dev. CI uses finwise_ci.

External AI and real transactional email delivery are disabled during browser testing.

### Production Monitoring

Run production service health checks:

    node scripts/check-production-health.mjs

GitHub Actions is configured to check production health daily
and supports manual execution.

Money Mentor provides privacy-conscious outcome and error logging
without recording API credentials, prompts or generated answers.

Production health checks do not guarantee external AI availability.

## Deployment

The production application is deployed using a
single Docker web service on Render with a Neon
PostgreSQL database.

Express serves the production React application.
FastAPI runs internally in the deployment container.

### Optional OpenRouter Integration

Money Mentor supports an optional external AI provider.

Python service environment variables:

- FINWISE_OPENROUTER_ENABLED: Set to 1 to enable external AI. Default: 0.
- OPENROUTER_API_KEY: Server-side API credential.
- OPENROUTER_MODEL: Free model identifier. Default: openrouter/free.

The experimental GLM configuration uses z-ai/glm-5.3:free.

External AI responses require explicit user consent.
Up to 10 recent conversation messages may be forwarded.
Saved financial records are not automatically shared.

The service requests zero data retention and disallows
provider data collection. Input and output filters are
heuristic and cannot guarantee privacy or answer accuracy.

The local engine remains available when the provider is
disabled, busy, rate limited, unavailable or returns an
invalid response.

Rate-limit cooldown and concurrency protection operate
within each Python process.

Live AI-generated responses have been verified locally and on Render using the experimental GLM free model.

External AI remains disabled by default in source configuration. Availability depends on user consent, server configuration and provider capacity.
Never commit API credentials or expose them to the frontend.

### Optional Transactional Email

FinWise AI uses the Brevo HTTPS API for account verification,
password recovery and password reset notifications.

Backend environment variables:

- FINWISE_EMAIL_ENABLED: Set to 1 to enable email. Default: 0.
- BREVO_API_KEY: Server-side Brevo API credential.
- BREVO_SENDER_EMAIL: Verified email sender.
- ACCOUNT_CODE_SECRET: Dedicated random 32-byte secret encoded as 64 hexadecimal characters.

Keep the account code secret stable across deployments.
Never commit credentials or expose them to frontend code.

### Account Security

- Eight-digit email verification and password recovery codes.
- Codes expire after 10 minutes.
- Five incorrect attempts invalidate a code.
- A 60-second resend cooldown applies.
- Code hashes are bound to account identity and authentication version.
- Password recovery requires a previously verified email address.
- Successful password recovery invalidates previous authenticated sessions.
- Existing shorter passwords remain compatible.
- New passwords require 15-128 characters and reject selected common weak passwords.
- The password blocklist is not a comprehensive compromised-password database.

Email delivery has a shared rolling 24-hour budget of 200
attempts, including a maximum of 150 verification emails.

Email budgets and HTTP rate-limit counters are process-local
and reset when the backend restarts. Production proxy-aware
IP rate limiting requires deployment-specific verification.

Email verification onboarding is optional. Email verification
does not constitute multi-factor authentication.

Live email delivery depends on provider availability and
valid sender configuration.

## Current Limitations

- Portfolio simulations use deterministic allocation rules.
- Money Mentor uses a rule-based engine by default, with optional external AI responses.
- Transactions support manual entry and the FinWise CSV format. Direct bank synchronization is not implemented.
- Live market data and independently trained ML models are not
  currently integrated.
- Free hosting may experience cold starts.

FinWise AI is an educational demonstration and
is not a validated investment advisory service.

## Future Development

See [FinWise AI 2.0 Project Audit](docs/v2-project-audit.md)
for planned improvements.
