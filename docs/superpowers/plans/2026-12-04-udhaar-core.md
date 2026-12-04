# Udhaar Core Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** No car leaves with an unpaid balance unless the owner approves it as udhaar; money paid before the bill is recorded and applied; every rupee owed is listed in a Baaki khata.

**Architecture:** The invoice's `remaining_amount` stays the only "amount owed". A new `due_approvals` table records owner approvals on top of it. Payments may exist before the invoice (`payments.invoice_id` NULL + new `payments.booking_id`) and are attached and settled when the invoice is made. Every delivery path calls one guard, `dues.assert_covered`.

**Tech Stack:** FastAPI + SQLAlchemy + Alembic (MySQL, SQLite in tests), pytest; React 19 + TypeScript + Tailwind, lucide-react.

**Spec:** `docs/superpowers/specs/2026-12-04-udhaar-core-design.md`

## Global Constraints

- Never commit, push or touch git history without the owner's OK in the conversation (CLAUDE.md). Each "Checkpoint" step = show `git status`, ask, then commit only if they say yes.
- Schema changes only through an Alembic revision in `backend/alembic/versions/` (`0006_udhaar_...`); `tests/test_migrations.py` must pass.
- Route guards via `require_permission(...)`, never `role == "admin"`. New key: `credit.approve`, label `"Udhaar approval"`, description `"Approve letting a car go with money still owed"`, in no preset.
- Every new endpoint must keep `tests/test_staff.py::test_staff_without_permissions_is_denied_everywhere` and `tests/test_driver.py::test_driver_is_denied_everywhere_else` green.
- `_settle` (`backend/app/services/invoices.py`) stays the only place money moves onto an invoice.
- Frontend: one component per file, named exports, under ~200 lines; `useDialogA11y` + `role="dialog"` for pop-ups; every `<label>` has `htmlFor`/`id`; errors via `reportError`.
- Money is whole rupees (`int`). Dates are `YYYY-MM-DD`. Promise date: required, ≥ today.
- Customer matching for dues: last 10 digits of the phone, else lower-cased email.
- Backend tests: `cd backend && .venv/Scripts/python -m pytest -q`. Frontend check: `cd frontend && npm run lint`.

## Review Focus

1. Double tap / retry on deliver or collect must not record money twice → test in Task 4 (`test_deliver_twice_records_payment_once`).
2. Same phone written differently ("+91 98221 44556" vs "9822144556") must be one customer in the khata and the booking badge → test in Task 6 (`test_dues_group_phone_formats`).
3. Customer pays in full after an approval was requested: the pending request must not linger in the owner's list → Task 4 (`test_full_payment_cancels_pending_request`).
4. Bill grows after approval (extra work added) → delivery blocked again until a new approval → Task 4 (`test_bill_grows_after_approval_needs_new_one`).
5. Promise date in the past or malformed → 422 everywhere it is accepted → Task 3 (`test_promise_date_validation`).

---

### Task 1: Schema: pre-bill payments, due approvals, permission

**Files:**
- Modify: `backend/app/models.py` (class `Payment`; new class `DueApproval`)
- Create: `backend/alembic/versions/0006_udhaar_udhaar.py`
- Modify: `backend/app/permissions.py`, `backend/app/services/invoices.py` (every `Payment(...)` gets `booking_id=invoice.booking_id`)
- Test: `backend/tests/test_udhaar.py` (new file, shared helpers live here)

**Interfaces:**
- Produces: `Payment.booking_id: Mapped[Optional[str]]` (String(40), indexed); `Payment.invoice_id` nullable. `DueApproval` with columns exactly as the spec table (`id, invoice_id, booking_id, amount, reason, promise_date, source, pickup_request_id, requested_by_id, requested_by_name, requested_by_role, status, decided_by_name, decided_at, decision_note, created_at`), `status` default `"pending"`. Permission `"credit.approve"`.

- [ ] **Step 1: Write failing tests** in `tests/test_udhaar.py`:
  - `test_credit_permission_exists_and_is_owner_only`: `GET /api/admin/permissions` (or the presets endpoint used in `test_staff.py::test_permission_presets_endpoint`) lists `credit.approve`; no preset contains it.
  - `test_payments_carry_booking_id`: counter-pay an invoice; `GET /api/invoices/{id}/payments` row has `bookingId == invoice.bookingId`.
