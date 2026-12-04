# Udhaar core: no car leaves with an unpaid balance unless the owner approves it

Date: 2026-12-04 · Part 1 of 4 (then: reminders + write-off, advance, insurance split)

## Intent

Customers often take their car without paying, or pay only part. Today the system makes this invisible:
delivering a job card marks the whole remaining bill **paid** as "Collected at handover"
(`backend/app/services/jobcards.py`, `deliver_vehicle`) whether or not money was received, and there is no list
of who owes what.

The owner wants: a car leaves with money still owed **only if the owner approves it as udhaar** (credit), with a
reason and a promise date; every rupee owed stays visible until it is paid.

## Goals

1. Handover records what was actually received (₹0 allowed). The bill is never marked paid by delivering.
2. If a balance remains, the car can't be delivered until the owner approves udhaar (reason + promise date).
   Applies at the counter **and** at the driver's drop.
3. Driver at the door: requests approval from the app, waits; the owner approves from the admin portal; after
   10 minutes without an answer the driver sees the owner's number with a Call button.
4. **Baaki khata**: one admin screen listing every approved udhaar with money still owed, per customer, with
   age and promise date (overdue in red); later payments recorded from there.
5. Staff see a warning when a customer with an open udhaar books or checks in again.

## Non-goals (later parts)

Automatic reminders, write-off/discount, advance before work, insurance split. WhatsApp messages. Push
notifications to phones (the system has none; the owner gets an in-app notification plus an email).

## Anti-goals

- A second place that stores "how much is owed". The invoice's `remaining_amount` stays the only number;
  udhaar is a permission on top of it (approach A).
- Any path that delivers a car with an uncovered balance and no approved udhaar.
- Recording udhaar as a payment (the bill would look paid).

## Approaches considered

- **A. Udhaar on the invoice + a separate approvals table** (chosen). The amount owed always comes from the
  invoice; approvals record who asked, why, until when, and the owner's decision. One source of truth.
- B. A separate credit ledger per customer. Feels like a khata book, but the balance lives in two places and can
  drift from the invoices.
- C. Udhaar as a kind of payment. Rejected: the invoice would show paid without any money.

## Decided with the owner

- Policy C: car leaves with a balance only with **owner** approval; reason and promise date required.
- Driver drop: option (i), driver requests and waits for approval in the app, plus the 10-minute call safety net.
- Order of the 4 parts as above.
- Money paid **before the bill exists** (at pickup to the driver, or at the counter) is recorded in part 1 and
  applied to the bill automatically when it is made. Part 3 only adds the advance *rules*.

## Design

### Terms

- **Uncovered balance** of an invoice = `remaining_amount` minus the amounts of its pending **driver**
  collections, including pending pre-bill driver payments on its booking (money already in the driver's hand
  counts as covered; it settles when staff verify it).
- **Covered** = uncovered balance ≤ 0, or an **approved** udhaar exists on the invoice whose amount ≥ the
  uncovered balance.

### Data (Alembic migration)

New table `due_approvals`:

| column | notes |
|---|---|
| id | `new_id("due")` |
| invoice_id | FK invoices, indexed |
| booking_id | copy, for lookups |
| amount | uncovered balance when requested |
| reason | text, required |
| promise_date | `YYYY-MM-DD`, required, today or later |
| source | `counter` or `driver` |
| pickup_request_id | when source = driver |
| requested_by_id / requested_by_name / requested_by_role | |
| status | `pending` / `approved` / `rejected` / `cancelled` |
| decided_by_name, decided_at, decision_note | |
| created_at | |

Rules: at most one `pending` per invoice. A new request on an invoice cancels nothing silently: it is refused
(409) while one is pending.

Permission key **`credit.approve`** ("Approve udhaar"): in `backend/app/permissions.py`, not in any preset, so only
the owner (`admin`, who has every key) holds it now. Mirror in `frontend/src/types.ts` and
`frontend/src/services/permissions.ts`.

### Money before the bill (pre-bill payments)

The bill is made at QC pass, so money taken at pickup or at drop-off at the counter has no invoice yet.

- Migration: `payments.invoice_id` becomes **nullable**; new column `payments.booking_id` (indexed, filled for
  every new payment). A payment with `invoice_id = NULL` is a **pre-bill payment** of that booking.
