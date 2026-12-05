# Car On Mechanic: Backend API

Python **FastAPI** + **SQLAlchemy 2** + **MySQL**. It owns all garage data (users, bookings, job cards, inventory,
invoices...) and enforces the business rules: auth, roles, pricing, stock and the service state machine.

> **Status:** the API is complete and tested, and the frontend is connected to it (`frontend/src/services/*`, base URL via `VITE_API_URL`).

## Setup

Requires Python 3.11+ and MySQL 8.

```bash
cd backend
python -m venv .venv
.venv\Scripts\activate            # macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt

cp .env.example .env              # then edit the MYSQL_* values / JWT_SECRET
```

Create the database once (MySQL):

```sql
CREATE DATABASE caronmechanic CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

Create tables and load demo data, then run:

```bash
python -m scripts.seed                       # alembic upgrade head + demo data (skips seeding if the DB has users)
uvicorn app.main:app --reload --port 8000    # http://localhost:8000/docs  (Swagger UI)
```

`python -m scripts.seed --reset` **drops every table** and re-seeds. Demo logins (password `password123`):
`vikram@torqx.com` (customer), `admin@torqx.com` (owner), `rahul@torqx.com` (technician), `ramesh@torqx.com` (driver),
`priya@torqx.com` / `neha@torqx.com` / `amit@torqx.com` (staff with the manager / front desk / accountant presets).
Never run the seed against a production database: these passwords are public. For a live database use
`python -m scripts.setup_production --owner-email ... --owner-name ...` instead (catalogue, settings, bays and your
owner login, no demo data); see [../DEPLOYMENT.md](../DEPLOYMENT.md).

## Database migrations (Alembic)

The schema is owned by the migrations in `alembic/versions/`. The API never creates tables itself: on startup
it checks that the DB is at the latest migration, refuses to start when it isn't and `DEBUG=false`, and only logs
a warning in development.

```bash
alembic upgrade head                          # apply pending migrations (run on every deploy)
alembic revision --autogenerate -m "add x"    # after editing app/models.py; review the file before committing
```

**Existing database created before Alembic was added** (tables already there, no `alembic_version` table):
back it up, then run `alembic stamp 0001_baseline` **once**. That only records the version; it changes no data.
After that, `alembic upgrade head` as usual.

`pytest` builds its SQLite DB through the migrations, and `tests/test_migrations.py` fails if `models.py` and the
migrations ever disagree.

## Tests

```bash
pytest -q
```

Tests run against a throwaway SQLite file (never your MySQL). They cover auth, role access, pricing, the full
booking → check-in → inspection → quote → parts → QC → invoice → delivery lifecycle, stock accounting,
overbooking and password reset.

## Layout

```
backend/
├── app/
│   ├── main.py            # FastAPI app, CORS, error handler
│   ├── config.py          # env settings + GST/GSTIN constants
│   ├── database.py        # engine / session
│   ├── models.py          # 25 tables (1:1 with frontend/src/types.ts)
│   ├── schemas.py         # request bodies (camelCase JSON, like the frontend)
│   ├── security.py        # bcrypt + JWT
│   ├── deps.py, access.py # auth dependencies, ownership rules
│   ├── services/          # business rules (state machine, pricing, stock, invoices, job cards, booking)
│   └── routers/           # HTTP endpoints, one file per domain
├── scripts/
│   ├── export_seed_data.mts   # frontend TS demo data -> seed_data/seed.json
│   └── seed.py                # alembic upgrade head + load seed.json
├── alembic/               # migrations (versions/0001_baseline = schema before Alembic)
├── seed_data/seed.json    # generated demo data
└── tests/
```

JSON keys are camelCase and match `frontend/src/types.ts`, so frontend code can consume responses unchanged
(optional fields that are `null` are omitted).

## API overview

Interactive docs: `/docs`. Auth is `Authorization: Bearer <accessToken>` from `POST /api/auth/login`.

| Area | Endpoints | Access |
|---|---|---|
| Auth | `POST /api/auth/login, register, forgot-password, verify-reset-code, reset-password, change-password` · `GET/PATCH /api/auth/me` | public / user |
| Catalogue | `GET /api/services, addons, vehicle-brands, packages, offers, reviews, settings` | public |
| Pricing | `POST /api/pricing/quote`, `POST /api/coupons/validate`, `GET /api/coupons` | public |
| Coupons / reviews / settings admin | `POST/PUT/DELETE /api/coupons`, `PATCH/DELETE /api/reviews/{id}`, `PUT /api/settings` | admin |
| Vehicles & history | `/api/vehicles` CRUD, `GET /api/service-history` | customer (own) / admin |
| Bookings | `GET /api/bookings/availability`, `POST /api/bookings` (guests allowed), `GET /api/bookings`, `GET /api/bookings/{id}` | role-scoped |
| Public tracker | `GET /api/bookings/{id}/tracking`: owner/admin/assigned technician get full details; anyone else gets progress only (masked reg, no name/prices/inspection/quote, `restricted: true`) | public |
| Workflow | `POST /api/bookings/{id}/check-in, assign, cancel` · `PATCH .../status` · `PUT/GET .../inspection` · `PUT/GET .../quotation` · `POST .../quotation/respond` | admin / technician / owner |
| Job cards | `GET /api/job-cards` · `POST /api/job-cards/{id}/status, complete, parts, labour, additional-work, diagnosis, photos, quality-check, deliver, cancel` | technician (assigned) / admin |
| Invoices | `GET /api/invoices`, `GET /api/invoices/{id}`, `GET /api/invoices/{id}/payments` · `POST /api/invoices/{id}/pay` (counter payment) | owner / `invoices.view`; pay: `invoices.manage` |
| Payments | `POST /api/invoices/{id}/upi-claim`, `POST /api/invoices/{id}/razorpay/order`, `POST /api/payments/razorpay/verify` · `GET /api/payments`, `POST /api/payments/{id}/verify, reject` · `GET /api/payments/config` · `POST /api/webhooks/razorpay` | owner (pay) / `invoices.view` (list) / `invoices.manage` (verify) / public (config, signed webhook) |
| Waivers, reminders | `POST /api/invoices/{id}/waive`, `POST /api/invoices/{id}/waivers/{wid}/undo` · `GET /api/invoices/{id}/handover-status` · `GET /api/dues/reminders/today`, `POST /api/dues/reminders`, `GET /api/dues/call-list` | `credit.approve` (waive, undo) / `invoices.manage` or `jobcards.manage` (handover status) / `invoices.manage` (reminders) |
| Advance rules, insurance | `GET/PUT /api/advance-rules` · `POST /api/bookings/{id}/advance-override` · `PUT/DELETE /api/bookings/{id}/insurance-claim` · `GET /api/insurance-claims` · `POST /api/insurance-claims/{id}/payments`, `POST /api/insurance-claims/{id}/close-short` | staff with `bookings.manage`/`pricing.manage`/`invoices.manage` (read rules), `pricing.manage` (edit rules) / `credit.approve` (override, close short) / `jobcards.manage` or `invoices.manage` (claim) / `invoices.view` (receivables) / `invoices.manage` (insurer payment) |
| Credit & advances | `POST /api/invoices/{id}/due-approval`, `GET /api/invoices/{id}/due-approval` (latest, for the counter) · `GET /api/due-approvals`, `GET /api/due-approvals/{id}`, `POST /api/due-approvals/{id}/approve, reject` · `GET /api/dues` · `POST /api/bookings/{id}/advance` · `POST /api/driver/tasks/{id}/due-approval` | `invoices.manage`/`jobcards.manage` (ask) / `credit.approve` (list, decide) / owner or requester (one) / `invoices.view` (dues list) / `invoices.manage` (advance) / driver |
| Staff, permissions, driver, technician | `/api/admin/staff`, `/api/admin/permissions` · `/api/driver/tasks` · `/api/technician/me/summary`, `/api/technicians/performance` | owner / driver / technician / workshop staff |
| Price editing | `PUT /api/catalog/services/{id}/prices`, `PUT /api/catalog/addons/{id}/prices`, `PUT /api/catalog/pickup-drop-prices` | `pricing.manage` |
| Inventory | `/api/inventory/parts`, `/api/inventory/part-requests` (+ `approve`, `reject`) | staff / admin |
| Workshop | `/api/technicians`, `/api/bays`, `/api/pickup-drop` | staff / admin |
| Notifications & audit | `/api/notifications`, `GET /api/audit-logs`, `GET /api/admin/users` | user / admin |


**Contact form**: `POST /api/contact` (public; `name`, `phone`, optional `email`, `message`) stores the message in
`contact_messages` and notifies every admin. Admins list them with `GET /api/contact` and set `new`/`contacted`/`closed`
with `PATCH /api/contact/{id}` (Admin panel → Enquiries). A hidden `website` field is a spam trap: if it is filled in the
message is accepted but dropped.

## Behaviour worth knowing

- **Prices are computed on the server** from the catalogue. The client never sends a price (booking, parts and
  quotation totals included), and invoice totals follow the frontend formulas (18% GST split into CGST/SGST).
- **Status transitions are enforced** with the same table as `serviceStateMachine.ts`. Moving a booking to
  `OUT_FOR_DELIVERY`/`COMPLETED` has to go through `POST /api/job-cards/{id}/deliver`, which also deducts stock,
  frees the bay, settles the invoice and writes the service history. Cancelling releases stock and the bay.
- **Stock**: adding a part to a job reserves it (`stock - reserved >= qty`, row-locked); delivery deducts it;
  removing a part or cancelling releases it.
- **Slot capacity**: a time slot holds at most one booking per bay. Bay rows are locked while booking, so two
  simultaneous requests can't take the last bay.
- **Roles**: registration always creates a `customer`. A technician only sees and changes job cards assigned to them
  (their user is linked to a `technicians` row via `technicians.user_id`).
- **Payments are real, never simulated.** A customer can't mark their own invoice paid. They either
  - pay by **UPI** (QR / `upi://` link to `upiId` from `site.config.ts`) and send the 12-digit UTR
    (`POST /api/invoices/{id}/upi-claim`). That creates a `pending` payment; the invoice changes only when staff with
    `invoices.manage` check the bank statement and `verify` it (or `reject` it with a reason the customer sees).
    One pending claim per invoice; a UTR that is pending or verified can't be used again.
  - or pay with **Razorpay** when `RAZORPAY_KEY_ID` + `RAZORPAY_KEY_SECRET` are set (otherwise the option is hidden and
    the endpoints answer 409). The server creates the order for the remaining balance; the invoice is settled only after
    the HMAC signature check (`/api/payments/razorpay/verify`) or a signed `payment.captured` webhook
    (`/api/webhooks/razorpay`, needs `RAZORPAY_WEBHOOK_SECRET`). Both are idempotent.
  Staff record cash/card/UPI taken at the counter with `POST /api/invoices/{id}/pay`. Delivering a car no longer
  marks the balance paid: see credit below.
