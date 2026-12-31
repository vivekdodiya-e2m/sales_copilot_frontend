# Architectural & Engineering Decisions — SalesPilot Frontend (`sales_copilot_frontend`)

## 1. What I built (2-3 lines)
SalesPilot Frontend is a responsive React 18 + TypeScript + Tailwind + Radix UI web application for the SalesPilot B2B agency CRM and MCP Admin Console. It connects exclusively via versioned REST APIs to the companion FastAPI backend ([`sales_copilot_backend`](https://github.com/vivekdodiya-e2m/sales_copilot_backend)), keeping all business logic, PostgreSQL persistence, Cerebras AI calls, and secrets off the client.

## 2. Why this approach
- **Polyrepo split (`sales_copilot_frontend` + `sales_copilot_backend`)**: Allows Vercel to deploy directly from repository root (`.`) with independent frontend CI (`lint`, `typecheck`, `test`, `build`) while backend migrations, `pgvector`, and Cerebras keys stay isolated in `sales_copilot_backend`.
- **Thin API client boundary (`src/services/api.ts`)**: All HTTP calls share one typed `apiFetch` helper handling JWT Bearer injection, `AbortController` 25s request timeouts, structured validation errors, and 401 session expiry redirects.
- **Zero client-side AI or secrets**: Verified automatically in CI by `scripts/lint.mjs`, which fails if any API keys or direct LLM provider calls appear in `src/`.
- **Editorial Swiss Ledger visual system**: Designed specifically for agency managing partners and BD leads rather than a generic blue-purple SaaS template. Uses warm archival paper (`#F5F2EB`) + ivory surfaces (`#FCFBF8`), deep forest spruce (`#195240`) primary, burnt terracotta (`#BE4726`) signal accent, `Newsreader` editorial display serif + `IBM Plex Sans` + `IBM Plex Mono`, a full-width dark architectural masthead (freeing horizontal room for the 5-column Kanban board), open hairline-divided layouts (avoiding repetitive floating rounded cards), and `prefers-reduced-motion` support.
- **Mobile + desktop usability**: Responsive slide-over navigation drawer (`AppLayout`), horizontally scrollable Kanban columns, and touch-friendly dialogs/sheets work cleanly on both laptop and phone viewports.

## 3. Data model & API contract
The relational PostgreSQL + `pgvector` schema lives in `sales-copilot-backend`. This frontend consumes strictly typed DTOs defined in `src/types/crm.ts` and `src/types/mcp.ts` via `VITE_API_BASE_URL`:
- Auth: `POST /v1/auth/login`, `GET /v1/auth/me`, `POST /v1/auth/logout`
- Workspace: `GET /v1/workspace/bootstrap`, `PATCH /v1/workspace/settings`, `GET /v1/workspace/ai-usage`, `POST /v1/workspace/reset-demo`
- CRM: `/v1/deals`, `/v1/deals/{id}/stage`, `/v1/deals/{id}/notes/extract`, `/v1/deals/{id}/notes`, `/v1/deals/{id}/pre-call-brief`, `/v1/contacts`, `/v1/followups`
- MCP Admin: `/v1/mcp/config`, `/v1/mcp/status`, `/v1/mcp/tokens`, `/v1/mcp/tokens/regenerate`, `/v1/mcp/tools`, `/v1/mcp/tools/test`, `/v1/mcp/confirmations`

## 4. Where AI is used and how
- The frontend never calls LLMs directly. Instead, it triggers server-side Cerebras (`qwen-3.8-27b`) extraction (`POST /v1/deals/{id}/notes/extract`) and pre-call brief generation (`POST /v1/deals/{id}/pre-call-brief`), displays model provenance (`Cerebras` vs `Validated Fallback`, latency, estimated USD cost), and requires explicit user approval in `FollowUpReviewModal` before calling `POST /v1/deals/{id}/notes`.

## 5. How I handled messy input & failure states
- **Loading states**: Initial workspace sync skeleton, per-button spinners during login, extraction, note save, token rotation, and pre-call brief generation.
- **Empty states**: Explicit empty states for empty pipeline columns, zero search matches, empty follow-up filters, and empty MCP confirmation queue.
- **Error states**: Top-level alert banner with one-click **Retry** when backend is unreachable, inline login error alerts, destructive toast notifications for 4xx/5xx/409 validation errors, and 25s request timeouts via `AbortController`.

## 6. Architecture and deployment
- **Docker**: Multi-stage Node 20 -> Nginx 1.27 Alpine build (`Dockerfile`, `nginx.conf` with SPA `try_files` routing and security headers).
- **Vercel**: Root directory `.` using `vercel.json` SPA rewrites and security headers, configured with a single env var (`VITE_API_BASE_URL`).

## 7. Cost and limits
- Static frontend hosting runs within Vercel's Hobby/Pro free tier; AI inference and database costs are metered and tracked on the backend (visible under `/settings` → **AI Inference & Cost Accounting**).

## 8. What I skipped and what I'd add next
- Skipped: Optimistic UI rollback queues, offline IndexedDB caching, and Playwright visual E2E tests.
- Next: Add generated TypeScript API types directly from `sales-copilot-backend`'s `/openapi.json` and Playwright browser smoke tests against preview deployments.

## 9. Demo steps and what happened in each
1. Opened `/login`, clicked **Sign in with demo account** (`ananya@salespilot.io`) — authenticated against FastAPI JWT and hydrated the 25-deal pipeline board.
2. Tested hybrid semantic search (`"legal security MSA redlines"`), stage moves, and Won/Lost confirmation dialog.
3. Filtered `/contacts` for **Rahul Mehta** — verified side-by-side disambiguation of **BrightWave Agency** (`DL-1012`) and **PixelCraft Studio** (`DL-1007`).
4. Opened `DL-1012`, ran **Pre-call brief** and **Add Note → Review & Extract Follow-ups** — edited extracted items in modal and confirmed save.
5. Opened `/mcp-admin` — toggled live tools, generated/rotated hashed Bearer tokens, executed all 4 tools in the Tool Tester, and confirmed a staged MCP note from the Pending Confirmations Queue.
6. Checked `/settings` — verified live AI token & cost accounting telemetry.
