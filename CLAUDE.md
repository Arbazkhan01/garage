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

**TORQX AUTOCARE** is a car service center website + workshop management platform for a garage in Pune. It was generated with **Google AI Studio (Build mode)** and is a **frontend-only prototype**: React 19 + Vite 6 + Tailwind v4 + TypeScript, with all data persisted in the browser's `localStorage` (seeded from demo data). There is no backend, no real auth, and no real payments. See [ARCHITECTURE.md](ARCHITECTURE.md) for the full map.

## Commands

```bash
npm install          # install deps (bun.lock also exists; npm is the default)
npm run dev          # dev server on http://localhost:3000
npm run build        # production build → dist/
npm run preview      # preview the build
npm run lint         # tsc --noEmit (type check only, no ESLint)
```

There are no tests. `npm run lint` currently reports 1 known type error in `src/data/demoData.ts` (an inspection report missing `tyres` and `battery`).

## Where things live

| Need to change... | Go to |
|---|---|
| Garage name, phone, WhatsApp, email, address, hours, map link | `BRAND_INFO` in `src/data/automotiveData.ts` |
| Home page section order | `HomePage` in `src/App.tsx` |
| Routes | `src/App.tsx` |
| Nav links | `navLinks` in `src/components/Navbar.tsx` |
| Services shown on the marketing site | `SERVICES_DATA` in `src/data/automotiveData.ts` |
| Booking prices, add-ons, coupons, pickup/drop prices | `src/data/pricingData.ts`, `src/services/pricingService.ts` |
| Car brands/models/variants | `src/data/vehicleData.ts` |
| Stats, gallery, before/after, testimonials, process steps | `src/data/automotiveData.ts` |
| Service status flow | `src/services/serviceStateMachine.ts` |
| Colors / fonts / global CSS utilities | `src/index.css`, fonts in `index.html` |
| SEO title/meta | `index.html` |

## Conventions

- Components: one per file in `src/components/`, named exports (`export const Hero = ...`), `.tsx`.
- Services: static classes (`BookingService.getAllBookings()`), one per domain in `src/services/`. Components call services directly; there is no global state library.
- All persistence goes through `StorageService.get/set` with keys from `STORAGE_KEYS`. Don't call `localStorage` directly in new code.
- Types live in the single file `src/types.ts`.
- Styling is Tailwind utility classes inline, with hard-coded hex colors (accent `#ff5500`, background `#0a0c10`). Fonts: `font-display` (Syne), `font-tech` (Chakra Petch), body Plus Jakarta Sans.
- Icons come from `lucide-react`; animations from `motion` (`motion/react`).
- Path alias `@/` points to the project root (not `src/`).

## Gotchas

- **Fake auth**: demo users live in `src/services/authService.ts` with password `password123`; any password ≥ 6 chars is accepted. Don't treat this as security.
- **Data is per-browser**: a booking made on one device is invisible on another. Changing demo data in `src/data/*` won't show up for a browser that already has seeded `localStorage`. Clear storage or use the dev role switcher's reset.
- **Status strings are messy**: `ServiceStatus` accepts both `UPPER_CASE` and `lower_case` variants. Use `ServiceStateMachine.normalizeStatus()` before comparing.
- `DevelopmentRoleSwitcher` renders only in dev (`import.meta.env.DEV`), so it doesn't appear in production builds.
- Unused leftovers: `RegisterPage`, `ForgotPasswordPage`, and `RoleSwitcherBar` components aren't routed or imported. `@google/genai`, `express`, and `dotenv` are installed but unused (AI Studio template defaults).
- `vite.config.ts` has an AI Studio media plugin and an HMR toggle (`DISABLE_HMR`). Leave them unless the project moves off AI Studio.
- `TORQX_PROJECT_GUIDE.html` (root + `public/`) is an AI-generated blueprint document, not part of the app.
