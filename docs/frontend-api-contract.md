# FinWise AI frontend API integration requirements

This is a proposal for a backend contract review, not an implemented backend API. No endpoint paths or request routes are assumed here. The finance and AI services intentionally remain in mock/unavailable modes until the frontend and backend teams agree on the contract.

## Target architecture

```text
React + TypeScript browser app -> Node.js + Express + TypeScript -> PostgreSQL + Prisma
                                                        |
                                                        +-> Python + FastAPI AI/ML service
```

The browser must call Express only. Express owns authentication, authorization, validation and database access, and is the only layer that may call FastAPI. Provider keys, database credentials and other secrets must never use `VITE_*` variables.

## Unverified paths removed

The former client assumed finance routes such as `/api/finance/snapshot`, `/api/transactions`, `/api/budgets` and `/api/goals`, and called `/mentor/chat` directly on a FastAPI URL. None was verified against an available backend contract. Those calls were removed rather than silently kept as assumed API behavior. The backend team should provide the approved Express route/method/payload mapping before these operations are connected.

## Currency and money

- INR is the initial demo currency and mock records are denominated in rupees.
- Current UI/domain money fields are numbers in rupees with no more than two decimal places. They are validated and summed as integer paise in `src/utils/money.ts`.
- API money fields should use integer paise plus an explicit ISO currency code. Never send formatted strings such as `₹1,25,000` as financial values.
- Convert with `rupeesToPaise` / `paiseToRupees`; reject values that exceed safe integer range or contain sub-paise precision. Do not silently round user-entered amounts.
- The currency preference currently changes display formatting only. It does not convert INR sample values or call an exchange-rate provider.
- The selected currency must be explicit in persisted financial data and API DTOs. Confirm whether the backend will allow one currency per account or multiple currencies before implementation.

The TypeScript DTO proposals are in `src/types/api.ts`. They are types only; no runtime validation or server contract is implied by them.

## Operations that need an agreed contract

Agree on operation names, route paths, HTTP methods, authorization, payloads and error behavior for:

- Authentication: fetch current session, sign in, register and sign out. Decide secure cookie/session behavior, CSRF protection, session expiry, registration verification and recovery flows. Passwords must only be sent over HTTPS to Express, never persisted by the browser.
- Finance snapshot and transactions: create, update, delete, filter by type/category/date/search, and paginate transaction lists.
- Budgets: create/update/delete and retrieve category budget limits and usage inputs.
- Savings goals: create/update/delete and record contributions with dates.
- Financial education: load and save progress, reading position, quiz results and bookmarks for an authenticated user.
- User settings: load/update currency, theme and notification preferences.
- Mentor: send conversation context and receive a response via Express; Express may call FastAPI internally.
- Spending insights: decide whether the API returns prepared summaries or the frontend continues deriving them from transaction data. Current insights are deterministic client-side calculations, not AI predictions.

The frontend must not add route strings or pretend these operations are live before this agreement.

## Proposed request/response shapes

Use the existing TypeScript types as discussion starters:

- Finance records: `TransactionDto`, `BudgetDto`, `SavingsGoalDto` and `FinanceSnapshotDto`, with integer-paise amounts and currency.
- Transaction list filtering/pagination: `TransactionListQuery` and `PaginatedResponse<T>`.
- Authentication: `AuthenticatedUser` plus a session response (session credentials should be secure, HTTP-only cookies, not JSON tokens saved in browser storage).
- Settings: `UserSettingsDto`.
- Learning: `EducationProgressDto`.
- Mentor: `MentorRequestDto` and `MentorResponseDto`.
- Errors: a consistent response body with `code`, safe user-facing `message` and optional `requestId`, represented by `ApiErrorBody`.

These shapes and all API paths require backend review before they become a shared contract.

## Frontend behavior today

| Area | Current prototype behavior | Backend readiness |
|---|---|---|
| Authentication | Honest unavailable placeholder; no password/token persistence | `AuthService` boundary, session state and protected-route wrapper exist. Demo routes remain accessible while auth is unconfigured. |
| Transactions, budgets, goals | Illustrative mock snapshot and mutation results kept in React memory; refresh restores originals | Typed `FinanceService` boundary; configured API currently reports that operations are not wired. No assumed routes remain. |
| Financial education | Lesson content is bundled; progress/bookmarks/reading/quiz results use this browser's local storage | DTO and service interface proposed; current progress is not user/account synchronized. |
| AI Money Mentor | Pre-written educational demo answers when mock mode is active | Direct FastAPI URL/call removed. With an Express base URL configured, mentor shows an unavailable state until the Express contract is agreed. |
| Spending insights | Computed locally from the mock transactions with transparent deterministic formulas | No backend operation is assumed. |
| Settings | Theme and education data are browser-local; profile, currency and notification preferences are session-memory-only | DTO and service interface proposed; no settings API call is made. |

With `VITE_API_BASE_URL` empty, the app intentionally uses illustrative mock data. When it is configured, unsupported finance/mentor operations fail clearly rather than returning mock success. The common HTTP client is restricted to that Express base URL and includes cookies; CSRF and session details still require backend agreement.

## Errors, loading and pagination

- Use the shared HTTP client and `ApiError` for transport/status failures.
- The agreed server contract should standardize error codes/messages and include a request identifier where available.
- Keep loading, empty, and error states distinct. Do not convert an API failure into mock data or a success-shaped empty response.
- Transaction search/filter controls are currently client-side. If the agreed backend API paginates, define page size limits, sort order, total count, and how filters are combined before switching those controls to server queries.

## Local configuration

Copy `.env.example` to a local environment file and set only the Express base URL after the backend is available. Local environment files are ignored by Git; `.env.example` contains no secrets.
