# FinWise AI - Frontend API Contract

## Status

Implemented in the current repository. Production availability depends on the deployed release.

This document describes the current Express API,
not proposed or unimplemented endpoints.

## Base URL

Local:
http://127.0.0.1:4000/api

Production:
https://finwise-ai-robo-advisor.onrender.com/api

The frontend uses the same-origin /api path.
The browser does not communicate directly with FastAPI
or PostgreSQL.

## Authentication

Protected endpoints require:

Authorization: Bearer <access-token>

Tokens are signed JWTs with a one-hour expiry.
The current frontend stores access tokens in memory.

## Health Endpoints

| Method | Endpoint | Authentication |
|--------|----------|----------------|
| GET | /api/health | No |
| GET | /api/health/db | No |
| GET | /api/health/ai | No |

## Authentication Endpoints

| Method | Endpoint | Purpose |
|--------|----------|---------|
| POST | /api/auth/register | Register account |
| POST | /api/auth/login | Authenticate user |
| GET | /api/auth/me | Retrieve profile |
| PATCH | /api/auth/me | Update profile name |
| POST | /api/auth/change-password | Change password |
| POST | /api/auth/export | Export account data |
| POST | /api/auth/delete-account | Delete account |

Registration and login are public.
All other authentication endpoints require a valid JWT.

Registration accepts name, email and password.
Login accepts email and password.
The current registration password length is 8-15 characters.

Password change requires currentPassword and newPassword.
A successful password change invalidates earlier sessions.

Account export requires currentPassword.
Account deletion requires currentPassword and confirmation
with the exact value DELETE.

## Financial Management Endpoints

All finance endpoints require authentication.

| Method | Endpoint | Purpose |
|--------|----------|---------|
| GET | /api/finance/snapshot | Retrieve financial records |
| GET | /api/finance/transactions | Retrieve paginated transactions and filtered totals |
| POST | /api/finance/transactions | Create transaction |
| POST | /api/finance/transactions/import | Atomically import transactions |
| PUT | /api/finance/transactions/:id | Update transaction |
| DELETE | /api/finance/transactions/:id | Delete transaction |
| POST | /api/finance/budgets | Create budget |
| PUT | /api/finance/budgets/:id | Update budget |
| DELETE | /api/finance/budgets/:id | Delete budget |
| POST | /api/finance/goals | Create savings goal |
| PUT | /api/finance/goals/:id | Update savings goal |
| DELETE | /api/finance/goals/:id | Delete savings goal |
| POST | /api/finance/goals/:id/contributions | Add contribution |

The snapshot returns transactions, budgets and goals.

### Financial Data Format

- Stored financial records and transaction entry use INR. Display currency conversion does not change recorded monetary values.
- Monetary API values are integer paise.
- One rupee equals 100 paise.
- Financial dates use YYYY-MM-DD format.
- Record IDs use UUIDs.
- Ownership is determined by the authenticated user.

Transaction fields:

- description
- amountPaise
- currency
- type
- category
- date
- note (optional)

Budget fields:

- category
- limitPaise
- currency

Savings goal fields:

- name
- targetAmountPaise
- savedAmountPaise
- targetDate
- currency

Contribution fields:

- amountPaise
- currency
- date

### Paginated Transactions

GET /api/finance/transactions

Authentication required. Responses use Cache-Control: no-store.

Supported query parameters:

| Parameter | Description |
|-----------|-------------|
| limit | Page size from 1 to 100; default 25 |
| cursor | Cursor returned by the previous response |
| q | Case-insensitive literal description or note search, maximum 100 characters |
| type | income or expense |
| category | Supported transaction category |
| from | Inclusive start date, YYYY-MM-DD |
| to | Inclusive end date, YYYY-MM-DD |

Invalid query parameters return HTTP 400.

Response fields:

- transactions: Records for the requested page.
- limit: Requested page size.
- nextCursor: Cursor for the next page, or null.
- matchingCount: Count of all matching transactions.
- totalCount: Count of all transactions in the account.
- totals: incomePaise, expensePaise and currency (INR).

