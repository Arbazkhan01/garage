# Plan: staff accounts, permissions and portal gaps

Date: 2026-12-03 · Status: all phases done (0 Alembic, 1 staff & permissions, 2 driver portal, 3 technician bay & performance, 4 editable pricing, 5 payments, 6 docs & demo accounts)

This plan closes the 7 gaps found in the roles review:

1. No staff account management (admin can't create, edit or deactivate staff)
2. Prices are hardcoded in the frontend (`pricingData.ts`); the admin Pricing tab is a sandbox
3. Technician "Bay status" tab shows fixed demo values
4. Payments are simulated (clicking Pay marks the invoice paid)
5. Admin is all-or-nothing (no limited staff)
6. Drivers are a name/phone text field, with no login or portal
7. Technicians can't see their own performance

Decisions already taken by the owner:

| Topic | Decision |
|---|---|
| Payments | **Both**: UPI with admin verification now, plus Razorpay (switched on when keys are set) |
| Staff limits | **Granular permissions** (checkboxes per staff account), not fixed roles |
| Drivers | **Driver role with its own portal** (`/driver`) |
| Database | **Real data**: add Alembic migrations, never reset |

---

## Design

### Roles and permissions

`users.role` becomes one of: `customer`, `admin`, `staff`, `technician`, `driver`.

- **admin**: the owner. Has every permission and can't be limited.
- **staff**: office people (manager, front desk, accountant). Can only do what their `permissions` list allows. They log in to the same `/admin` portal and see only the tabs they have rights to.
- **technician** and **driver**: fixed access based on what is assigned to them (own job cards, own pickups). They don't use permission checkboxes.
- **customer**: unchanged.

New column `users.permissions` (JSON list). Permission keys:

| Key | Allows |
|---|---|
| `bookings.manage` | View all bookings, check-in, assign bay and technician, change status, cancel |
| `jobcards.manage` | Work on any job card, deliver, cancel |
| `pickup.manage` | Pickup/drop list, assign driver, update status |
| `enquiries.manage` | Contact form messages |
| `inventory.view` | See parts and stock |
| `inventory.manage` | Add, edit, delete and adjust parts; approve part requests |
| `invoices.view` | See all invoices and payments |
| `invoices.manage` | Generate invoices, record cash, verify or reject UPI payments |
| `pricing.manage` | Edit service, add-on and pickup/drop prices |
| `coupons.manage` | Create, edit and delete coupons |
| `reviews.manage` | Approve and hide reviews |
| `workshop.manage` | Edit technicians and bays |
| `reports.view` | Reports and service history |
| `audit.view` | Audit trail |

**Owner-only (never grantable):** staff account management and site settings. This stops a staff member from giving themselves more rights.

The UI offers **presets** that tick the boxes in one click, but the saved data is always the plain list:

- **Manager**: everything except pricing, coupons and audit
- **Front desk**: bookings, pickup, enquiries, invoices.view
- **Accountant**: invoices.view, invoices.manage, reports.view

Backend changes:

- `deps.py`: add `has_permission(user, key)` and a `require_permission(key)` dependency. Admin always passes.
- Every `require_admin` in the routers is replaced by the matching `require_permission(...)`. Exceptions: staff management and `PUT /settings` stay admin-only.
- `access.py`: the `user.role == "admin"` checks ("can see everything") become permission checks. For example, any staff member with `bookings.manage` can view every booking.
- `GET /auth/me` and login return the user's effective `permissions`, so the frontend can hide what isn't allowed. The server still enforces every rule.
- Permission or role changes apply to the user's very next request, because `deps.py` loads the user from the DB each time (the JWT only carries the id).

### Staff account management (gap 1)

New router `backend/app/routers/staff.py`, admin only:

| Endpoint | Purpose |
|---|---|
| `GET /api/admin/staff` | All non-customer accounts, with role, permissions, active flag, last login |
| `POST /api/admin/staff` | Create an account: name, email, phone, role, permissions, temporary password |
| `PATCH /api/admin/staff/{id}` | Edit name, phone, role, permissions, active flag |
| `POST /api/admin/staff/{id}/reset-password` | Set a new temporary password |

Rules (each one gets a test):

- Creating a **technician** account also creates or links its `technicians` row, so the technician shows up in assignment dropdowns.
- An admin **can't deactivate or demote themselves**, and the **last active admin** can't be removed.
- A deactivated user is logged out immediately: `get_optional_user` already rejects inactive users.
- New accounts and password resets set `must_change_password = true`. The user is sent to a "set your password" screen on first login.
- Every create, edit, deactivate and reset is written to the audit log.
- Emails are unique across all users. Creating staff with an email that already belongs to a customer is refused with a clear message (no silent role change).

Frontend: a new admin tab **"Staff & access"** (owner only), with the staff list, a create/edit modal (role select, preset buttons, permission checkboxes), deactivate/reactivate, and reset password. `RoleProtectedRoute` lets `staff` into `/admin`. `AdminDashboard` filters tabs with a `can(key)` helper, and `DataStore` loads only what the user's permissions allow.

### Driver portal (gap 6)

- New column `pickup_drop_requests.driver_user_id`. The `driver_name` and `driver_phone` snapshot stays, so old records still read correctly.
- The admin "Assign driver" modal picks from active driver accounts instead of free text.
- New router `driver.py`, driver role only:
  - `GET /api/driver/tasks?date=` returns only the driver's own pickups and drops: customer name, phone, addresses, car, time. No prices, invoices or emails.
  - `POST /api/driver/tasks/{id}/status` moves the task forward along the existing `PICKUP_FLOW`, one step at a time. A driver can only set the driver steps (`DRIVER_EN_ROUTE`, `VEHICLE_PICKED_UP`, `AT_WORKSHOP`, `DELIVERED`). The customer gets a notification on each step.
- New `/driver` portal, mobile first: today's and upcoming tasks, tap to call, an "Open in Maps" link for the address, and one big button for the next status.

### Technician bay and performance (gaps 3 and 7)

- New columns `technicians.shift_start` and `technicians.shift_end`, editable by `workshop.manage`.
- New endpoint `GET /api/technician/me/summary`, also readable by `workshop.manage` for any technician:
  - **Current bay**: the bay of the technician's active job card, or the bay where `technician_name` matches
  - **Shift**: start and end, plus time elapsed today
  - **Performance**: jobs completed this week, month and all time; average check-in-to-completion time; QC pass rate (from `quality_checks`); rating
- `TechnicianBayTab` shows this data instead of fixed values. A new **"My performance"** tab shows the stats and recent completed jobs. The admin Technicians tab shows the same stats per technician.

Built as: migration `0004_technician_stats` (`technicians.shift_start`/`shift_end`, default 09:00–18:30, plus `job_cards.work_completed_at`, set the first time a job reaches READY_FOR_DELIVERY and backfilled from `updated_at` for finished jobs). Endpoints in `routers/technician.py`: `GET /api/technician/me/summary` (technician only), `GET /api/technicians/performance` and `GET /api/technicians/{id}/summary` (any `VIEW_WORKSHOP` key). Shifts are edited through `PATCH /api/technicians/{id}` (`workshop.manage`). "All time" is `max(completed_jobs, finished job cards)`, so history from before the system still counts. "This week" starts Monday, IST.

### Editable pricing (gap 2)

The backend already prices bookings from the DB (`catalog_services`, `addons`, setting `pickup_drop_prices`). Only the frontend still uses bundled data, so the screen and the server can disagree.

- New endpoints, `pricing.manage`: `PUT /api/catalog/services/{id}/prices` (economy, premium and luxury base prices), `PUT /api/catalog/addons/{id}/prices`, and `PUT /api/catalog/pickup-drop-prices`. Each change goes in the audit log.
- Frontend: a public `CatalogStore` loads `/catalog/services` and `/catalog/addons` (both public already) when the booking wizard opens. `PricingService` reads from it and falls back to the bundled data if the API is down. The booking total shown always comes from `POST /pricing/quote`, so it matches the invoice.
- The prerendered marketing pages keep the bundled "starting from" prices in the HTML. After hydration they update to live prices in `useEffect`, which stays safe for prerendering.
- `AdminPricingTab`: a price grid (service × car segment), add-on prices and pickup/drop prices. The existing sandbox stays at the bottom for checking a quote.
- Note for `CLAUDE.md`: once live, the DB is the source of truth for prices. `pricingData.ts` is only the seed and offline fallback.

Built as: the three `PUT` endpoints above (no migration needed; saving a service's economy price also rewrites its "From ₹…" text). Frontend `CatalogStore` + `useCatalog()` in `services/catalogStore.ts`; the booking wizard, `/services`, area pages and the admin tab use it. Change from the plan: the wizard keeps computing the total locally (same formula as the server, now with live prices) instead of calling `POST /pricing/quote` on every click; the booking itself is still priced by the server. The category pages (`SERVICES_DATA`, e.g. "Engine & Transmission") are marketing ranges, not catalogue items, so they stay static.

### Payments: UPI verification plus Razorpay (gap 4)

`payments` table gets new columns: `status` (`pending` / `success` / `rejected` / `failed`), `utr`, `gateway`, `gateway_order_id`, `verified_by`, `verified_at`, `note`.

**UPI (always on):**

1. The customer opens "Pay". The page shows a UPI QR and an `upi://pay?...` link for the remaining amount, using `upiId` from `site.config.ts` (new frontend dependency: `qrcode`).
2. The customer pays in their UPI app and enters the 12-digit UTR. This calls `POST /api/invoices/{ref}/upi-claim` and creates a `pending` payment. The invoice is **not** marked paid.
3. Staff with `invoices.manage` see a "Payments to verify" list. They check the bank statement and press Verify or Reject, through `POST /api/payments/{id}/verify` or `/reject`. Only a verify updates the invoice amounts.
4. The same UTR can't be claimed twice.

**Razorpay (on only when `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` are set):**

1. `POST /api/invoices/{ref}/razorpay/order`: the server decides the amount (remaining balance, in paise) and creates the order through the Razorpay REST API with `httpx`.
2. The frontend opens Razorpay Checkout (`checkout.js`).
3. `POST /api/payments/razorpay/verify` checks the HMAC-SHA256 signature of `order_id|payment_id` with the key secret before marking the invoice paid.
4. `POST /api/webhooks/razorpay` (header `X-Razorpay-Signature`, webhook secret) handles `payment.captured` in case the browser closes mid-payment. It is idempotent on the payment id.
5. Tests use fake keys and a mocked HTTP call; no real Razorpay account is needed to run them.

**Removed:** the instant simulated "pay" for customers. Staff with `invoices.manage` can still record cash, card at counter, or a manual payment.

Built as: migration `0005_payment_verification` (`payments.gateway`, `utr`, `gateway_order_id`, `payer_name`, `verified_by`, `verified_at`, `note`; `status` already existed). Changes from the plan: the verify/reject paths are `POST /api/payments/{id}/verify|reject` with the queue at `GET /api/payments?status=pending`; customers pay the full balance (UPI claims may carry a smaller `amount` through the API); the old fake card / net-banking form and the third-party QR image service were removed, the QR is drawn in the browser with `qrcode`. Delivering with a balance still settles it, now recorded as "Collected at handover" instead of "UPI".

### Database migrations (Alembic)

- Add `alembic` to `requirements.txt` and set up `backend/alembic/` so it uses `app.config` for the DB URL and `Base.metadata`.
- Revision `0001_baseline` = today's schema. **On the existing MySQL DB run `alembic stamp 0001_baseline` once; it doesn't change any data.**
- Each phase below adds one migration for its new columns.
- App startup no longer calls `create_all` when `DEBUG=false`. Production runs `alembic upgrade head` on deploy. Tests keep using `create_all` on SQLite.
- Existing users keep their roles. `permissions` defaults to `[]`, which has no effect on admin, technician or customer.

---

## Phases

Each phase is finished only when `pytest -q` and `npm run lint` pass and the feature is checked in the browser. Backend rules are written test-first. At the end of each phase I'll stop and ask before any git commit.

| # | Phase | Gaps | Main files |
|---|---|---|---|
| 0 | Alembic baseline | (setup) | `backend/alembic/*`, `main.py`, `requirements.txt`, backend README |
| 1 | Permissions + staff management | 1, 5 | `deps.py`, `access.py`, all routers, new `routers/staff.py`, `models.py`; frontend `types.ts`, `authService`, `dataStore`, `ProtectedRoute`, `AdminDashboard`, new `admin/AdminStaffTab.tsx` + modal, set-password page |
| 2 | Driver role + portal | 6 | `routers/driver.py`, `workshop.py`, migration; frontend `DriverDashboard` + `driver/` folder, assign-driver modal, route |
| 3 | Technician bay + performance | 3, 7 | new technician summary endpoint, migration; `TechnicianBayTab`, new `TechnicianPerformanceTab`, admin Technicians tab |
| 4 | Editable pricing | 2 | `routers/catalog.py`; frontend `CatalogStore`, `pricingService`, booking wizard, `AdminPricingTab` |
| 5 | Payments | 4 | `routers/invoices.py`, new `routers/payments.py`, `services/razorpay.py`, migration, `.env.example`; customer pay modal, admin "Payments to verify" |
| 6 | Docs | – | `CLAUDE.md`, `ARCHITECTURE.md`, `backend/README.md`, seed (demo staff, accountant and driver accounts) |

Phase 1 carries the most risk, because it touches access checks in every router. To limit that, the existing API tests must pass unchanged before any new behaviour is added. On top of that, every admin-only endpoint gets a test that a staff member **without** the needed permission is refused (403).

## What you need to provide

- **Razorpay** (phase 5 only): a Razorpay account plus test keys (`key_id`, `key_secret`, webhook secret). The code and tests can be built without them; the button stays hidden until the keys are set.
- **Before deploying phase 0**: a backup of the production MySQL DB, then a one-time `alembic stamp 0001_baseline`.
