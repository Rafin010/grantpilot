# GrantPilot

> **"From tender notice to winning proposal, in hours not weeks."**

GrantPilot helps NGOs, startups, and IT services teams turn grant calls, RFPs, and tenders into evidence-linked compliance checklists, draft proposals, reviewed sections, and readiness-checked submissions.

## Live Links
- **Live Demo (Vercel):** https://grantpilot-app-five.vercel.app
- **Public GitHub Repo:** https://github.com/Rafin010/grantpilot
- **Verified Features Page:** https://grantpilot-app-five.vercel.app/features
- **LLM Summary (`llms.txt`):** https://grantpilot-app-five.vercel.app/llms.txt
- **Full AI Reference (`llms-full.txt`):** https://grantpilot-app-five.vercel.app/llms-full.txt
- **Pricing Hypothesis (`pricing.md`):** https://grantpilot-app-five.vercel.app/pricing.md
- **XML Sitemap:** https://grantpilot-app-five.vercel.app/sitemap.xml

## Architecture
- **Frontend (`/src`):** React 18 + TypeScript + Vite + Tailwind CSS + React Router + Lucide Icons. Deployed on Vercel with SPA route rewrites (`vercel.json`).
- **Backend (`/backend`):** Cloudflare Workers + Hono (TypeScript) + Cloudflare D1 (SQLite) schema (`backend/schema.sql`) and full REST API under `/api`.
- **Resilient Data Layer:** The frontend reads `VITE_API_URL` to connect to the Cloudflare Worker API. When `VITE_API_URL` is unset or unreachable, it falls back seamlessly to the seeded browser `localStorage` store so the demo never shows a blank screen.

## Safety Boundary & Honesty
- GrantPilot drafts and checks. It **never** submits proposals externally and **never** invents organization facts.
- Every automated extraction, fit check, and draft generation uses a deterministic rule-based fallback and labels outputs honestly: `"Rule-based fallback - not AI-generated."`
- All seeded opportunities, registrations, and budgets are clearly labelled `SIMULATED`.
- Business model (hypothesis, not traction): per-organization subscription with seats; usage pricing for high-volume bid teams.

## Running Locally

### Frontend
```bash
npm install
npm run dev
```
Build for production:
```bash
npm run build
```

### Backend (Cloudflare Workers + Hono + D1)
```bash
cd backend
npm install
npx wrangler login
npx wrangler d1 create grantpilot-db
# Update database_id in backend/wrangler.toml
npx wrangler d1 execute grantpilot-db --remote --file=./schema.sql
npx wrangler deploy
```
Then connect the Vercel frontend to your deployed Worker URL:
```bash
vercel env add VITE_API_URL production
vercel --prod --yes
```

## Key API Endpoints (`/backend/src/index.ts`)
- `GET /api/health` — service status, version, D1 connectivity
- `GET /api/state` — full hydrated workspace state (auto-seeds on fresh DB)
- `GET/POST /api/opportunities` — list & create opportunities
- `POST /api/opportunities/:id/extract` — rule-based requirement extraction + fit check
- `POST /api/opportunities/:id/draft` — generate section-by-section proposal draft
- `POST /api/opportunities/:id/checklist/:itemId/toggle` — toggle compliance item
- `POST /api/opportunities/:id/sections/:secId/transition` — RBAC-enforced section review workflow
- `POST /api/opportunities/:id/transition` — strict state machine & READY gate enforcement
- `POST /api/opportunities/:id/submission` — record manual external submission
- `GET/POST/PUT/DELETE /api/library` — reusable Answer Library CRUD
- `GET/PUT /api/profile` — Organization Profile single source of truth
- `GET /api/analytics` & `GET /api/audit` — computed metrics & audit trail
- `POST /api/reset` — idempotent demo data reset
HELLO WORD

