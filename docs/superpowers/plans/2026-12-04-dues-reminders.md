# Dues Part 2 (Reminders, Waivers, Past Dues) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Get owed money back: daily WhatsApp reminder list + automatic emails, owner-only settlement waivers, old dues
enforced at the next handover, warnings on bookings, and Part 1's Hinglish renamed to English.

**Architecture:** Everything hangs off Part 1's single "owed" number (invoice remaining) and single gate
(`dues.assert_covered`). Waivers are a `waived_amount` column plus a history table. Reminders are logged in a
`due_reminders` table. Emails come from one daily job inside the API process, claimed through a `settings` row.

**Tech Stack:** FastAPI, SQLAlchemy 2, Alembic, pytest (temp SQLite); React 19 + TypeScript + Tailwind v4.

**Spec:** `docs/superpowers/specs/2026-12-04-dues-reminders-design.md` (Part 1:
`docs/superpowers/specs/2026-12-04-udhaar-core-design.md`)

## Global Constraints

- English everywhere in the product (code, identifiers, comments, docs, API texts, notifications, UI). Keep the
  Alembic revision id `0006_udhaar` as is.
- Invoice remaining stays the only "owed" number: `max(0, total - paid_amount - waived_amount)`.
- Waived money never appears in `paid_amount`, payment rows or the payment queue.
- Only `credit.approve` waives or undoes a waiver. Reminders need `invoices.manage`. Dues list needs `invoices.view`.
- Every new endpoint has a permission guard (`test_staff_without_permissions_is_denied_everywhere` must pass).
- Dates for promises, overdue and reminders are IST (`Asia/Kolkata`) dates, never `date.today()`.
- `SessionLocal` has autoflush off: `db.flush()` before same-request queries on rows just changed.
- Tests never send real email: stub `mailer.enabled`/`mailer.send` (the `outbox` fixture pattern in Part 1 tests).
- Schema changes only via Alembic migration `0007_dues_reminders`.
- No commits without the owner's per-operation OK (CLAUDE.md). "Checkpoint" = tests pass + ledger line.
- Run backend tests: `cd backend && .venv/Scripts/python -m pytest -q -p no:cacheprovider`. Frontend check:
  `cd frontend && npx tsc --noEmit`.

## Review Focus

1. Waive while a customer UPI claim / driver collection is pending → waive is capped below it, and the claim can
   still be verified → `test_waive_cap_excludes_pending_money` (Task 3).
2. Two cars of the same customer in the garage at once → neither blocks the other's handover; only a car that has
   left counts as old dues → `test_cars_still_in_garage_are_not_past_dues` (Task 4).
3. Same customer, phone typed differently on the old and the new booking → old dues still found →
   `test_past_dues_match_phone_formats` (Task 4).
4. "Mark sent" pressed twice, or the daily job run twice on one day → one reminder row, one email →
   `test_mark_sent_twice_logs_once`, `test_daily_job_runs_once_per_day` (Tasks 6, 7).
5. Server clock in UTC between 00:00 and 05:30 IST → the promise date and stage use the IST date →
   `test_stage_uses_ist_date` (Task 2).

---

### Task 1: English rename of Part 1

**Files:**
- Create: `backend/tests/test_language.py`
- Rename: `backend/tests/test_udhaar.py` → `backend/tests/test_dues.py`,
  `frontend/src/components/driver/DriverUdhaarRequest.tsx` → `DriverCreditRequest.tsx`
- Modify: every file `test_language` reports (about 25: `services/dues.py`, `routers/dues.py`, `routers/driver.py`,
  `routers/invoices.py`, `routers/bookings.py`, `services/jobcards.py`, `services/pickups.py`,
  `services/invoices.py`, `schemas.py`, `models.py`, `permissions.py`, `frontend/src/types.ts`, `services/*.ts`,
  `components/admin/*Due*`, `components/AdminDashboard.tsx`, `components/admin/AdminBookingsTab.tsx`,
  `components/tracker/*`, `components/driver/*`), plus `CLAUDE.md`, `ARCHITECTURE.md`, `backend/README.md`

