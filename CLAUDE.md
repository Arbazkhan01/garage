# CLAUDE.md

Guidance for Claude Code (and other AI agents) working in this repository.

## ⛔ Git / GitHub rule (highest priority)

**Never run any git or GitHub operation that touches a remote, or changes history, without the owner's explicit permission in that same conversation.** This includes (not limited to):

- `git push`, `git pull`, `git fetch`, `git clone`, `git remote ...`
- `git commit`, `git merge`, `git rebase`, `git reset`, `git checkout`/`switch` of branches, `git stash`, `git tag`
- Any `gh` CLI command (PRs, issues, releases, repo settings)
- Creating, deleting, or force-pushing branches

Always ask first, state exactly what command will run, and wait for a "yes". Approval for one operation does **not** carry over to the next. Read-only local commands (`git status`, `git diff`, `git log`) are fine.

## Project in one paragraph

**TORQX AUTOCARE** is a car service center website + workshop management platform for a garage in Pune. It was generated with **Google AI Studio (Build mode)** and is split into two folders:

- **`frontend/`**: React 19 + Vite 6 + Tailwind v4 + TypeScript. Talks to the backend through `frontend/src/services/*` (JWT login, data cached in `DataStore`). Set `VITE_API_URL` (default `http://127.0.0.1:8000`). Marketing content and the vehicle/pricing catalogue are still bundled static data.
- **`backend/`**: Python FastAPI + SQLAlchemy + MySQL REST API that reimplements the frontend's services server-side (JWT auth, role checks, pricing, stock, invoices). **The frontend is connected to it** (the backend must be running for login, booking and the portals). See [backend/README.md](backend/README.md).

See [ARCHITECTURE.md](ARCHITECTURE.md) for the full map.

## Commands

Frontend (run inside `frontend/`):

```bash
npm install          # install deps (bun.lock also exists; npm is the default)
npm run dev          # dev server on http://localhost:3000
npm run build        # production build → dist/
npm run preview      # preview the build
npm run lint         # tsc --noEmit (type check only, no ESLint)
```

Backend (run inside `backend/`, venv active; needs MySQL, see `backend/.env.example`):

```bash
pip install -r requirements.txt
python -m scripts.seed                      # create tables + demo data (--reset drops everything!)
uvicorn app.main:app --reload --port 8000   # API + Swagger at /docs
pytest -q                                   # uses a temp SQLite DB, never touches MySQL
```

The frontend has no tests; `npm run lint` passes with no type errors. The backend has an API test suite in `backend/tests/`.

After editing `frontend/src/data/*`, regenerate the backend seed file: `cd frontend && npx tsx ../backend/scripts/export_seed_data.mts`. Business rules live in `backend/app/services/`; the frontend services are thin API clients plus a read cache.

## Where things live

| Need to change... | Go to |
|---|---|
| **Garage name, logo text, phone, WhatsApp, email, address, hours, map link/embed, UPI, website URL** | **`frontend/site.config.ts` (single source)**. Code reads it via `BRAND_INFO` (`frontend/src/config/brand.ts` derives phone digits, hours text, etc.). Never hardcode these in components. |
| Home page section order | `HomePage` in `frontend/src/App.tsx` |
| Routes | `frontend/src/App.tsx` |
| Nav links | `navLinks` in `frontend/src/components/Navbar.tsx` |
| Services shown on the marketing site | `SERVICES_DATA` in `frontend/src/data/automotiveData.ts` |
| Booking prices, add-ons, coupons, pickup/drop prices | `frontend/src/data/pricingData.ts`, `frontend/src/services/pricingService.ts` |
| Car brands/models/variants | `frontend/src/data/vehicleData.ts` |
| Stats, gallery, before/after, testimonials, process steps | `frontend/src/data/automotiveData.ts` |
| Service status flow | `frontend/src/services/serviceStateMachine.ts` |
| Colors / fonts / global CSS utilities | `frontend/src/index.css`, fonts in `index.html` |
| SEO: default meta, LocalBusiness JSON-LD, robots.txt, sitemap.xml | Generated from `site.config.ts` by `frontend/vite.site-config-plugin.ts` (`%SITE_*%` placeholders in `index.html`) |
| Favicon, app icon, social share image | `frontend/public/`; regenerate with `python scripts/make_brand_images.py` (in `frontend/`) after changing the name |
| Per-page title/description/noindex | `PAGE_META` in `frontend/src/components/RouteMeta.tsx` |

## Conventions

- Components: one per file in `frontend/src/components/`, named exports (`export const Hero = ...`), `.tsx`.
- Services: static classes (`BookingService.getAllBookings()`), one per domain in `frontend/src/services/`. Components call services directly; there is no global state library.
- Data comes from the API: services read synchronously from `DataStore` (filled by `DataStore.refresh()` after login) and mutations are `async` calls that refresh it. Show failures with `reportError(err)`. There is no `localStorage` data layer any more (only the JWT in `torqx_token`).
- Types live in the single file `frontend/src/types.ts`.
- Styling is Tailwind utility classes inline, with hard-coded hex colors (accent `#ff5500`, background `#0a0c10`). Fonts: `font-display` and h1/h2 use Fraunces; `font-tech` and body use Plus Jakarta Sans (mapped in `index.css`).
- Icons come from `lucide-react`; animations from `motion` (`motion/react`).
- Routes other than the home page are `React.lazy` loaded in `App.tsx`; add new pages the same way to keep the home bundle small.
- Path alias `@/` points to the project root (not `frontend/src/`).

## Gotchas

- **Auth**: real JWT login against the backend. Demo accounts (password `password123`) come from `python -m scripts.seed`; logged-out visitors are guests (no default user).
- **Data is per-browser**: a booking made on one device is invisible on another. Changing demo data in `frontend/src/data/*` won't show up for a browser that already has seeded `localStorage`. Clear storage or use the dev role switcher's reset.
- **Status strings are messy**: `ServiceStatus` accepts both `UPPER_CASE` and `lower_case` variants. Use `ServiceStateMachine.normalizeStatus()` before comparing.
- `DevelopmentRoleSwitcher` renders only in dev (`import.meta.env.DEV`), so it doesn't appear in production builds.
- Unused leftovers: `RegisterPage`, `ForgotPasswordPage`, and `RoleSwitcherBar` components aren't routed or imported. `@google/genai`, `express`, and `dotenv` are installed but unused (AI Studio template defaults).
- `frontend/vite.config.ts` has an AI Studio media plugin and an HMR toggle (`DISABLE_HMR`). Leave them unless the project moves off AI Studio.
- After changing `site.config.ts`, re-run the seed export (it stores `brand_info` in the backend `settings` table, used for customer notifications).
- Internal identifiers still use the old TORQX prefix on purpose: booking/job-card IDs (`TORQX-2026-...`), coupon `TORQX10`, demo logins `*@torqx.com`, storage keys `torqx_*`. Changing them needs backend + seed changes.
- `TORQX_PROJECT_GUIDE.html` (root + `public/`) is an AI-generated blueprint document, not part of the app.
