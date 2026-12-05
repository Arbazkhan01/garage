# Architecture: Car On Mechanic

## 1. What this is

A single-page React app with two halves:

1. **Marketing website**: home page, services, about, contact. Its job is to get people to book a service.
2. **Workshop platform**: online booking, a live service tracker, and role-based portals covering the full job lifecycle: booking → inspection → quote → approval → parts → work → QC → delivery → invoice → payment. Portals: customer (`/dashboard`), owner and office staff (`/admin`, tabs limited by permissions), technician (`/technician`), driver (`/driver`).

The repository is split into `frontend/` (the React app; sections 2 to 12 describe it) and `backend/` (a FastAPI + MySQL REST API that owns the data and business rules; see section 13 and [backend/README.md](backend/README.md)).

Garage details (name, contact, address, hours, map, UPI, website URL) live in one file: `frontend/site.config.ts`.

## 2. Tech stack

| Layer | Choice |
|---|---|
| UI | React 19, TypeScript 5.8 |
| Build / dev server | Vite 6 (port 3000) |
| Styling | Tailwind CSS v4 (`@tailwindcss/vite`), custom utilities in `frontend/src/index.css` |
| Routing | `react-router-dom` v7 (`BrowserRouter`) |
| Animation | `motion` (Framer Motion successor) |
| Icons | `lucide-react` |
| Data | REST API in `backend/` (JWT auth), read-cached in the browser by `DataStore` |

## 3. Folder layout

```
garage/
├── frontend/
│   ├── site.config.ts         # Garage details: edit this to rebrand the whole site
│   ├── index.html             # HTML shell; %SITE_*% placeholders filled from site.config.ts
│   ├── vite.config.ts         # React + Tailwind + site-config plugin, vendor chunks
│   ├── vite.site-config-plugin.ts  # index.html meta/JSON-LD, robots.txt, sitemap.xml
│   ├── scripts/make_brand_images.py  # favicon / app icon / social image from the config
│   ├── public/                # favicon.svg, apple-touch-icon.png, og-image.png
│   ├── package.json, tsconfig.json
│   ├── .env.example           # VITE_API_URL
│   └── src/
│       ├── main.tsx           # React entry
│       ├── App.tsx            # Router, home page composition, global UI (toast, modals)
│       ├── index.css          # Tailwind import + theme tokens + glass/carbon utilities
│       ├── types.ts           # All domain types (~620 lines)
│       ├── components/        # 35 UI components (pages, sections, dashboards)
│       ├── config/brand.ts    # Derived brand values (BRAND_INFO) from site.config.ts
│       ├── services/          # Static-class API clients + DataStore read cache
│       └── data/              # Seed/demo data and static catalogues
└── backend/                   # FastAPI + SQLAlchemy + MySQL (section 13)
    ├── app/                   # main, models, schemas, services/, routers/
    ├── scripts/               # seed.py, export_seed_data.mts
    ├── seed_data/seed.json    # demo data exported from frontend/src/data
    └── tests/
```

## 4. Layers and data flow

```
 ┌────────────────────────────────────────────┐
 │  components/  (pages, sections, dashboards)│
 └──────────────────┬─────────────────────────┘
                    │ direct static calls, e.g. BookingService.createBooking()
 ┌──────────────────▼─────────────────────────┐
 │  services/  (thin API clients; reads come  │
 │   from DataStore, writes are async calls)  │
 └──────────────────┬─────────────────────────┘
                    │ apiClient (fetch + JWT)
 ┌──────────────────▼─────────────────────────┐
 │  backend/  FastAPI → SQLAlchemy → MySQL    │
 └────────────────────────────────────────────┘
```

- There's no Redux, Context store, or React Query. Components read from services into local `useState` and re-read after mutations.
- `AuthService.subscribe()` is the one pub/sub mechanism (for current-user changes).
- Cross-cutting side effects (audit log entries, notifications) happen on the backend, inside `backend/app/services/` (`log_action`, `notify_user`, `notify_admins`).
- Prices come from the DB through `CatalogStore` / `useCatalog()` (live after load, bundled `pricingData.ts` before that and when the API is down).

## 5. Routes (`frontend/src/App.tsx`)

