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

**Car On Mechanic** is a car service center website + workshop management platform for a garage in Pune. It is split into two folders:

- **`frontend/`**: React 19 + Vite 6 + Tailwind v4 + TypeScript. Talks to the backend through `frontend/src/services/*` (JWT login, data cached in `DataStore`). Set `VITE_API_URL` (default `http://127.0.0.1:8000`). Marketing content and the vehicle/pricing catalogue are still bundled static data.
- **`backend/`**: Python FastAPI + SQLAlchemy + MySQL REST API that reimplements the frontend's services server-side (JWT auth, role checks, pricing, stock, invoices). **The frontend is connected to it** (the backend must be running for login, booking and the portals). See [backend/README.md](backend/README.md).

See [ARCHITECTURE.md](ARCHITECTURE.md) for the full map.

## Commands

Frontend (run inside `frontend/`):

```bash
npm install          # install deps
npm run dev          # dev server on http://localhost:3000
npm run build        # production build + prerender of public pages → dist/
npm run preview      # serve the build with production-style routing
npm run images       # images-src/ → responsive WebP in public/images/ (needs Pillow)
npm run lint         # tsc --noEmit (type check only, no ESLint)
npm run test:e2e     # Playwright browser tests of the public site (Python: pip install pytest playwright); run npm run build first
```

Backend (run inside `backend/`, venv active; needs MySQL, see `backend/.env.example`):

```bash
pip install -r requirements.txt
python -m scripts.seed                      # alembic upgrade head + demo data (--reset drops everything!) - dev only
python -m scripts.setup_production --owner-email ... --owner-name ...   # LIVE DB: catalogue + owner login, no demo data (DEPLOYMENT.md)
alembic upgrade head                        # apply schema migrations (every deploy)
alembic revision --autogenerate -m "..."    # after changing app/models.py; tests/test_migrations.py fails if you forget
uvicorn app.main:app --reload --port 8000   # API + Swagger at /docs
pytest -q                                   # uses a temp SQLite DB, never touches MySQL
```

The frontend has browser tests in `frontend/e2e/` (pytest + Playwright against the production build, API calls mocked, no backend needed); `npm run lint` passes with no type errors. The backend has an API test suite in `backend/tests/`.

After editing `frontend/src/data/*`, regenerate the backend seed file: `cd frontend && npx tsx ../backend/scripts/export_seed_data.mts`. Business rules live in `backend/app/services/`; the frontend services are thin API clients plus a read cache.

## Where things live