- **Online payment switch**: `ONLINE_PAYMENTS=false` (the default) turns off both ways above for customers
  (`upi-claim` and `razorpay/order` answer 409, `GET /api/payments/config` says `online: false`, the website shows
  "pay at handover"). Drivers then record what they took at the drop with `POST /api/driver/tasks/{id}/collect`
  (cash or UPI, only on the drop leg, only up to the balance, one pending per invoice). That is a `pending` payment
  with gateway `driver` in the same staff queue: `verify` when the money reaches the garage; `reject` only writes the
  audit log (the customer is not messaged). Driver trips show `amountDue` on the drop leg.
- **Credit (car leaves with money owed)**: every way a car is handed over (job card delivery, driver `DELIVERED`, staff
  pickup status `DELIVERED`) goes through `dues.assert_covered` (`app/services/dues.py`). It passes only when the
  invoice exists and `remaining − pending driver collections` is 0, or an **approved** credit covers it. Otherwise 409
  with `code: "DUE_NEEDS_APPROVAL"` and `uncovered`. Counter staff ask with `POST /api/invoices/{id}/due-approval`,
  drivers with `POST /api/driver/tasks/{id}/due-approval` (only at `READY_FOR_DROP`); both need a reason and a promise
  date (today or later). Only `credit.approve` (in no preset: the owner) decides, via `POST /api/due-approvals/{id}/
  approve|reject`; an owner delivering can approve inline (`approveDue` on deliver). The requester polls its own
  request with `GET /api/due-approvals/{id}`. Approving tells the customer the amount and date; delivery cancels any
  leftover pending request. `GET /api/dues` (`invoices.view`) is the Dues list grouped by customer (overdue =
  past promise date); bookings list `customerDue` for staff and the admins are told when a customer with overdue
  credit books again. Any payment that clears the balance cancels a waiting request; if driver money is rejected after
  the car left, the debt is added to the Dues list automatically (source `driver_rejected`) and the owner is told.