- Recording:
  - Driver, pickup leg, no invoice yet: the existing `POST /api/driver/tasks/{ref}/collect` also works before
    the drop (any status from DRIVER_ASSIGNED to AT_WORKSHOP) when the booking has no invoice: creates a
    `pending` payment, gateway `driver`, `invoice_id` NULL. Once the invoice exists, collect works on the drop
    leg only, as today.
  - Counter: `POST /api/bookings/{id}/advance` (`invoices.manage`) `{method, amount, transactionId?}`, gateway
    `counter`, status `success` immediately (staff hold the money). Refused if the booking already has an invoice
    (use the invoice's Record payment instead).
  - Cap: the amount may not exceed the booking's estimated total when the booking has one (typo guard).
- Verifying a pending pre-bill driver payment marks it `success` without settling anything (no invoice yet);
  rejecting works as for any driver collection.
- **Applying**: when an invoice is created for a booking (`create_from_booking`, `create_from_job_card`), every
  pre-bill payment of that booking gets `invoice_id` set; `success` ones are settled at once through `_settle`
  (in creation order, capped at the remaining balance; any excess stays recorded with a note
  "More than the bill: refund ₹X" and the owner is notified); `pending` ones stay pending and settle on verify
  like any driver collection.
- `GET /api/payments` (staff queue) uses an outer join so pre-bill rows show with booking id and customer name
  from the booking.
- Customer and tracker: "Paid in advance ₹X" before the bill exists; after, it is just part of `paidAmount`.

### Backend

`services/dues.py` (new):

- `uncovered(db, invoice) -> int`, `is_covered(db, invoice) -> bool`, `approved_udhaar(db, invoice)`.
- `request(db, invoice, reason, promise_date, source, actor, pickup_request_id=None)`: refuses if covered
  (nothing to approve) or one is pending; notifies holders of `credit.approve` in-app
  (`notify_admins(..., permission="credit.approve")`) **and by email** (`services/mailer.send`, to each such
  active user's email; skipped silently when SMTP is off). Audit log `DUE_REQUESTED`.
- `approve(db, approval, owner, note)` / `reject(db, approval, owner, reason)`: only `pending`; audit log
  `DUE_APPROVED` / `DUE_REJECTED`; notify the requester (user id). On approve, also notify the customer:
  "₹X is due on Invoice #N by <promise date>".
- `approve_inline(db, invoice, owner, reason, promise_date, source)`: the owner at the counter creates an already
  approved record in one step.
- `assert_covered(db, invoice)`: raises `ServiceError(..., 409)` with a message naming the uncovered amount
  ("₹2,400 is still due. Get the owner's udhaar approval first."). Response body also carries
  `code: "DUE_NEEDS_APPROVAL"` and `uncovered` so the UI can open the approval form.

Gates (every way a car is handed back):

1. **Job card deliver → COMPLETED** (`jobcards.deliver_vehicle`, workshop pickup and the final step of a
   doorstep delivery). Body gains optional `payment: {method, amount, transactionId?}` (money received now,
   recorded with the existing `invoices.pay_invoice`; amount may be omitted/0 = nothing received) and optional
   `approveDue: {reason, promiseDate}` (only honoured if the caller has `credit.approve`; otherwise 403). Order:
   record payment → if not covered and `approveDue` given, `approve_inline` → `assert_covered`. The old automatic
   "Collected at handover" payment is **removed**. Dispatch to OUT_FOR_DELIVERY is not gated (the car is still
   with the garage's driver). If no invoice exists for the booking: 409 "Make the invoice first" (call: the bill
   is made at QC pass, so this only catches skipped steps).
2. **Pickup-drop → DELIVERED** by the driver (`routers/driver.py` advance) **and** by staff
   (`routers/workshop.py` `/pickup-drop/{ref}/status`): `assert_covered` on the booking's invoice. No invoice:
   409 "The bill for this car isn't made yet. Call the workshop."

Endpoints:

| method & path | who | does |
|---|---|---|
| `POST /api/invoices/{ref}/due-approval` | `invoices.manage` or `jobcards.manage` | counter request `{reason, promiseDate}` |
| `POST /api/driver/tasks/{ref}/due-approval` | the task's driver | driver request `{reason, promiseDate}`; drop leg only |
| `GET /api/due-approvals?status=` | `credit.approve` | list with invoice number, customer, amount, requester, age |
| `POST /api/due-approvals/{id}/approve` | `credit.approve` | `{note?}` |
| `POST /api/due-approvals/{id}/reject` | `credit.approve` | `{reason}` |
| `GET /api/dues` | `invoices.view` | Baaki khata, grouped by customer |

`GET /api/dues` returns, per customer (grouped by normalised phone digits, else lower-cased email): name, phone,
total owed, oldest promise date, `overdue` (promise date < today), and the invoices: number, booking id, total,
paid, remaining, promise date, approved by, approved at, days since approval. Only invoices with an approved udhaar
and `remaining_amount > 0`.

Driver task (`_task`) gains `dueApproval: {id, status, requestedAt, decisionNote} | null` (latest for the invoice)
and `ownerPhone` (phone of the first active `admin` user with a phone, else the garage phone from the
`settings` brand info). `amountDue` stays; add `uncovered`.

Booking warning: `GET /api/bookings` (staff) adds `customerDue: number` (sum of open udhaar for that customer,
computed once per request with one grouped query, matched by phone digits or email). Creating a booking for a
customer with an **overdue** udhaar sends staff an in-app notification ("Vikram Malhotra has ₹2,400 overdue since
15 Dec").

`test_staff_without_permissions_is_denied_everywhere` and the driver "denied everywhere" test must stay green:
new endpoints are guarded as above.

### Frontend

- **Handover dialog** (`components/tracker/TrackerHandoverModal.tsx` + hook), replacing the direct
  `deliverVehicle` call in `useServiceTracker.moveToStage` for COMPLETED: shows bill, paid, pending driver money;
  input "received now" (₹, Cash/UPI/Card). If a balance remains:
  - caller has `credit.approve`: reason + promise date, button "Approve udhaar & deliver" (one call with
    `approveDue`);
  - otherwise: reason + promise date, "Ask owner to approve" → shows "Waiting for owner…" (polls every 10 s); on
    approve the Deliver button enables; on reject shows the owner's reason.
  Today only `role === 'admin'` may complete delivery in the tracker; widen to `jobcards.manage` to match the
  backend.
- **Owner approvals**: `components/admin/AdminDueApprovals.tsx`, a section at the top of the admin dashboard
  (like `AdminPaymentQueue`) for `credit.approve` holders: customer, invoice, amount, reason, promise date,
  requested by (driver/counter), age; Approve (optional note) / Reject (reason required). Polls every 15 s while
  any are pending.
- **Baaki khata tab**: `components/admin/AdminDuesTab.tsx` (permission `invoices.view`): totals strip (total
  owed, overdue amount, customers), list grouped by customer, overdue rows red, per invoice "Record payment"
  (opens existing `AdminRecordPaymentModal` with the amount editable) and Call/WhatsApp links.
- **Driver**: in `DriverTaskCard`, when `uncovered > 0` and no approved udhaar: "Ask owner for udhaar" form
  (reason, promise date default +7 days) after the collect form; while pending: "Waiting for owner's approval…",
  Delivered button disabled, poll every 10 s; after 10 minutes pending: owner number + Call button; rejected:
  owner's reason, "Bring the car back or collect the full amount". Delivered is enabled when covered.
- **Booking warning**: badge "₹X baaki" on bookings in `AdminBookingsTab` and in the check-in flow when
  `customerDue > 0`.
- Customer side: invoices with approved udhaar show "Due by <promise date>" under Payment info.

### Tests (backend, written first)

- Deliver with full payment → paid, no approval needed; deliver with ₹0 and no approval → 409 with
  `DUE_NEEDS_APPROVAL`; bill stays unpaid (regression for the old auto-pay).
- Partial payment at counter + request + owner approve → deliver OK; remaining stays owed and appears in
  `/api/dues` with promise date; later counter payment clears it from the khata.
- Staff without `credit.approve` can't approve, can't pass `approveDue`; owner inline approve works.
- Reject → still blocked; second pending request refused.
- Driver: DELIVERED blocked while uncovered; pending driver collection of the full amount counts as covered;
  partial collection + approved udhaar for the rest → DELIVERED OK; staff `/pickup-drop/{id}/status` DELIVERED
  is gated too.
- Owner notified (in-app) on request; customer notified on approval; overdue booking notification.
- `customerDue` on bookings; `ownerPhone` and `dueApproval` on driver tasks.
- Existing tests that relied on auto-pay at delivery are updated to send `payment`.
- Pre-bill: driver collects at pickup (no invoice) → pending; verify → success, invoice still absent; QC pass makes
  the invoice → paid amount includes it, drop needs only the rest. Counter advance → applied at invoice creation.
  Advance more than the bill → excess noted, owner notified. Pending pre-bill driver money counts as covered at
  the drop. Counter advance refused once an invoice exists.

## Calls I made (owner can change)

- Pending driver collections count as covered.
- No invoice → delivery refused (counter and drop).
- Owner number for the safety net = owner account phone, else garage phone.
- Customer is told about the udhaar and its promise date in-app.
- Promise date required, must be today or later; default in the driver form is +7 days.
- Approval amount is fixed at request time; if the bill later grows beyond it, a new approval is needed.

## Left to the builder

Exact component split (keep files under ~200 lines), copy/wording, polling helpers, migration naming,
query shapes.