| Need to change... | Go to |
|---|---|
| **Garage name, logo text, phone, WhatsApp, email, address, hours, map link/embed, UPI, website URL, warranty text, social/Google review links, GA4 ID** | **`frontend/site.config.ts` (single source)**. Code reads it via `BRAND_INFO` (`frontend/src/config/brand.ts` derives phone digits, hours text, etc.). Never hardcode these in components. |
| Home page section order | `HomePage` in `frontend/src/App.tsx` |
| Routes | `frontend/src/App.tsx` |
| Nav links | `navLinks` in `frontend/src/components/Navbar.tsx` |
| Services shown on the marketing site | `SERVICES_DATA` in `frontend/src/data/automotiveData.ts`. Their "From ₹" price and the quick-booking service come from the catalogue via the map in `frontend/src/config/serviceCatalog.ts` |
| Home page price list | `PriceListSection.tsx` (`LISTED_SERVICES`), prices live from the catalogue |
| Home page offer banner, numbers strip, "Meet the team" | **The DB**, edited in the admin Website tab (`content.manage`, owner-only by default): `backend/app/routers/site_content.py` saves settings `site_offer`/`site_stats`/`site_team` (public via `/api/settings`); frontend `services/siteContentStore.ts` (`useSiteContent()`: bundled text from `automotiveData.ts` on the first render, live content after), `admin/AdminWebsiteTab.tsx` + `AdminOfferEditor`/`AdminStatsEditor`/`AdminTeamEditor`. Search engines see the new text only after the next build. The "Customer reviews" section shows approved DB reviews (Reviews tab), the bundled testimonials while there are none |
| Booking prices, add-ons, pickup/drop prices | **The DB** (admin Pricing tab, `PUT /api/catalog/...` with `pricing.manage`). The frontend reads them through `CatalogStore`/`useCatalog()` (`frontend/src/services/catalogStore.ts`); `frontend/src/data/pricingData.ts` is only the seed and the offline fallback. Formula: `pricingService.ts` + `backend/app/services/pricing.py` (keep them in step) |
| Credit (car leaves with money owed), Dues list, advances before the bill, waivers, old dues at handover, payment reminders | `backend/app/services/dues.py` (`assert_covered` is the one delivery gate and also counts the customer's old dues; waivers `waive`/`undo_waiver`; only `credit.approve` = owner decides or waives), `services/reminders.py` (Remind today list, Call personally list, daily 10:00 IST job `run_daily` started in `main.py`), `invoices.allocate` (handover money pays old bills first), `routers/dues.py`, `invoices.record_prebill`/`apply_prebill`; frontend `services/dueService.ts`, counter `tracker/TrackerHandoverModal.tsx`, driver `driver/DriverCreditRequest.tsx`, owner `admin/AdminDueApprovals.tsx`, `admin/AdminDuesTab.tsx` (+ `AdminRemindToday`, `AdminCallList`, `AdminWaiveModal`), `admin/AdminAdvanceModal.tsx`. Balance is always `total - paid - waived` (`invoices._remaining`; `refresh_status` sets `paid`/`settled`) |
| Advance before work starts (Part 3), insurance claims and the insurer's share (Part 4) | `backend/app/services/advances.py` (`requirement`, `mark_work_started` is the gate, called from `jobcards.sync_booking` and `bookings.update_status_without_job_card` on the FIRST move to WORK_IN_PROGRESS via `bookings.work_started_at`; rules in settings `advance_rules`, edited in the Pricing tab), `services/insurance.py` + `routers/insurance.py` (cashless `invoices.insurer_share` is part of `_remaining`, so insurer money is never the customer's debt; insurer payments are gateway `insurer`, never in `paid_amount`); frontend `tracker/TrackerAdvanceModal.tsx`, `admin/AdminAdvanceRules.tsx`, `tracker/TrackerInsuranceCard.tsx`, `admin/AdminInsuranceReceivables.tsx`, `payment/InsuranceLine.tsx` |
| Adding, renaming, retiring service bays | `backend/app/services/bays.py` + routes in `routers/workshop.py` (`workshop.setup`, owner-only by default); frontend `admin/AdminBaysTab.tsx`, `AdminBayEditorModal.tsx`. Bays are never deleted: retired bays (`active = False`) drop out of slot capacity (`bookings.bay_capacity`), retiring moves upcoming bookings to free bays and is refused if a car is in the bay or a slot would overflow; `bookings.ensure_bay_in_use` stops new work going to a retired bay. Bookings and job cards refer to bays by name, so renaming moves open ones with it. Technicians are added as logins in Staff & access (role technician) |
| Voiding a wrong bill, refunds, counter discounts and the staff discount limit | `backend/app/services/billing.py` (+ routes in `routers/invoices.py`, `/api/discount-rules` in `routers/catalog.py`). Void (`invoices.void`): the bill stays with status `void` (never the booking's current bill: `invoices.find_for_booking`, `ensure_not_void`), its confirmed payments go back to the booking and attach to the fresh bill made at once from the job card (or booking). Refund (`invoices.void`): pays out `refund_due` (= `extra_received`, money above the bill, + anything paid above the customer's part; set in `refresh_status`). Discount: `invoices.manage` up to the owner's % (`discount_rules` setting, default 5), any amount with `discounts.approve`; only on a bill nobody has paid towards. Frontend `admin/AdminInvoicesTab.tsx` + `AdminVoidInvoiceModal`, `AdminRefundModal`, `AdminDiscountModal`, `AdminDiscountRules` |
| Bill PDF, job card receipt PDF and quotation PDF, their share links and WhatsApp send; the letterhead, footer, GSTIN, company sign and stamp, and the show/hide switches | `backend/app/services/pdf_kit.py` (shared page, font, letterhead; fonts in `app/assets/fonts/`), `services/bill_pdf.py` (bill), `services/job_card_pdf.py` (customer's vehicle receipt: work, estimate, signatures; routes `/api/job-cards/{ref}/pdf`, `/share-link`, `/share-link/renew` with `jobcards.manage`, public `GET /api/job-card-receipts/{token}` in `routers/bills.py`; `job_cards.share_token` hidden like the invoice one), `services/quotation_pdf.py` (quotation: items, GST, total, status stamp, how to approve; routes `/api/bookings/{id}/quotation/pdf`, `/share-link` (anyone who can see the booking), `/share-link/renew` (`bookings.manage`), public `GET /api/quotations/{token}` in `routers/bills.py`; `quotations.share_token`), `services/bill_settings.py` (setting `bill_settings`, empty fields fall back to `brand_info`; edited with `bills.setup`, owner-only by default; `show` = per-document on/off switches (`schemas.BillShowIn`, all on by default) read by each PDF; sign and stamp images in their own setting `bill_images` (never in public `/api/settings`), uploaded via `PUT/DELETE /api/bill-settings/images/{signature|stamp}`, checked and re-saved as PNG with Pillow; printed by `pdf_kit.company_sign` / `sign_images`), `routers/bills.py` (`/api/bill-settings`, public rate-limited `GET /api/bills/{token}`), `routers/invoices.py` (`/{ref}/pdf`, `/{ref}/share-link`, `/{ref}/share-link/renew`). `invoices.share_token` is a secret: hidden from every invoice JSON (`utils._HIDDEN`). Each bill keeps the GSTIN it was made with; the old placeholder `27AAACT2026Q1Z5` is never shown. Frontend `payment/DocShareButtons.tsx` (Download / Share / WhatsApp / New link for any document) with `BillShareButtons`, `JobCardShareButtons` (admin job card pop-up, tracker header), `QuotationShareButtons` (tracker Quote tab; staff get the phone from `DataStore` because the tracking API leaves it out), `BillShareModal`, `ShareRenewLinkModal`; `Api.pdf` + `saveFile` in `apiClient.ts`; `admin/AdminBillLetterhead.tsx` (+ `AdminSignStamp`, `AdminPdfSwitches`) |
| Coupons | Admin Coupons tab (DB); `INITIAL_COUPONS` in `pricingData.ts` is the seed |
| Car brands/models/variants, adding/hiding services and add-ons | **The DB**, edited in the admin Catalogue tab (`catalog.manage`, owner-only by default): `backend/app/services/catalog_admin.py` + `routers/catalog_admin.py`; frontend `services/catalogAdminService.ts`, `admin/AdminCatalogTab.tsx` and its editors. Nothing is deleted, only hidden (brand/add-on `active`, service `active`, `"hidden"` on models/variants in the brand JSON); hidden models still price for old cars. Car pickers read `CatalogStore.pickableBrands` / `useCatalog().brands`; `frontend/src/data/vehicleData.ts` is only the seed and offline fallback |
| Gallery, before/after, process steps (and the bundled fallback for offer, stats, team, testimonials) | `frontend/src/data/automotiveData.ts` |
| Service status flow | `frontend/src/services/serviceStateMachine.ts` |
| Colors / fonts / global CSS utilities | `frontend/src/index.css`, fonts in `index.html` |
| SEO: default meta, LocalBusiness JSON-LD, robots.txt, sitemap.xml | Generated from `site.config.ts` by `frontend/vite.site-config-plugin.ts` (`%SITE_*%` placeholders in `index.html`) |
| Favicon, app icon, social share image | `frontend/public/`; regenerate with `python scripts/make_brand_images.py` (in `frontend/`) after changing the name |
| Per-page title/description/noindex | `PAGE_META` in `frontend/src/components/RouteMeta.tsx` |
| Public/prerendered pages, service & area landing pages, sitemap list | `frontend/src/config/seoRoutes.ts` (pages in `frontend/src/components/seo/`) |
| Marketing photos | Originals in `frontend/images-src/`, run `npm run images`; use `responsiveImage()` from `frontend/src/config/images.ts` in `<img>` |
| Roles, permission keys, presets | `backend/app/permissions.py` (mirror the keys in `Permission` in `frontend/src/types.ts` and `frontend/src/services/permissions.ts`) |
| API rate limits | `backend/app/ratelimit.py` + `dependencies=[Depends(rate_limit(...))]` on routes |
| Payments (UPI claim + staff verify, Razorpay) | `backend/app/services/invoices.py` (`_settle` is the only place an invoice gets paid), `routers/payments.py`, `services/razorpay.py`; frontend `services/paymentService.ts`, `components/payment/PayInvoicePanel.tsx`, admin `AdminPaymentQueue.tsx`. Razorpay is on only when the `RAZORPAY_*` keys are set (`backend/.env.example`). `ONLINE_PAYMENTS=false` (the default) turns off all customer online payment: customers pay at handover, drivers record collections (`POST /api/driver/tasks/{id}/collect`, `components/driver/DriverCollectPayment.tsx`, gateway `driver`) and staff confirm them in the same queue |

## Conventions

- **Language: English everywhere in the product.** Code, identifiers, comments, commit messages, docs, API messages, emails/notifications, and all website/app text the user sees are in plain English (no Hinglish words like "udhaar", "baaki", "khata"). Hinglish is only for chatting with the owner. Exception: the Alembic revision id `0006_udhaar` stays as is (it may already be applied to a database).

- Components: one per file in `frontend/src/components/`, named exports (`export const Hero = ...`), `.tsx`. The platform screens (admin/customer/technician/driver dashboards, booking wizard, service tracker) are split into subfolders (`admin/`, `customer/`, `technician/`, `driver/`, `booking/`, `tracker/`; shared invoice payment UI in `payment/`): a `useXxx.tsx` hook with all state + handlers, one file per tab/step/pop-up taking `{ m }`, and a short shell file at the old path. Keep new UI files under ~200 lines.
- Accessibility helpers live in `frontend/src/components/a11y.ts`: `useDialogA11y` for every pop-up (with `role="dialog"`, `aria-modal`, `aria-labelledby`), `clickableProps` for clickable non-button cards. Every `<label>` needs `htmlFor` + matching `id`.
- Services: static classes (`BookingService.getAllBookings()`), one per domain in `frontend/src/services/`. Components call services directly; there is no global state library.
- Data comes from the API: services read synchronously from `DataStore` (filled by `DataStore.refresh()` after login) and mutations are `async` calls that refresh it. Show failures with `reportError(err)`. There is no `localStorage` data layer any more (only the JWT in `torqx_token`).
- Types live in the single file `frontend/src/types.ts`.
- Styling is Tailwind utility classes inline, with hard-coded hex colors (accent `#ff5500`, background `#0a0c10`). Fonts: `font-display` and h1/h2 use Fraunces; `font-tech` and body use Plus Jakarta Sans (mapped in `index.css`).
- Icons come from `lucide-react`; animations from `motion`: always `import { m as motion } from 'motion/react'` (never the full `motion` export). `App.tsx` wraps everything in `<LazyMotion strict>` and loads the animation features from `src/motionFeatures.ts` after first paint; a plain `motion.div` from the full export throws in strict mode.
- Routes other than the home page are `React.lazy` loaded in `App.tsx`; add new pages the same way to keep the home bundle small.
- Path alias `@/` points to the project root (not `frontend/src/`).

## Gotchas

- **Roles & permissions**: `admin` = owner (everything), `staff` = office account limited to the keys in `users.permissions`, `technician` = only assigned jobs (plus their own bay/shift/performance summary, `routers/technician.py`), `driver` = only their assigned pickups/drops (`/driver` portal, `routers/driver.py`), `customer`. Guard routes with `require_permission("x.manage")` (`deps.py`), never `role == "admin"`; only staff accounts and site settings stay `require_admin`. Access rules in `access.py` must name every role and deny the rest. `tests/test_staff.py::test_staff_without_permissions_is_denied_everywhere` checks every endpoint, so new endpoints need a guard (or an entry in its allow-list if they are public/self-service).
- **Schema changes go through Alembic** (`backend/alembic/versions/`). The API never creates tables; it refuses to start with `DEBUG=false` if the DB is behind.
- **Auth**: real JWT login against the backend. Demo accounts (password `password123`: `admin@` owner, `priya@`/`neha@`/`amit@` staff (manager/front desk/accountant presets), `rahul@` technician, `ramesh@` driver, `vikram@` customer, all `@torqx.com`) come only from `python -m scripts.seed` on an empty DB (the real DB has none: create accounts in Staff & access); logged-out visitors are guests (no default user).
- **Status strings are messy**: `ServiceStatus` accepts both `UPPER_CASE` and `lower_case` variants. Use `ServiceStateMachine.normalizeStatus()` before comparing.
- **Prerendering**: `npm run build` renders the pages in `PRERENDER_PATHS` to static HTML (`scripts/prerender.mjs` via `src/entry-server.tsx`) and the browser hydrates them. Components on those pages must render the same on server and client: no `window`/`localStorage`/`Date.now()` during render (use `useEffect`). Those pages render without waiting for `AuthService.initialize()`. `App` has no router of its own (`main.tsx` adds `BrowserRouter`).
- `DevelopmentRoleSwitcher` renders only in dev (`import.meta.env.DEV`), so it doesn't appear in production builds.
- After changing `site.config.ts`, re-run the seed export (it stores `brand_info` in the backend `settings` table, used for customer notifications).
- Internal identifiers still use the old TORQX prefix on purpose: booking/job-card IDs (`TORQX-2026-...`), coupon `TORQX10`, demo logins `*@torqx.com`, storage keys `torqx_*`. Changing them needs backend + seed changes.