- **Advance before the bill**: `POST /api/bookings/{id}/advance` (`invoices.manage`, counter) and the driver's
  `collect` on the pickup leg (no invoice yet, gateway `driver`, pending until verified) store a payment with
  `booking_id` and no invoice, each capped at the booking estimate (one pending driver advance per booking; a counter
  advance with the same `transactionId` is recorded once). Creating the invoice applies them
  (`invoices.apply_prebill`); an advance larger than the bill is cut down with a refund note and admins are told.
- **Waivers (settlements)**: only `credit.approve` may waive part of a bill (`POST /api/invoices/{id}/waive`, reason
  required, at most the balance minus money still pending). `waived_amount` is never part of `paid_amount`; the
  balance is `total - paid - waived` and a bill closed this way is `settled`. Undo puts the amount back; if the car
  already left, the money goes into the Dues list automatically (source `waiver_undone`, promise in 7 days).
- **Old dues at handover**: `assert_covered` adds the same customer's (last 10 phone digits, else email) other bills
  whose car already left and still owe money. The 409 carries `totalOwed` and `pastDues`; a new credit approval covers
  the total. Money given at handover (counter or driver) pays the oldest old bill first (`invoices.allocate`); more than
  what is owed is refused (422). `GET /api/invoices/{id}/handover-status` shows this before any money is taken.