Transactions are ordered by date, creation timestamp and
record ID in descending order.

Each query is restricted to the authenticated account.
A cursor does not grant access to another account.

Financial totals include all matching records, not only
the current page. Monetary amounts remain integer paise.

The frontend resets pagination when filters or financial
records change. Separate page requests may observe changes
made by concurrent transactions.

The Transactions page retrieves paginated records initially.
The financial snapshot is loaded when required for CSV
duplicate checking. Dashboard and reports continue to use
the complete financial snapshot.

### Bulk Transaction Import

POST /api/finance/transactions/import

Authentication required.

The request contains:

- requestId: UUID identifying the import attempt.
- transactions: Array of 1-100 transaction objects.

Transaction objects use the existing transaction fields,
including integer paise amounts and INR currency.

The JSON request body must not exceed 16 KiB.

The server validates all records before inserting them.
The import receipt and transaction records are created
in a single database transaction.

Successful response:

- requestId
- importedCount
- replayed

HTTP responses:

| Status | Meaning |
|--------|---------|
| 201 | New import completed |
| 200 | Previously completed request confirmed |
| 400 | Invalid request or transaction |
| 401 | Authentication required |
| 409 | Request ID reused with different data |
| 413 | Request body too large |
| 500 | Import result could not be confirmed |

Retry an unconfirmed request using the same request ID
and transaction payload.

Request identities are scoped to the authenticated account.
A previously completed request does not recreate deleted
transactions when retried.

Import receipts are retained with the account and are
removed when the account is deleted.

The browser previews UTF-8 CSV files with up to 100 rows
and a maximum file size of 128 KiB. The serialized JSON
request must also respect the separate 16 KiB API limit.

Potential duplicates are identified using date, amount,
type, category and normalized description. These warnings
are advisory and do not automatically discard transactions.

The current retry request is retained in memory while
the import dialog remains open. Users must review existing
records before starting a new import after an unconfirmed
request is discarded.

## Financial Reports

The protected frontend route `/reports` uses the
authenticated account's existing financial snapshot.

No additional API endpoint or database migration
is required.

Supported reporting periods:

- Month to date
- Quarter to date
- Year to date
- Custom inclusive date ranges

Custom reports support up to 120 calendar months.

Reports calculate recorded income, expenses, net
savings, savings rates, category totals and monthly
financial breakdowns.

Savings rates remain unavailable when no income
is recorded. Months without records are not
represented as confirmed zero spending.

### CSV Export

Transaction CSV exports contain only transactions
within the selected report period.

Original monetary amounts remain in INR with
two decimal places. CSV text is escaped and common
spreadsheet formula prefixes are neutralized.

Exported files may exceed CSV import limits.
Formula-safe text may differ from the original.

### PDF Reports

The browser's print and Save as PDF feature generates
a dedicated financial report without application
navigation or interactive controls.

Printed reports contain original INR amounts.
Approximate display currency values and reference
rate information are included when available.

All report calculations and file generation occur
in the authenticated browser. Report generation does
not modify financial records.

## Risk Assessment Endpoints

| Method | Endpoint | Authentication |
|--------|----------|----------------|
| GET | /api/risk/questionnaire | No |
| POST | /api/risk/assess | Yes |
| GET | /api/risk/profile | Yes |
| GET | /api/risk/history | Yes |

Questionnaire version 1 contains six questions:

- lossReaction
- volatilityComfort
- uncertaintyComfort
- investmentHorizon
- emergencySavings
- incomeStability

Each answer is an integer from 0 to 3.

The assessment request contains questionnaireVersion
and answers.

The server calculates the tolerance score, capacity score,
overall risk score and risk category.

## Portfolio Simulation Endpoints

All portfolio endpoints require authentication.

| Method | Endpoint | Purpose |
|--------|----------|---------|
| POST | /api/portfolio/generate | Generate portfolio simulation |
| GET | /api/portfolio/latest | Retrieve latest simulation |
| GET | /api/portfolio/history | Retrieve simulation history |

Generate uses the authenticated user's latest risk assessment.
The client does not supply an arbitrary risk score.