**Interfaces:**
- Produces: `DriverService.requestCredit(taskId, reason, promiseDate)`, model hook `m.requestCredit`, component
  `DriverCreditRequest`. The tab id stays `'dues'`, label `'Dues'`. Permission label `"Credit approval"`.

- [ ] **Step 1: Write the failing test** `test_no_hinglish_in_product`. It walks `backend/app` (`*.py`) and
  `frontend/src` (`*.ts`, `*.tsx`), skipping `__pycache__`. It asserts that no line matches
  `re.compile(r"udhaar|baaki|khata|namaste|chhod", re.I)`, and lists offending `path:line` in the failure message.
  `backend/alembic` is not scanned.
- [ ] **Step 2: Run** `pytest tests/test_language.py`. Expected: FAIL listing about 25 files.
- [ ] **Step 3: Rename.**
  - UI copy:
    - "Baaki khata" → "Dues".
    - "₹X baaki" → "₹X due".
    - "Udhaar waiting for you" → "Credit requests".
    - "Ask owner for udhaar" → "Ask owner for credit".
    - "Owner approved udhaar" → "Owner approved credit".
    - "Approve udhaar & hand over" → "Approve credit & hand over".
    - The WhatsApp text "Namaste {name}, …" → "Hello {name}, …".
  - Backend notifications and errors: same wording ("Credit approved", "Credit not approved", "Booking from a
    customer with overdue dues", the DueNotCovered message "…Get the owner's credit approval first.").
  - Identifiers and comments as listed in Interfaces.
  - Rename the two files with a plain file move (no git commands), content unchanged apart from the wording.
- [ ] **Step 4: Run** the full backend suite + `npx tsc --noEmit`. Expected: all pass, `test_no_hinglish_in_product`
  passes.
- [ ] **Step 5: Checkpoint.**

### Task 2: IST dates

**Files:**
- Modify: `backend/app/services/common.py` (add `ist_today`), `backend/app/schemas.py` (`DueRequestIn` promise
  check), `backend/app/services/dues.py` (every `date.today()`)
- Test: `backend/tests/test_dues.py`

**Interfaces:**
- Produces: `common.ist_today() -> date` (from the existing `ist_now()`). All later tasks use it.

- [ ] **Step 1: Write failing tests.**
  - `test_stage_uses_ist_date`: monkeypatch `common.ist_now` to `2026-12-05 01:00 IST` (UTC date still 12-04).
    A request with `promiseDate="2026-12-04"` gets 422, and one with `"2026-12-05"` is accepted.
  - `test_overdue_uses_ist_date`: an approval with promise `2026-12-04`, at that monkeypatched time, is
    `overdue: true` in `GET /api/dues`.
- [ ] **Step 2: Run.** Expected: FAIL (validation and overdue use the server date).
- [ ] **Step 3: Implement** `ist_today()`. Replace `date.today()` in `DueRequestIn`, `dues._check_promise`,
  `open_dues` and `overdue_for`. Patchable: call through the `common` module.
- [ ] **Step 4: Run** the full suite. Expected: PASS.
- [ ] **Step 5: Checkpoint.**

### Task 3: Settlement waivers (backend)

**Files:**
- Create: `backend/alembic/versions/0007_dues_reminders.py` (revision `0007_dues_reminders`, down
  `0006_udhaar`). It adds `invoices.waived_amount INT NOT NULL DEFAULT 0` and creates tables `invoice_waivers`
  and `due_reminders` (columns as in the spec; index `invoice_id`, and `due_reminders.customer_key`).
- Modify: `backend/app/models.py` (`Invoice.waived_amount`, `InvoiceWaiver`, `DueReminder`),
  `backend/app/services/invoices.py`, `backend/app/services/dues.py`, `backend/app/routers/invoices.py`,
  `backend/app/schemas.py`
- Test: `backend/tests/test_dues.py`

**Interfaces:**
- Produces:
  - `invoices._remaining(inv)` now `max(0, total - paid - waived)`.
  - `invoices.refresh_status(db, invoice) -> None`: recomputes `remaining_amount` and `payment_status` (`paid`,
    `partially_paid`, `pending`, or `settled` when remaining is 0 and waived > 0); used by `_settle` and waivers.
  - `invoices.pending_money(db, invoice) -> int`: the sum of pending payments of every gateway.
  - `dues.waive(db, invoice, amount, reason, owner, request_id=None) -> InvoiceWaiver`.
  - `dues.undo_waiver(db, waiver, owner) -> InvoiceWaiver`.
  - `dues.car_left(db, invoice) -> bool`: booking status COMPLETED or a pickup DELIVERED.
  - Schemas `WaiveIn {amount: int ≥1, reason: str 1..300 non-blank, requestId?: str ≤80}`.
  - Endpoints:
    - `POST /api/invoices/{ref}/waive` (`credit.approve`) → invoice payload + `waivers`.
    - `POST /api/invoices/{ref}/waivers/{waiver_id}/undo` (`credit.approve`).
  - Invoice detail and list payloads gain `waivedAmount`. Detail gains `waivers: [{id, amount, reason, createdByName,
    createdAt, undoneAt?, undoneByName?}]`.
  - `InvoiceWaiver` serialized camelCase.

- [ ] **Step 1: Write failing tests** (reuse Part 1 helpers `ready_job`, `unpaid_invoice`, `driver_trip`,
  `pending_rows`, `invoice`):
  - `test_waive_part_keeps_cash_true`: total T, pay T-303 at the counter, waive 303. Then: `paidAmount == T-303`,
    `waivedAmount == 303`, `remainingAmount == 0`, `paymentStatus == "settled"`, and the payments list has no 303
    row.
  - `test_only_credit_approve_can_waive`: a manager preset (`invoices.manage`) gets 403. A customer gets 403.
  - `test_waive_cap_excludes_pending_money`: invoice T, driver collection of 500 pending at the drop. Waiving
    T-499 → 422, waiving T-500 → 200. Then verifying the driver row → 200 and status `settled`.
  - `test_waive_requires_reason`: a blank reason gives 422.
  - `test_waive_same_request_id_once`: sending the same `requestId` twice leaves one waiver and `waivedAmount`
    unchanged.
  - `test_waive_lets_car_go`: an unpaid job, waive all → `deliver` (no payment) returns 200.
  - `test_waive_cancels_pending_request`: a pending credit request, waive the rest → the request is not in the
    pending list.
  - `test_waive_notifies_customer`: an outbox email or in-app notification text contains "settled" (full) or
    "is still due" (part).
  - `test_undo_waiver_before_car_left`: undo → remaining back, status `partially_paid`/`pending`, waiver has
    `undoneAt`.
  - `test_undo_after_car_left_creates_credit`: waive all, deliver, undo. The Dues list has the invoice with
    remaining = the waived amount, and the approval source is `waiver_undone` with promise date = IST today + 7.
- [ ] **Step 2: Run.** Expected: FAIL (no endpoint/column).
- [ ] **Step 3: Implement.**
  - Migration and models.
  - `_remaining` and `refresh_status`. `_settle` must call `refresh_status` instead of its own status lines.
  - Waive cap: `remaining - pending_money`, else `ServiceError(422)`.
  - Idempotency: an `invoice_waivers.request_id` column (String(80), nullable). Add it to the migration.
  - After a waive or undo: `db.flush()`, then cancel pending credit requests if uncovered is 0 (the same hook as
    `_settle`), notify, and write an audit log (`DEBT_WAIVED` / `WAIVER_UNDONE`).
  - Undo after the car left with no covering approval: create an approved `DueApproval` (source `waiver_undone`,
    promise `ist_today()+7`), and `notify_admins(..., permission="credit.approve")`.
  - Grep every `"paid"` comparison in backend (`invoices.py`, `jobcards.py`, `routers/invoices.py`) and treat
    `settled` as closed too.
- [ ] **Step 4: Run** the full suite. Expected: PASS. `tests/test_migrations.py` passes (models match the migration).
- [ ] **Step 5: Checkpoint.**

### Task 4: Past dues at handover (backend)

**Files:**
- Modify: `backend/app/services/dues.py`, `backend/app/services/invoices.py`, `backend/app/services/jobcards.py`,
  `backend/app/routers/driver.py`, `backend/app/routers/dues.py`
- Test: `backend/tests/test_dues.py`

**Interfaces:**
- Consumes: `dues.car_left`, `ist_today`, `customer_key`.
- Produces:
  - `dues.past_dues(db, invoice) -> list[dict]` with `{invoiceId, invoiceNumber, remaining, promiseDate|None,
    daysLate}`, oldest first. These are other bills of the same `customer_key` where `car_left` is true and
    `uncovered > 0`.
  - `dues.total_owed(db, invoice) -> int` = `uncovered(invoice) + sum(past remaining)`.
  - `assert_covered` passes when `total_owed == 0` or the approval on this bill has `amount >= total_owed`.
  - `DueNotCovered(uncovered, total_owed, past)` adds `totalOwed` and `pastDues` to `extra`.
  - `dues.request` and `approve_inline` set `amount = total_owed`.
  - `invoices.allocate(db, invoice, past: list[Invoice], method, amount, txn, actor, *, gateway: "counter"|"driver")
    -> list[Payment]` applies the amount oldest past bill first, then `invoice`.
    - Counter: `pay_invoice` per bill, with `transaction_id=f"{txn}-{n}"` so retries dedupe.
    - Driver: one pending `driver_collection` row per bill.
    - Leftover money beyond the total → 422.
  - `deliver_vehicle` uses `allocate` for its `payment`. The driver `collect` on the drop leg uses `allocate`.
  - Driver task gains `pastDues` and `totalOwed`. `uncovered` stays this bill's amount.
  - `GET /api/due-approvals` rows gain `customerOpenDues: {total, oldestPromiseDate, daysLate} | null`.

- [ ] **Step 1: Write failing tests.**
  - `test_old_dues_block_next_handover`:
    - Customer X, bill A: approve credit, deliver.
    - Bill B: pay B in full, then deliver B → 409. The response has `totalOwed == A_remaining` and
      `pastDues[0].invoiceId == A`.
  - `test_paying_old_dues_at_handover_releases_car`: deliver B with a payment of `A_remaining + B_total` → 200.
    A and B are both `paid`.
  - `test_fresh_approval_must_cover_old_dues`: request credit on B. The approval amount == `A_rem + B_rem`.
    Approve → deliver 200.
  - `test_cars_still_in_garage_are_not_past_dues`: the same customer has two jobs at QC, both unpaid. Approving
    credit on each covers only its own bill, and both deliver.
  - `test_past_dues_match_phone_formats`: bill A on "+91 98221 44556", bill B on "9822144556" → B blocked by A.
  - `test_driver_collect_allocates_oldest_first`: old bill A left; driver at B's drop collects `A_rem + B_rem`.
    There are two pending rows: A's for `A_rem`, B's for `B_rem`. The task shows `totalOwed` 0 uncovered after.
  - `test_approval_list_shows_customer_open_dues`: a request on B shows `customerOpenDues.total == A_rem`.
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement** per Interfaces. Keep Part 1 tests green: with no past dues, behaviour is unchanged.
- [ ] **Step 4: Run** the full suite. Expected: PASS.
- [ ] **Step 5: Checkpoint.**

### Task 5: Booking warnings (backend)

**Files:**
- Modify: `backend/app/services/dues.py`, `backend/app/routers/bookings.py`
- Test: `backend/tests/test_dues.py`

**Interfaces:**
- Produces:
  - `dues.waived_by_customer(db) -> dict[str, int]`: active (not undone) waivers summed by `customer_key`.
  - The bookings list adds `customerWaived` for non-customer roles.
  - The create-booking notification fires when the customer has **any** open dues. Text: "Booking from a customer
    who owes ₹X (oldest promise DATE)", permission `bookings.manage`.

- [ ] **Step 1: Write failing tests.**
  - `test_booking_row_shows_waived_before`: waive 303 on X's bill → X's new booking row has `customerWaived == 303`.
    A customer viewer has no such key.
  - `test_booking_alert_for_any_open_dues`: dues not yet overdue → a staff notification containing "owes" exists.
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** the full suite. Expected: PASS.
- [ ] **Step 5: Checkpoint.**

### Task 6: Reminders (backend)

**Files:**
- Create: `backend/app/services/reminders.py`
- Modify: `backend/app/routers/dues.py`, `backend/app/schemas.py`
- Test: `backend/tests/test_reminders.py`

**Interfaces:**
- Consumes: `dues.open_dues`, `ist_today`, `DueReminder`, `brand_info` setting (`name`, `phoneDisplay`, `upiId`).
- Produces:
  - `reminders.stage(promise: date, today: date) -> str | None`:
    - `"due_tomorrow"` when promise = today+1.
    - `"due_today"` when promise = today.
    - `"overdue"` when 1 to 14 days late.
    - `"final"` when 15 or more days late.
    - Otherwise None.
  - `reminders.message(customer: dict, stage: str, brand: dict) -> str`: English text with the name, total, each bill
    number and amount, the promise date or days late, `upi://pay?pa=<upi>&pn=<name>&am=<total>&cu=INR&tn=Dues`, and
    the garage phone. `final` adds "This is a final reminder. Please pay or call us to arrange payment."
  - `reminders.today_list(db, today) -> list[dict]`: one row per customer `{customerKey, customerName,
    customerPhone, stage, totalDue, daysLate, invoices, lastReminder: {channel, at, by}|None, message}`. Inclusion
    rule as in the spec, using WhatsApp rows only. The stage comes from the customer's earliest promise date.
  - `reminders.mark_sent(db, customer_key, stage, staff) -> int`: logs one `whatsapp` row per open bill, at most
    once per customer, stage and IST day. Returns the rows added.
  - `reminders.call_list(db, today) -> list[dict]`: customers in `final` with 2 or more `final` rows on any channel.
  - Endpoints (all `invoices.manage`):
    - `GET /api/dues/reminders/today`.
    - `POST /api/dues/reminders` (`ReminderSentIn {customerKey, stage}`).
    - `GET /api/dues/call-list`.
  - Each Dues bill gains `lastReminder`.

- [ ] **Step 1: Write failing tests.**
  - `test_stage_boundaries`: offsets +1, 0, -1, -14, -15, +2 → `due_tomorrow`, `due_today`, `overdue`, `overdue`,
    `final`, None.
  - `test_today_list_includes_due_tomorrow_then_due_today`: after marking `due_tomorrow` sent, the next IST day lists
    `due_today`.
  - `test_overdue_repeats_every_3_days`: sent on day 0 → not listed on days 1 and 2, listed on day 3.
  - `test_mark_sent_twice_logs_once`.
  - `test_message_has_upi_link_and_bills`: the text contains the `upi://pay?` exact amount, every invoice number
    and the garage phone. `final` has "final reminder". No Hinglish words.
  - `test_call_list_after_two_finals`: 2 `final` rows (one email, one WhatsApp) → listed.
  - `test_paid_customer_not_listed`.
  - `test_reminder_endpoints_need_invoices_manage`: front desk (`invoices.view`) gets 403.
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement.** Pass `today` explicitly; routers pass `ist_today()`.
- [ ] **Step 4: Run** the full suite. Expected: PASS.
- [ ] **Step 5: Checkpoint.**

### Task 7: Daily job (backend)

**Files:**
- Modify: `backend/app/services/reminders.py`, `backend/app/main.py` (`lifespan`), `backend/app/config.py`
  (`due_reminder_emails: bool = True`), `backend/.env.example`, `backend/tests/conftest.py`
  (`DUE_REMINDER_EMAILS=false`)
- Test: `backend/tests/test_reminders.py`

**Interfaces:**
- Produces:
  - `reminders.claim_day(db, today) -> bool`. It sets `settings["due_reminders_last_run"]` to the ISO date with a
    conditional UPDATE, inserting the row if it is missing. True only for the one caller that changed it.
  - `reminders.run_daily(db, today) -> dict` returns `{"emails": n, "inapp": n, "callList": n}`. For each customer
    in `open_dues`, with a stage due by the email schedule (`due_tomorrow`, `due_today`, then every 7 days while
    late):
    - in-app notify (when the customer has an account);
    - email when `settings.due_reminder_emails and mailer.enabled()` and the email is real (not empty), logging a
      `due_reminders` row with channel `email` and sent_by `system`.
    - Then, if the `call_list` is not empty, it notifies `credit.approve` holders once.
  - `lifespan` starts an `asyncio` task looping every 15 minutes. At or after 10:00 IST it opens a session, and if
    `claim_day` succeeds it calls `run_daily`. The task is cancelled on shutdown, and errors are logged, never
    raised.

- [ ] **Step 1: Write failing tests.**
  - `test_daily_job_runs_once_per_day`: `claim_day` gives True then False on the same day, and True the next day.
  - `test_daily_job_emails_by_schedule`: with the outbox stubbed and the flag patched on, a `due_today` customer
    gets an email and a `due_reminders` email row. An overdue customer emailed 3 days ago gets none, and 7 days ago
    gets one.
  - `test_daily_job_inapp_and_call_list_without_smtp`: `mailer.enabled` returns False → no emails, but the owner gets
    the call-list notification when it is not empty.
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement.** Keep the loop thin. All logic is in `run_daily` so tests call it directly.
- [ ] **Step 4: Run** the full suite. Expected: PASS.
- [ ] **Step 5: Checkpoint.**

### Task 8: Waivers and settled status (frontend)

**Files:**
- Create: `frontend/src/components/admin/AdminWaiveModal.tsx` (owner only)
- Modify: `frontend/src/types.ts` (`Invoice.waivedAmount?`, `waivers?`, `paymentStatus` adds `'settled'`;
  `DueApproval.source` adds `'waiver_undone'`; `DueApproval.customerOpenDues?`), `frontend/src/services/dueService.ts`
  (`waive(invoiceId, amount, reason, requestId)`, `undoWaiver(invoiceId, waiverId)`), every `=== 'paid'` /
  `paymentStatus` check found by grep (`paymentService.ts`, `CustomerInvoicesTab.tsx`, `CustomerDashboard.tsx`,
  `AdminInvoicesTab.tsx`, `usePayInvoice.tsx`, `useServiceTracker.tsx`) so `settled` counts as closed and shows
  "Settled",
  `frontend/src/components/admin/AdminDuesTab.tsx` (a "Waive" button for `allowed.credit`; "Waived" in the totals
  strip), `frontend/src/components/payment/PayInvoicePanel.tsx` and the tracker invoice tab (show "Waived ₹X" when
  > 0)

**Interfaces:**
- Consumes: Task 3 endpoints and payload fields.

- [ ] **Step 1: Implement.**
  - The dialog has an amount (empty default), a reason, and a preview "New due: ₹X". `requestId` comes from
    `useRef` once per dialog. A ref guard prevents a double submit.
  - Waiver history with an Undo button sits in the same dialog, under the form.
- [ ] **Step 2: Run** `npx tsc --noEmit`. Expected: no errors.
- [ ] **Step 3: Checkpoint.**

### Task 9: Past dues and warnings (frontend)

**Files:**
- Modify:
  - `frontend/src/services/apiClient.ts` (`ApiError.totalOwed?`, `pastDues?`).
  - `frontend/src/components/tracker/useHandover.tsx` + `TrackerHandoverModal.tsx`: list old bills above this bill;
    `due` = `totalOwed`.
  - `frontend/src/components/driver/DriverCollectPayment.tsx` + `DriverCreditRequest.tsx` + `DriverTaskCard.tsx`:
    "Old dues" lines; the collect amount is up to `totalOwed`; covered uses `totalOwed`.
  - `frontend/src/components/admin/AdminDueApprovals.tsx`: red "Already owes ₹X, N days late".
  - `frontend/src/components/admin/AdminBookingsTab.tsx`: amber `₹X waived before` badge from `customerWaived`.
  - `frontend/src/types.ts`: `DriverTask.pastDues`, `totalOwed`; `Booking.customerWaived?`.

**Interfaces:**
- Consumes: Task 4 and Task 5 payload fields.

- [ ] **Step 1: Implement.** Before the server answers, the handover dialog shows `remaining` only. After a 409 it
  shows the old bills from `pastDues`.
- [ ] **Step 2: Run** `npx tsc --noEmit`. Expected: no errors.
- [ ] **Step 3: Checkpoint.**

### Task 10: Remind today and Call personally (frontend)

**Files:**
- Create: `frontend/src/components/admin/AdminRemindToday.tsx`, `frontend/src/components/admin/AdminCallList.tsx`,
  `frontend/src/services/reminderService.ts` (`today()`, `markSent(customerKey, stage)`, `callList()`)
- Modify: `frontend/src/components/admin/AdminDuesTab.tsx` (render both above the list for `allowed.invoices`;
  "Last reminded …" per bill), `frontend/src/types.ts` (`ReminderRow`, `ReminderStage`)

**Interfaces:**
- Consumes: Task 6 endpoints.

- [ ] **Step 1: Implement.**
  - Each row shows the name, stage label (`Due tomorrow` / `Due today` / `N days late` / `Final reminder`), and
    total.
  - **WhatsApp** opens `https://wa.me/91<last10>?text=<encoded message>` in a new tab.
  - **Sent** calls `markSent` (ref guard) and removes the row.
  - Call personally rows show the phone, a `tel:` Call button and the days late.
- [ ] **Step 2: Run** `npx tsc --noEmit`. Expected: no errors.
- [ ] **Step 3: Checkpoint.**

### Task 11: Docs and end-to-end check

**Files:**
- Modify: `CLAUDE.md` (the "Where things live" dues row: waivers, reminders, daily job), `backend/README.md`
  (endpoints table + behaviour: waivers, past dues, reminders, `DUE_REMINDER_EMAILS`), `ARCHITECTURE.md` (tables
  `invoice_waivers`, `due_reminders`; Dues tab parts)

- [ ] **Step 1: Docs.**
- [ ] **Step 2: Verify.** Full pytest → all pass. `cd frontend && npm run lint && npm run build` → no errors.
  `test_no_hinglish_in_product` passes.
- [ ] **Step 3: Browser run** on the isolated stack (SQLite in the scratchpad, API :8010 with
  `DUE_REMINDER_EMAILS=false`, web :3010; never the owner's MySQL or ports 3000/8000).
  - Remind today list → WhatsApp link opens with the text → Sent removes the row.
  - Owner waives 303 → bill Settled, Dues total drops.
  - Old dues block the next handover, and paying the total releases it.
  - Booking badges show.
  - No page errors.
- [ ] **Step 4: Checkpoint** (ask before committing).