- **Advance before work starts**: `services/advances.py`. Rule 1: an approved quotation (else the booking estimate)
  of at least `quoteThreshold` needs `percent`% before work starts. Rule 2: a customer with old dues (bills whose car
  left) or an earlier owner waiver must clear the old dues and pay `percent`%. Defaults `{"enabled": true,
  "quoteThreshold": 10000, "percent": 50}` in settings `advance_rules` (not public). The gate runs only on the first
  move to WORK_IN_PROGRESS (`bookings.work_started_at`), never on QC rework or after additional work; refusal is 409
  `ADVANCE_NEEDED` with the requirement. Quotation approval keeps the booking where it is while the advance is
  missing. The owner may override with a reason. Advances may now be up to the approved quotation total. With a
  cashless claim the base is the customer's share (no rule-1 advance until the insurer's amount is known).
- **Insurance claims**: one per booking (`insurance_claims`). Cashless: `approvedAmount` becomes
  `invoices.insurer_share` (capped at the total) and the customer's balance is `total − insurer_share − paid −
  waived`, so Dues, reminders, old dues and the handover gate only count the customer's share. Insurer payments are
  gateway `insurer` (never `paid_amount`); the receivable is share − insurer paid. Close short (owner): the gap
  becomes the customer's (auto credit entry if the car left) or an `insurer_short` waiver (not shown as a customer
  waiver). A share set after the customer paid flags `customerRefundDue`; a share lowered after the car left goes to
  Dues automatically. Reimbursement claims change no amounts.
- **Payment reminders**: stages `due_tomorrow`, `due_today`, `overdue` (1-14 days late), `final` (15+), by IST date.
  `GET /api/dues/reminders/today` lists one WhatsApp message per customer (due-day messages once, late customers every
  3 days); staff mark it sent. Customers with two `final` reminders (WhatsApp or email) go to `GET /api/dues/call-list`.
  A loop in `main.py` runs `reminders.run_daily` once per IST day after 10:00 (claimed with a unique `settings` key):
  in-app reminders, emails when `DUE_REMINDER_EMAILS=true` and SMTP is set (day before, due day, then weekly), and an
  owner alert for the call list. `DUE_REMINDER_JOB=false` turns the loop off.
- **Password reset**: `forgot-password` emails a 6-digit code (SMTP, `SMTP_*` in `.env`) to the account's email
  address and returns only a signed challenge; `verify-reset-code` checks the code (5 wrong tries per code, 15 minutes)
  and returns a one-time reset token for `reset-password`. The reply never contains the code and is the same for
  unknown accounts. Without SMTP the code is printed in the backend console when `DEBUG=true`, otherwise nowhere,
  so set up SMTP before going live (`app/services/password_reset.py`, `app/services/mailer.py`).

## Safeguards

| Risk | How the backend handles it |
|---|---|
| Plain-text demo passwords, any 6+ chars accepted | bcrypt hashes, JWT, real verification |
| Anyone can read/modify anything | Role + ownership checks on every route |
| Booking id from `Math.random()` (collisions) | Sequential `TORQX-<year>-00001` |
| Prices/totals sent from the browser | Computed server-side |
| Default user when logged out | `401` |
| Guest bookings assigned to `user-vikram` | Guest bookings have no owner |
| Password guessing, spam sign-ups/bookings | Per-IP rate limits (below), `429` + `Retry-After` |

### Rate limits

`app/ratelimit.py`, applied per client IP on each route:

| Route | Limit |
|---|---|
| `POST /api/auth/login` | 10 / minute and 50 / hour |
| `POST /api/auth/register` | 5 / hour |
| `POST /api/auth/forgot-password` | 5 / 15 min |
| `POST /api/auth/verify-reset-code` | 20 / 15 min (and 5 wrong codes per emailed code) |
| `POST /api/auth/reset-password`, `POST /api/auth/change-password` | 10 / 15 min |
| `POST /api/bookings` (guest or customer booking) | 10 / hour |
| `POST /api/contact` (website contact form) | 5 / hour |
| `GET /api/bookings/{id}/tracking` | 60 / minute |
| `GET /api/bookings/availability` | 120 / minute |

Counters are kept in memory, which fits the single uvicorn process this project runs; with several workers each counts
separately (use Redis then). Behind nginx or a load balancer set `TRUST_PROXY_HEADERS=true`, otherwise every visitor
looks like the proxy's IP and shares one limit. `RATE_LIMIT_ENABLED=false` turns it off.

## How the frontend connects

- `frontend/src/services/apiClient.ts` is the fetch wrapper (base URL `VITE_API_URL`, default `http://127.0.0.1:8000`, JWT in `localStorage` key `torqx_token`).
- `frontend/src/services/dataStore.ts` caches the signed-in user's data (what is loaded depends on the role). Services read from it
  synchronously and every mutation is an `async` API call that refreshes it.
- `CORS_ORIGINS` already allows the Vite dev server on ports 3000 and 3001.

## Known gaps

- Email is used only for password reset codes; no SMS/WhatsApp. Rate limits are in-memory (per process).
- Razorpay refunds are not automated: a payment that arrives for an already-paid invoice is recorded with a note and
  staff are notified to refund it from the Razorpay dashboard.
- Not yet run against a live MySQL server in this repo's setup: the schema compiles for MySQL and the suite passes on
  SQLite. Run `python -m scripts.seed` + `pytest` against your MySQL to confirm in your environment.