- [ ] **Step 2: Run** `pytest tests/test_udhaar.py -q` → FAIL (unknown key / missing field).
- [ ] **Step 3: Implement** model changes, permission entry, `booking_id` on every `Payment(...)` in `invoices.py`; generate the revision with `alembic revision --autogenerate -m "udhaar"` and rename to `0006_udhaar_udhaar.py`; use `op.batch_alter_table("payments")` for the nullable change (SQLite).
- [ ] **Step 4: Run** `pytest tests/test_udhaar.py tests/test_migrations.py -q` → PASS.
- [ ] **Step 5: Checkpoint** (ask before committing).

### Task 2: Money before the bill

**Files:**
- Modify: `backend/app/services/invoices.py`, `backend/app/routers/bookings.py`, `backend/app/routers/driver.py`, `backend/app/routers/payments.py`, `backend/app/schemas.py`
- Test: `backend/tests/test_udhaar.py`

**Interfaces:**
- Consumes: Task 1 columns.
- Produces:
  - `invoices.record_prebill(db, booking: Booking, method: str, amount: int, transaction_id: str | None, actor_name: str, *, gateway: Literal["counter","driver"]) -> Payment` (counter → `success`; driver → `pending`, `payer_name` = driver name). Cap: `amount <= booking.price_breakdown.get("grandTotal")` when present → else 422.
  - `invoices.apply_prebill(db, invoice: Invoice) -> None`, called at the end of `create_from_booking` and `create_from_job_card`: attaches all `invoice_id IS NULL` payments of the booking; settles `success` ones oldest first via `_settle`, capped at remaining; excess: payment keeps full amount, `note = "More than the bill: refund ₹X"`, `notify_admins(..., permission="invoices.manage")`.
  - `verify_payment` on a payment with `invoice_id is None`: status `success`, `verified_by/at` set, no settle.
  - `POST /api/bookings/{booking_id}/advance` (`invoices.manage`), body `AdvanceIn {method: PaymentMethod, amount: int>0, transactionId?: str}` → 201 payment; 409 if the booking has an invoice.
  - `POST /api/driver/tasks/{ref}/collect`: when the booking has **no invoice** and status ∈ `DRIVER_ASSIGNED..AT_WORKSHOP` → `record_prebill(..., gateway="driver")`; drop-leg behaviour unchanged.
  - Driver task gains `collectMode: "advance" | "bill" | None` and `advancePaid: int` (sum of the booking's pre-bill payments, pending + success).
  - `GET /api/payments`: outer join; rows without invoice take `customerName/customerPhone/bookingId` from the booking.

- [ ] **Step 1: Write failing tests:** `test_driver_collects_advance_at_pickup` (pending, no invoice; verify → success; invoice made via QC/`from-booking` → `paidAmount == advance`, `remainingAmount == total - advance`), `test_counter_advance_applies_when_bill_made`, `test_advance_refused_once_invoice_exists` (409), `test_advance_more_than_bill_is_flagged` (note contains "refund", admin notification), `test_advance_cap_is_booking_estimate` (422), `test_queue_lists_prebill_rows` (row has `customerName`, `invoiceNumber` null).
- [ ] **Step 2: Run** → FAIL.
- [ ] **Step 3: Implement** per Interfaces.
- [ ] **Step 4: Run** `pytest tests/test_udhaar.py tests/test_payments.py tests/test_offline_payments.py -q` → PASS.
- [ ] **Step 5: Checkpoint.**

### Task 3: Due approvals service and owner endpoints

**Files:**
- Create: `backend/app/services/dues.py`, `backend/app/routers/dues.py` (register in `app/main.py`)
- Modify: `backend/app/schemas.py`, `backend/app/routers/invoices.py`
- Test: `backend/tests/test_udhaar.py`

**Interfaces:**
- Produces (`services/dues.py`):
  - `uncovered(db, invoice: Invoice) -> int` = `remaining` − sum of `pending` payments with `gateway == "driver"` on the invoice (pre-bill ones are attached by then).
  - `approved_for(db, invoice) -> DueApproval | None` (latest `approved`).
  - `is_covered(db, invoice) -> bool` = `uncovered <= 0` or `approved_for(...).amount >= uncovered`.
  - `request(db, invoice, reason: str, promise_date: str, source: Literal["counter","driver"], actor: User, pickup_request_id: str | None = None) -> DueApproval` — 409 if covered or one pending; `amount = uncovered`; `notify_admins(..., "warning", "/admin", permission="credit.approve")`; `mailer.send` to each active user holding `credit.approve` with an email; audit `DUE_REQUESTED`.
  - `approve(db, approval, owner: User, note: str | None) -> DueApproval`, `reject(db, approval, owner: User, reason: str) -> DueApproval` — 409 unless pending; audit `DUE_APPROVED`/`DUE_REJECTED`; notify requester (`requested_by_id`); approve also notifies the customer: `f"₹{inr(amount)} is due on Invoice #{n} by {promise_date}."`.
  - `approve_inline(db, invoice, owner: User, reason, promise_date, source) -> DueApproval` (status `approved` directly).
  - `cancel_pending(db, invoice) -> None` (status `cancelled`).
  - `assert_covered(db, invoice | None) -> None` — invoice None → `ServiceError("Make the invoice first", 409)`; not covered → `DueNotCovered(uncovered)` (subclass of `ServiceError`, status 409); `main.py` handler returns `{"detail": ..., "code": "DUE_NEEDS_APPROVAL", "uncovered": n}`. Message: `f"₹{inr(n)} is still due. Get the owner's udhaar approval first."`.
- Invoice payloads (`GET /api/invoices`, `GET /api/invoices/{ref}`) gain `duePromiseDate: str | None` = `approved_for(...).promise_date` while `remaining > 0` (one grouped query for the list).
- Schemas: `DueRequestIn {reason: str (1..300), promiseDate: date-string ≥ today}`, `DueDecisionIn {note?: str}`, `DueRejectIn {reason: str 1..300}`.
- Endpoints: `POST /api/invoices/{ref}/due-approval` (guard: user has `invoices.manage` **or** `jobcards.manage`; write a small dependency `require_any_permission(*keys)` in `deps.py`), `GET /api/due-approvals?status=`, `POST /api/due-approvals/{id}/approve`, `POST /api/due-approvals/{id}/reject` (all `credit.approve`). List rows: approval fields + `invoiceNumber, customerName, customerPhone, bookingId`.

- [ ] **Step 1: Write failing tests:** `test_counter_request_and_owner_approve` (owner notified; customer notified on approve with promise date; invoice shows `duePromiseDate`), `test_only_credit_approve_can_decide` (staff with `invoices.manage` → 403 on approve/reject/list), `test_reject_keeps_blocked_and_one_pending_at_a_time`, `test_request_refused_when_nothing_due`, `test_promise_date_validation` (yesterday → 422, `"15-12-2026"` → 422).
- [ ] **Step 2: Run** → FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `pytest tests/test_udhaar.py tests/test_staff.py -q` → PASS.
- [ ] **Step 5: Checkpoint.**

### Task 4: Delivery gates

**Files:**
- Modify: `backend/app/services/jobcards.py` (`deliver_vehicle`), `backend/app/routers/job_cards.py`, `backend/app/schemas.py` (`DeliverIn`), `backend/app/routers/driver.py` (advance), `backend/app/routers/workshop.py` (`update_pickup_status`)
- Modify tests that assumed auto-pay: `backend/tests/test_api.py` (~line 134), `backend/tests/test_technician.py` (~line 68), `backend/tests/test_offline_payments.py` (double-count test: now asserts the gate passes because the driver collection covers it)
- Test: `backend/tests/test_udhaar.py`

**Interfaces:**
- Consumes: `dues.assert_covered`, `dues.approve_inline`, `dues.cancel_pending`, `invoices.pay_invoice`.
- Produces: `DeliverIn` gains `payment: {method: PaymentMethod, amount: int ≥ 0, transactionId?: str} | None` and `approveDue: DueRequestIn | None`. `deliver_vehicle(db, jc, delivery_type, driver_name, actor: User, payment, approve_due) -> str`. Order on the COMPLETED path: payment (if amount > 0) → `approveDue` (403 unless actor has `credit.approve`) → `assert_covered` → existing completion work → `cancel_pending` if covered without approval. The old `"Collected at handover"` auto-payment is deleted. OUT_FOR_DELIVERY dispatch is not gated. Pickup-drop `DELIVERED` (driver and staff routes) calls `assert_covered(find_for_booking(...))` with message for missing invoice: `"The bill for this car isn't made yet. Call the workshop."`.

- [ ] **Step 1: Write failing tests:** `test_deliver_full_payment_ok`, `test_deliver_unpaid_blocked_and_bill_stays_unpaid` (409, `code == "DUE_NEEDS_APPROVAL"`, `paymentStatus == "pending"`), `test_partial_plus_approval_then_deliver` (remaining stays), `test_staff_cannot_send_approveDue` (403), `test_owner_inline_approve_and_deliver`, `test_deliver_twice_records_payment_once`, `test_full_payment_cancels_pending_request`, `test_bill_grows_after_approval_needs_new_one` (add labour after approval → 409), `test_driver_and_staff_drop_are_gated`, `test_drop_without_invoice_refused`, `test_prebill_driver_money_counts_at_drop`.
- [ ] **Step 2: Run** → FAIL.
- [ ] **Step 3: Implement**, then update the three existing tests to the new contract.
- [ ] **Step 4: Run the full suite** `pytest -q` → all PASS.
- [ ] **Step 5: Checkpoint.**

### Task 5: Driver approval request and task fields

**Files:**
- Modify: `backend/app/routers/driver.py`
- Test: `backend/tests/test_udhaar.py`

**Interfaces:**
- Produces: `POST /api/driver/tasks/{ref}/due-approval` body `DueRequestIn` → `dues.request(..., source="driver", pickup_request_id=req.id)`, drop leg only (else 409); returns the task. Task gains `uncovered: int | None`, `dueApproval: {id, status, requestedAt, decisionNote} | None` (latest for the invoice), `ownerPhone: str` (first active `admin` user with a phone, else `BRAND` phone from the `settings` brand info).

- [ ] **Step 1: Write failing tests:** `test_driver_requests_udhaar_and_waits` (pending → DELIVERED 409 → owner approves → DELIVERED 200), `test_driver_sees_rejection_note`, `test_driver_task_has_owner_phone`.
- [ ] **Step 2: Run** → FAIL. **Step 3: Implement.** **Step 4: Run** `pytest tests/test_udhaar.py tests/test_driver.py -q` → PASS.
- [ ] **Step 5: Checkpoint.**

### Task 6: Baaki khata, booking badge, overdue alert

**Files:**
- Modify: `backend/app/services/dues.py`, `backend/app/routers/dues.py`, `backend/app/routers/bookings.py`, `backend/app/services/bookings.py`
- Test: `backend/tests/test_udhaar.py`

**Interfaces:**
- Produces: `dues.customer_key(phone: str | None, email: str | None) -> str` (last 10 digits, else lower email). `dues.open_dues(db) -> list[dict]` (spec's `GET /api/dues` shape, camelCase: `customerKey, customerName, customerPhone, totalDue, oldestPromiseDate, overdue, invoices[{invoiceId, invoiceNumber, bookingId, total, paid, remaining, promiseDate, approvedBy, approvedAt, daysSinceApproval}]`), sorted overdue first then by total desc. `GET /api/dues` (`invoices.view`). Bookings list rows gain `customerDue: int` and `advancePaid: int` (one grouped query each). Booking creation: if the customer has an overdue udhaar → `notify_admins(..., permission="bookings.manage")` text `f"{name} has ₹{inr(n)} overdue since {date}."`.

- [ ] **Step 1: Write failing tests:** `test_khata_lists_only_approved_open_dues`, `test_khata_clears_after_payment`, `test_dues_group_phone_formats`, `test_booking_rows_show_customer_due`, `test_overdue_customer_booking_alerts_staff` (set promise date via DB to yesterday).
- [ ] **Step 2: Run** → FAIL. **Step 3: Implement.** **Step 4: Run full** `pytest -q` → PASS.
- [ ] **Step 5: Checkpoint.**

### Task 7: Frontend types and services

**Files:**
- Modify: `frontend/src/types.ts` (`Permission` + `'credit.approve'`; `PaymentRecord.invoiceId: string | null`, `bookingId`; `DriverTask` + `collectMode, advancePaid, uncovered, dueApproval, ownerPhone`; `Booking` + `customerDue, advancePaid`; new `DueApproval`, `DueCustomer`, `DueInvoice`, `ApiErrorBody.code?`)
- Modify: `frontend/src/services/permissions.ts` (label for the key), `frontend/src/services/apiClient.ts` (expose `code` and `uncovered` on thrown errors), `frontend/src/services/jobCardService.ts` (`deliverVehicle(jobCardId, type, opts?: {payment?, approveDue?, driverName?})`), `frontend/src/services/driverService.ts` (`requestUdhaar(taskId, reason, promiseDate)`), `frontend/src/services/bookingService.ts` (`recordAdvance(bookingId, method, amount, transactionId?)`)
- Create: `frontend/src/services/dueService.ts` — `DueService.requestForInvoice(invoiceId, reason, promiseDate)`, `list(status?)`, `approve(id, note?)`, `reject(id, reason)`, `khata()`.

- [ ] **Step 1:** Make the type and service changes. **Step 2: Run** `npm run lint` → no errors. **Step 3: Checkpoint.**

### Task 8: Counter handover dialog

**Files:**
- Create: `frontend/src/components/tracker/TrackerHandoverModal.tsx`, `frontend/src/components/tracker/useHandover.tsx`
- Modify: `frontend/src/components/tracker/useServiceTracker.tsx` (`moveToStage` COMPLETED opens the dialog; allow users with `jobcards.manage`, not only `role === 'admin'`), the tracker shell that renders modals

**Interfaces:** Consumes Task 7 services. Dialog states: input (received ₹ + method Cash/UPI/Card) → if balance remains: reason + promise date (default +7 days) → owner: "Approve udhaar & deliver"; others: "Ask owner to approve" → "Waiting for owner…" (poll `DueService.list` every 10 s for this invoice) → approved: Deliver enabled; rejected: show `decisionNote`. Copy as in the spec.

- [ ] **Step 1: Implement.** **Step 2: Run** `npm run lint` → PASS. **Step 3: Checkpoint.**

### Task 9: Owner approvals, Baaki khata tab, booking badge, counter advance

**Files:**
- Create: `frontend/src/components/admin/AdminDueApprovals.tsx` (top of dashboard for `credit.approve`; poll 15 s while pending), `frontend/src/components/admin/AdminDuesTab.tsx` (totals strip, grouped list, overdue red, "Record payment" via existing `AdminRecordPaymentModal`, Call/WhatsApp), `frontend/src/components/admin/AdminAdvanceModal.tsx`
- Modify: `frontend/src/components/AdminDashboard.tsx` (tab `{ id: 'dues', label: 'Baaki khata', icon: Wallet }` for `invoices.view`; render approvals section), `frontend/src/components/admin/AdminBookingsTab.tsx` (badge `₹X baaki` when `customerDue > 0`; "Record advance" button for `invoices.manage`), `frontend/src/components/admin/useAdminDashboard.tsx` (`allowed.credit`)

- [ ] **Step 1: Implement.** **Step 2: Run** `npm run lint` → PASS. **Step 3: Checkpoint.**

### Task 10: Driver app: advance at pickup, udhaar request, safety net

**Files:**
- Modify: `frontend/src/components/driver/DriverCollectPayment.tsx` (`collectMode === 'advance'`: "Advance from customer", no due cap, shows `advancePaid`)
- Create: `frontend/src/components/driver/DriverUdhaarRequest.tsx` (shown when `uncovered > 0` and no approved udhaar: reason + promise date default +7 days; pending: "Waiting for owner's approval…"; after 10 minutes since `requestedAt`: owner number + `tel:` Call button; rejected: note + "Bring the car back or collect the full amount")
- Modify: `frontend/src/components/driver/DriverTaskCard.tsx` (Delivered disabled while not covered), `frontend/src/components/driver/useDriverDashboard.tsx` (poll every 10 s while any task has a pending `dueApproval`, else 60 s; `requestUdhaar` handler)

- [ ] **Step 1: Implement.** **Step 2: Run** `npm run lint` → PASS. **Step 3: Checkpoint.**

### Task 11: Customer view, docs, end-to-end check

**Files:**
- Modify: `frontend/src/components/payment/PayInvoicePanel.tsx` ("Due by <promise date>" from the invoice's `duePromiseDate`, Task 3), tracker invoice tab ("Paid in advance ₹X" from `booking.advancePaid` when no invoice)
- Modify: `CLAUDE.md` (Where things live: udhaar row), `backend/README.md` (endpoints table + rules), `ARCHITECTURE.md` if it lists admin tabs

- [ ] **Step 1: Implement + docs.**
- [ ] **Step 2: Verify:** `cd backend && .venv/Scripts/python -m pytest -q` → all pass; `cd frontend && npm run lint && npm run build` → no errors.
- [ ] **Step 3: Browser run** on an isolated stack (SQLite DB in the scratchpad, API :8010, web :3010, never the owner's MySQL): counter partial + owner approve + deliver; driver advance at pickup → drop shows only the rest; driver udhaar wait → approve → deliver; khata shows the due; booking badge. No page errors.
- [ ] **Step 4: Checkpoint** (ask before committing).
