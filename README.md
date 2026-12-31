# SalesPilot Frontend — Agency Pipeline CRM & MCP Admin Console

Responsive React 18 + TypeScript + Vite + Tailwind web application for **SalesPilot**, connected to the companion FastAPI + PostgreSQL (`pgvector`) backend repository [**`sales_copilot_backend`**](https://github.com/vivekdodiya-e2m/sales_copilot_backend).

> **Polyrepo Architecture:** This repository ([`sales_copilot_frontend`](https://github.com/vivekdodiya-e2m/sales_copilot_frontend)) contains only the frontend web app (deployable directly to Vercel). All REST endpoints, JWT auth, PostgreSQL + `pgvector` tables, Groq (`openai/gpt-oss-20b`) AI calls, and the Streamable HTTP `/mcp` server live in [**`sales_copilot_backend`**](https://github.com/vivekdodiya-e2m/sales_copilot_backend).

---

## Live Demo & Login

| Service | Host | URL |
|---|---|---|
| Frontend Web App | Vercel | *Deploy this repo on Vercel (`vercel.json`) and update this URL* |
| Companion Backend API | Railway | [GitHub: `sales_copilot_backend`](https://github.com/vivekdodiya-e2m/sales_copilot_backend) (`VITE_API_BASE_URL`) |

### Demo Credentials
- **Email**: `ananya@salespilot.io`
- **Password**: `SalesPilotDemo2026!`
- The login screen also provides a one-click **Sign in with demo account** button.

### UI Preview
> Capture a screenshot of `/pipeline` or `/mcp-admin` once deployed and save it at `docs/screenshot-pipeline.png`:
>
> `![SalesPilot Web UI](docs/screenshot-pipeline.png)`

---

## Key Views

- **Login (`/login`)**: JWT session login with accessible error alerts and one-click demo access.
- **Pipeline (`/pipeline`)**: 6-stage distribution visualization (`Lead`, `Qualified`, `Proposal`, `Negotiation`, `Won`, `Lost`), compact sortable opportunity table + 6-column Kanban board, universal drag-and-drop with explicit confirmation modal, hybrid `pgvector` search, and **New Deal** modal for all 6 stages.
- **Deal Detail (`/deals/:dealId`)**: Full company/contact context, 3-month call note timeline, **Pre-Call Brief (AI)** synthesis, and plain-English call note extraction with human review modal (`Confirm and Save` / `Cancel`).
- **Contacts (`/contacts`)**: Searchable table explicitly disambiguating duplicate names (**Rahul Mehta** at **BrightWave Agency** `DL-1012` vs **PixelCraft Studio** `DL-1007`).
- **Follow-ups (`/follow-ups`)**: Grouped into **Overdue**, **Due Today**, **Upcoming**, and **Completed** with one-click completion.
- **MCP Admin Console (`/mcp-admin`)**: Live server status toggle, SHA-256 Bearer token generation/rotation, Claude Desktop JSON snippets, per-tool switches, live Tool Tester, and Pending MCP Confirmations Queue.
- **Settings (`/settings`)**: Workspace configuration, AI inference token/cost accounting, and admin demo reset.

---

## Running Locally

### Option 1: Docker (pointing to local or Railway backend)
```bash
cp .env.example .env
# Set VITE_API_BASE_URL in .env (defaults to http://localhost:8000)
docker compose up --build
```
Open http://localhost:3000. *(To launch DB + backend + frontend together when both repos sit side-by-side, run `docker compose --profile fullstack up --build` inside `../sales_copilot_backend`.)*

### Option 2: Vite Dev Server
```bash
npm ci
npm run dev
```
Open http://localhost:5173 (ensure `sales-copilot-backend` is running on `VITE_API_BASE_URL`).

---

## Environment Variables (Names Only)

- `VITE_API_BASE_URL` — Base URL of the `sales-copilot-backend` FastAPI server (e.g. `http://localhost:8000` locally, or `https://<your-service>.up.railway.app` on Vercel).

---

## Running Lint, Typecheck, Tests & Build

```bash
npm run lint       # Static security & hygiene checks (zero leaked keys / client LLM calls)
npm run typecheck  # Strict TypeScript check (`tsc -b --noEmit`)
npm run test       # Unit tests (`node --test tests/*.test.mjs`)
npm run build      # Production Vite bundle to dist/
```

---

## Deploying to Vercel

1. Import [**`sales_copilot_frontend`**](https://github.com/vivekdodiya-e2m/sales_copilot_frontend) into Vercel with **Root Directory** set to `.` (default).
2. Add environment variable `VITE_API_BASE_URL=https://<your-railway-backend-domain>`.
3. Deploy (`vercel.json` configures SPA routing rewrites and security headers automatically).
4. Add your live Vercel URL to `CORS_ORIGINS` in the Railway backend service and update the Live Demo table above.