| Path | Component | Access |
|---|---|---|
| `/` | `HomePage` (composed in App.tsx) | Public |
| `/services` | `ServicesPage` | Public |
| `/services/:serviceId` | `seo/ServiceDetailPage` (one per `SERVICES_DATA` item) | Public, prerendered |
| `/car-service/:areaSlug` | `seo/AreaPage` (one per `serviceAreas` in `site.config.ts`) | Public, prerendered |
| `/about` | `AboutPage` | Public |
| `/contact` | `ContactPage` | Public |
| `/book-service` | `BookingWizard` (inside `StandaloneBookingPage`) | Public |
| `/service/:bookingId` | `ServiceTracker` | Public (anyone with the ID) |
| `/login`, `/register`, `/forgot-password` | `LoginPage`, `RegisterPage`, `ForgotPasswordPage` | Public |
| `/track` | `TrackBookingPage` | Public |
| `/dashboard/*` | `CustomerDashboard` | role `customer` |
| `/admin/*` | `AdminDashboard` | roles `admin` (owner, everything) and `staff` (only the tabs their permissions allow) |
| `/technician/*` | `TechnicianDashboard` | role `technician` |
| `/driver/*` | `DriverDashboard` | role `driver` |
| `/set-password` | `SetPasswordPage` | any logged-in user whose account still has a temporary password |
| `*` | redirect to `/` | |

**Prerendering.** `npm run build` also renders `/`, `/services`, `/about`, `/contact` and every service/area page (`PRERENDER_PATHS` in `config/seoRoutes.ts`) to static HTML with per-page meta tags (`src/entry-server.tsx` + `scripts/prerender.mjs`). `main.tsx` hydrates that HTML; other routes start from the empty shell `dist/app.html`. Prerendered pages render as a guest straight away; other routes wait for `AuthService.initialize()`.

`RoleProtectedRoute` (`components/ProtectedRoute.tsx`) sends unauthenticated users to `/login`. A logged-in user with the wrong role is sent to their own portal (`homePath()` in `services/permissions.ts`); a user with `mustChangePassword` goes to `/set-password` first.

### Roles and permissions

| Role | Sees |
|---|---|
| `customer` | Own vehicles, bookings, quotes, invoices; pays by UPI (verified by staff) or Razorpay |
| `admin` | Owner: every permission, plus Staff & access and site settings (never grantable) |
| `staff` | `/admin` with only the tabs their permission keys allow (presets: Manager, Front desk, Accountant) |
| `technician` | Own job cards, bay status, shift and performance |
| `driver` | Own pickups and drops, one step at a time |

Permission keys live in `backend/app/permissions.py` (mirrored in `Permission` in `types.ts` and `services/permissions.ts`). The server enforces every rule; the frontend only hides what isn't allowed (`can(user, key)`).

Always-mounted global UI: `DevelopmentRoleSwitcher` (dev only), `Navbar`, `Footer`, `FloatingCTAs` (WhatsApp, scroll-to-top, mobile bar), `LegalModal`, `Toast`.

### Home page section order
`Hero → StatsStrip → ServicesSection → AboutSection → WhyChooseUs → ProcessTimeline → BeforeAfterSlider → GallerySection → TestimonialsSection → SpecialOffer → BookingSection (#booking) → ContactSection`

Clicking a service card pre-selects it in `BookingSection` and smooth-scrolls to `#booking` (75px navbar offset).

## 6. Components

**Marketing sections**: `Hero`, `StatsStrip`, `ServicesSection`, `AboutSection`, `WhyChooseUs`, `ProcessTimeline`, `BeforeAfterSlider`, `GallerySection`, `TestimonialsSection`, `SpecialOffer`, `BookingSection` (simple home-page booking form), `ContactSection`.

**Pages**: `ServicesPage`, `AboutPage`, `ContactPage`, `LoginPage`, `RegisterPage`, `ForgotPasswordPage`, `TrackBookingPage`. All routes except `/` are lazy-loaded.