The generation request does not require a JSON body.

Portfolio results contain educational asset allocations
whose percentages total 100.

The current engine is rule-based and does not provide
validated investment recommendations.

## Money Mentor

POST /api/mentor/chat

Authentication required.

The request contains a messages array with role and content.
Supported roles are user and assistant.

The conversation must contain 1-10 messages.
The final message must have the user role.
User questions are limited to 500 characters.

The response includes message, engineVersion and purpose.

The optional boolean allowExternalAi defaults to false.
External AI calls require explicit consent and eligible
conversation content.

Supported response engine versions:

- mentor-rules-v1: Local financial education response.
- mentor-openrouter-v1: External AI-generated response.

The response purpose is FINANCIAL_EDUCATION.
Private responses use Cache-Control: no-store.

Output is limited to 1200 characters. Provider failures
fall back to the local engine when possible.

The external provider is disabled by default.
Filtering is heuristic, and AI-generated answers may
be inaccurate. This endpoint does not provide validated
personal investment recommendations.

## Account Preferences

| Method | Endpoint | Purpose |
|--------|----------|---------|
| GET | /api/settings | Retrieve preferences |
| PATCH | /api/settings | Update preferences |

Authentication required.

Settings include theme, display currency and notification
preferences.

Supported display currencies are INR, USD, GBP, EUR,
CAD, AUD, JPY, AED, CHF and SGD. The default is INR.

Currency preferences are account-specific and do not
change stored financial records.
 Notification delivery services are not
currently implemented.

## Reference Exchange Rates

| Method | Endpoint | Purpose |
|--------|----------|---------|
| GET | /api/exchange-rates | Retrieve validated INR reference rates |

Authentication required.

The response contains:

- base: INR
- source: Frankfurter
- retrievedAt: UTC timestamp
- stale: whether cached fallback rates are being used
- rates: currency, unitsPerInr and reference date

The server retrieves reference rates within the preceding
seven-day date range and selects the latest valid rate
for each supported foreign currency.

Exchange rates are cached for one hour. During temporary
provider failures, eligible cached rates may be used for
up to 24 hours since retrieval.

Future-dated and outdated reference rates are rejected.
If the selected rate is unavailable, the frontend
displays INR and explains the fallback.

Converted amounts are approximate display values,
not historical transaction exchange rates or live
currency trading quotes.

All transaction entries, budget entries, savings
contributions and CSV imports remain in INR.

## Education Progress

| Method | Endpoint | Purpose |
|--------|----------|---------|
| GET | /api/education/progress | Retrieve learning progress |
| PUT | /api/education/progress | Save learning progress |

Authentication required.

Progress contains:

- completedLessonIds
- completedAt
- readingProgress
- bookmarkedLessonIds
- quizScores

The update request wraps these fields in progress.

## Common HTTP Status Codes

| Code | Meaning |
|------|---------|
| 200 | Successful request |
| 201 | Resource created |
| 204 | Successful operation without response body |
| 400 | Invalid input |
| 401 | Authentication required or invalid session |
| 403 | Operation forbidden |
| 404 | Endpoint or record not found |
| 409 | Conflict or prerequisite not satisfied |
| 413 | Request body too large |
| 415 | Unsupported content type |
| 429 | Rate limit exceeded |
| 500 | Internal server error |
| 502 | Internal AI service unavailable |
| 503 | Service temporarily unavailable |

Error responses generally include an error message.

## Security Rules

- Do not expose passwords, tokens or database credentials.
- Do not store financial API secrets in VITE variables.
- Validate all requests on the server.
- Scope private records to the authenticated user.
- Require HTTPS for public deployment.
- Do not cache private API responses.
- Never use production financial records for automated tests.

## Current Limitations

- Finance snapshot pagination is not yet implemented.
- Authentication sessions do not persist after page reload.
- Login event history is not recorded.
- Password recovery and email verification are pending.
- Portfolio simulations remain rule-based. Money Mentor supports optional external AI with a local fallback.

See v2-project-audit.md for the planned improvements.