**Platform**: each is a short shell file in `components/` plus a subfolder holding its pieces:
| Component | Subfolder | Purpose |
|---|---|---|
| `AdminDashboard` | `admin/` | Bookings, job cards, technicians (stats, shifts)/bays, inventory, part requests, invoices (UPI payments to verify, counter payments), pickup/drop (assign driver), Dues list (money owed, Remind today WhatsApp list, Call personally, owner's waivers, insurance receivables) + owner's credit approvals, advances, pricing editor, coupons, reviews, audit log, Staff & access (owner only) |
| `CustomerDashboard` | `customer/` | My vehicles, bookings, quotes approval, invoices/payments, notifications, service history |
| `BookingWizard` | `booking/` | Multi-step booking: vehicle → service → add-ons → slot → pickup/drop → price breakdown + coupon |
| `ServiceTracker` | `tracker/` | Public live status timeline, inspection report, quote, invoice for one booking |
| `TechnicianDashboard` | `technician/` | Assigned job cards, diagnosis, parts requests, photos, QC checklist, bay status (current bay, shift), my performance |
| `DriverDashboard` | `driver/` | Mobile-first list of the driver's own trips; call, maps and one button for the next step |
| (shared) | `payment/` | `PayInvoicePanel`: UPI QR + UTR claim, Razorpay checkout; used by the customer dashboard and the tracker |

Pattern (same in every subfolder):
- `useXxx.tsx` holds all state, data loading and handlers, and returns a model object. `XxxModel` is its type.
- One file per tab, wizard step or pop-up (`AdminBookingsTab`, `WizardSlotStep`, `TrackerPaymentModal`, …). Each takes `{ m }: { m: XxxModel }` and destructures only what it uses.
- The shell (`AdminDashboard.tsx` etc.) calls the hook once and renders the header, tab bar, and whichever panel is active. To add a tab, add state/handlers to the hook, create a panel file, and render it from the shell.
- Pop-ups use `useDialogA11y` and selectable cards use `clickableProps`, both from `components/a11y.ts`.

**Shared / infra**: `Navbar`, `Footer`, `FloatingCTAs`, `LegalModal`, `Toast`, `ProtectedRoute`, `DevelopmentRoleSwitcher`, `RouteMeta` (per-page title/description/noindex).

## 7. Services (`frontend/src/services/`)

| Service | Responsibility |
|---|---|
| `apiClient` | `fetch` wrapper (base URL `VITE_API_URL`, JWT bearer), `reportError()` / `showToast()` |
| `dataStore` | In-memory cache of the API data, filled by `DataStore.refresh()` after login; services read from it synchronously |
| `authService` | Login (email or phone), register, reset password, current user, role switch, subscribe |
| `adminService` | Admin-only API calls |
| `bookingService` | Create bookings, bay capacity / slot availability, status updates, assign technician/bay, inspection reports, quotations |
| `serviceStateMachine` | Allowed status transitions, labels, progress %, timeline step, status styling, `normalizeStatus()` |
| `jobCardService` | Job card lifecycle: create from booking, parts/labour, additional work approval, diagnosis, photos, QC, delivery, cancel |
| `inventoryService` | Parts CRUD, stock reserve/release/deduct, low/out-of-stock, part requests |
| `invoiceService` | Invoices; staff record counter payments |
| `paymentService` | UPI claims, Razorpay checkout, staff verify/reject queue, `upiLink()` |
| `catalogStore` | Live service/add-on/pickup prices (`useCatalog()`), `PricingAdminService` for the pricing editor |
| `permissions` | `can()`, `isOwner()`, `homePath()`, permission lists mirroring the backend |
| `staffService` | Owner: create/edit staff accounts, reset passwords |
| `driverService` | Driver: own trips, advance one step |
| `technicianService` | Technician summary (bay, shift, performance); admin stats and shift edits |
| `pricingService` | Price formula (same as `backend/app/services/pricing.py`) over the live catalogue, coupons, INR formatting |
| `pickupDropService` | Pickup/drop requests, driver assignment, status |
| `vehicleService` | Brand/model/variant catalogue, customer vehicles CRUD |
| `serviceHistoryService` | Past service records, maintenance reminders |
| `notificationService` | Per-user notifications, unread count |
| `auditService` | Append-only audit log of admin/technician actions |

## 8. Service lifecycle (state machine)

```
BOOKING_CONFIRMED → VEHICLE_RECEIVED → INSPECTION → DIAGNOSIS → QUOTE_PENDING
  → APPROVAL_PENDING → PARTS_RESERVED → WORK_IN_PROGRESS → QUALITY_CHECK
  → READY_FOR_DELIVERY → (OUT_FOR_DELIVERY) → COMPLETED
```
- `CANCELLED` is reachable from `BOOKING_CONFIRMED`, `VEHICLE_RECEIVED`, and `APPROVAL_PENDING`.
- A failed QC sends the job back to `WORK_IN_PROGRESS`. Extra work found mid-job sends it back to `APPROVAL_PENDING`.
- Several steps can be skipped (e.g. `INSPECTION → WORK_IN_PROGRESS`). See `VALID_TRANSITIONS`.
- `ServiceStatus` also allows legacy lowercase strings (`quote_sent`, `ready_for_pickup`, …). Always normalize before comparing.
- `JobStatus` (job cards) mirrors the lifecycle and adds `OPEN`.

## 9. Domain model (key types in `types.ts`)

`UserProfile` (role: customer/admin/staff/technician/driver, `permissions`, `mustChangePassword`) · `CustomerVehicle` · `VehicleBrand/Model/Variant` (category economy/premium/luxury drives pricing) · `ServiceItem`, `AddonOption`, `ServicePackage`, `Coupon`, `PriceBreakdown` · `Booking` · `InspectionReport` (engine, brakes, tyres, battery, suspension, ac) · `Quotation` · `JobCard` (+ parts, labour, additional work, QC audit) · `InventoryPart`, `PartRequest` · `Technician`, `ServiceBay` · `PickupDropRequest` · `Invoice` + `PaymentRecord` (status pending/success/rejected; gateway upi/razorpay/counter/driver; `invoiceId` empty for an advance before the bill) · `DueApproval`, `DueCustomer` · `StaffAccount`, `TechnicianSummary`, `DriverTask` · `NotificationItem` · `ServiceHistoryRecord` · `AuditLog`.

## 10. Data / seed

`frontend/src/data/` holds static catalogues (`vehicleData`, `pricingData`, `packageData`, `automotiveData` for marketing content; `BRAND_INFO` there is derived from `site.config.ts`) plus demo records (`demoData`, `jobCardData`, `inventoryData`, `technicianData`, `pickupDropData`, `auditLogData`). These are exported to `backend/seed_data/seed.json` and loaded into MySQL by `python -m scripts.seed`.

Demo accounts (password `password123`, created only by a fresh `python -m scripts.seed`): `vikram@torqx.com` (customer), `admin@torqx.com` (owner), `rahul@torqx.com` (technician), `ramesh@torqx.com` (driver), and office staff `priya@` (manager), `neha@` (front desk), `amit@` (accountant), all `@torqx.com`. Never seed these into a production database: their password is public.

Once the backend is live, **the database is the source of truth** for prices, coupons and everything the admin edits. `frontend/src/data/` is only the first seed and the offline fallback.

## 11. Design system

- Dark theme: background `#0b0b0c`, accent orange `#ff5500` (hard-coded hex values in components).
- Fonts: **Fraunces** (h1/h2, `font-display`), **Plus Jakarta Sans** (body and `font-tech`), mapped in `index.css`.
- Utility classes: `glass-panel`, `glass-panel-hover`, `carbon-pattern`, `metallic-gradient`, `accent-glow-*`.

## 12. Known limitations / tech debt

1. **The frontend needs the backend running.** Without it, login and the portals fail with a connection error. Marketing pages, the services catalogue and price previews still work (bundled data).
2. **Auth** is real (bcrypt + JWT, token revoked on password change or deactivation, rate-limited login) and password resets use an emailed 6-digit code checked on the server (SMTP settings in `backend/.env`); there is no refresh token.
3. **Payments**: UPI is verified by hand from the bank statement; Razorpay works only once its keys are set, and refunds are done from the Razorpay dashboard. **No SMS, email or WhatsApp API**: the WhatsApp button is a `wa.me` link and notifications are in-app only.
4. **Placeholder contact details.** Phone, address, map, domain and UPI ID in `site.config.ts` are dummies.
5. **Old internal prefix.** Booking/job-card IDs (`TORQX-2026-...`), coupon `TORQX10` and demo logins `*@torqx.com` still use the previous brand.
6. **Panel components share one large model object.** The platform screens are split into a hook plus small panel files, but every panel receives the whole hook model. That's fine at this size. If a panel grows its own complex state, give it its own hook.
7. **No frontend tests, no ESLint, no CI.** Work happens on the `dev` branch (`main` tracks `origin/main`).

## 13. Backend (`backend/`)

Python 3.11 · FastAPI · SQLAlchemy 2 · MySQL 8 · JWT (PyJWT) + bcrypt. Details and endpoint list: [backend/README.md](backend/README.md).

- **Schema changes** go through Alembic migrations (`backend/alembic/versions/`); the API never creates tables and refuses to start with `DEBUG=false` if the DB is behind.
- **Tables**: users, vehicles, bookings, inspections, quotations, job_cards, quality_checks, invoices, payments, due_approvals, invoice_waivers, due_reminders, insurance_claims, inventory_parts, part_requests, technicians, service_bays, pickup_drop_requests, notifications, audit_logs, service_history, plus the catalogue (catalog_services, addons, vehicle_brands, service_packages, coupons, active_offers, reviews, settings). Nested structures (line items, price breakdown, inspection categories) are JSON columns.
- **Services** (`backend/app/services/`) are ports of the frontend services: `state_machine` ↔ `serviceStateMachine`, `pricing` ↔ `pricingService`, `jobcards` ↔ `jobCardService`, `inventory`, `invoices`, `bookings`. JSON is camelCase and matches `frontend/src/types.ts`.
- **Security**: bcrypt password hashes, JWT bearer tokens, permission + ownership checks on every route (a test calls every endpoint as a staff account with no permissions and expects a refusal), self-registration is always `customer`, server-side pricing, row-locked stock and bay allocation.
- **Seed data** is exported from `frontend/src/data/*` by `backend/scripts/export_seed_data.mts` into `backend/seed_data/seed.json`, then loaded by `python -m scripts.seed`.
- **Config**: `backend/.env` (`MYSQL_HOST/PORT/USER/PASSWORD/DATABASE`, `MYSQL_SSL`, `JWT_SECRET`, optional `RAZORPAY_KEY_ID/KEY_SECRET/WEBHOOK_SECRET`); default database `caronmechanic`.
- **Not done yet**: SMS/WhatsApp delivery (email is used only for password reset codes), automated Razorpay refunds, shared (multi-process) rate limits.
