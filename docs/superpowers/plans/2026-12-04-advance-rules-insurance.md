# Advance Rules and Insurance Split Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Require an advance before work starts on big quotes and on customers who owe money (owner can
override), and split cashless insurance bills into insurer share and customer share, with insurer receivables.

**Architecture:** Part 3 is one service, `services/advances.py`, with a gate called wherever a booking first enters
WORK_IN_PROGRESS (marked by `bookings.work_started_at`). Part 4 adds `invoices.insurer_share` to the single balance
formula, plus an `insurance_claims` table. Gate, Dues, reminders and old dues then exclude insurer money
automatically.

**Tech Stack:** FastAPI, SQLAlchemy 2, Alembic, pytest (temp SQLite); React 19 + TypeScript + Tailwind v4.

**Spec:** `docs/superpowers/specs/2026-12-04-advance-rules-insurance-design.md` (earlier parts: `2026-12-04-udhaar-core-design.md`, `2026-12-04-dues-reminders-design.md`)

## Global Constraints

- English only in product text, identifiers and docs (`tests/test_language.py` must stay green).
- The customer balance stays `invoices._remaining`, now `max(0, total − insurer_share − paid_amount − waived_amount)`.
  `refresh_status` is the only writer.
- Insurer money never appears in Dues, reminders, old dues, booking badges, the handover gate or the waive cap.
- Advance gate only while `booking.work_started_at` is empty (first start of work). QC rework and resuming after
  additional work are never gated.
- Default advance rules: `{"enabled": true, "quoteThreshold": 10000, "percent": 50}` in settings key
  `advance_rules`. That key is NOT public.
- Permissions:
  - advance rules: `pricing.manage`;
  - override: `credit.approve`;
  - claim create or edit: `jobcards.manage` or `invoices.manage`;
  - insurer payment: `invoices.manage`;
  - close short: `credit.approve`;
  - receivables list: `invoices.view`.
- Autoflush is off: flush before same-request queries. Use IST dates (`common.ist_today`). Stub the mailer in tests.
- Schema changes only in migration `0008_advance_insurance` (down `0007_dues_reminders`).
- No commits without the owner's OK. "Checkpoint" means tests pass and a ledger line is written.
- Tests:
  - backend: `cd backend && .venv/Scripts/python -m pytest -q -p no:cacheprovider`;
  - frontend: `cd frontend && npx tsc --noEmit`.

## Review Focus

1. Additional-work resume (WIP → APPROVAL_PENDING → WIP) or QC fail → never blocked by the advance gate →
   `test_resume_after_additional_work_not_gated` (Task 2).
2. Advance taken by a driver at pickup and not yet confirmed counts toward starting work →
   `test_driver_advance_counts_for_start` (Task 2).
3. A cashless customer's bill shows only the customer's share in Dues and reminders, and their booking badge
   ignores the insurer part → `test_cashless_customer_share_only_in_dues` (Task 3).
4. The same insurer payment sent twice (retry) → recorded once →
   `test_insurer_payment_same_request_once` (Task 3).
5. A quotation far above the booking estimate → staff can record the advance it needs →
   `test_advance_up_to_quote_total` (Task 2).

---

### Task 1: Migration 0008 and models

**Files:**
- Create: `backend/alembic/versions/0008_advance_insurance.py`
- Modify: `backend/app/models.py`, `backend/scripts/seed.py` (seeded bookings already in or past
  WORK_IN_PROGRESS get `work_started_at`), `backend/scripts/setup_production.py` (adds the `advance_rules` setting)
- Test: `backend/tests/test_migrations.py` (existing: models match migrations), `backend/tests/test_advances.py`
  (new)

**Interfaces:**
- Produces:
  - `Booking.work_started_at: datetime|None`, `Booking.advance_override_reason|by|at`.
  - `Invoice.insurer_share: int` (default 0).
  - `InvoiceWaiver.source: str` (`owner`|`insurer_short`, default `owner`).
  - `InsuranceClaim` model (columns as in the spec; `booking_id` unique). Insurer payments are not a table of their
    own: they are `payments` rows with gateway `insurer`.
  - `DueApproval.source` accepts `insurer_short` (String(16) already fits).
- Backfill in the upgrade: set `work_started_at = now` for bookings whose status (upper-cased) is NOT in
  `BOOKING_CONFIRMED, CHECKED_IN, INSPECTION, DIAGNOSIS, QUOTE_PENDING, CANCELLED, PENDING, CONFIRMED`.

- [ ] **Step 1: Write the failing test** `test_seeded_work_in_progress_has_started` in `test_advances.py`. A seeded
  booking whose status is WORK_IN_PROGRESS (query via SessionLocal) has `work_started_at` set. A seeded
  BOOKING_CONFIRMED booking has None.
- [ ] **Step 2: Run** the test and `tests/test_migrations.py`. Expected: FAIL (no column).
- [ ] **Step 3: Implement** the migration (batch_alter_table for SQLite), the models and the seed stamping. The seed
  uses the same status rule as the backfill.
- [ ] **Step 4: Run** the full suite. Expected: PASS.
- [ ] **Step 5: Checkpoint.**

### Task 2: Advance rules (backend, Part 3)

**Files:**
- Create: `backend/app/services/advances.py`
- Modify:
  - `backend/app/services/jobcards.py`: `sync_booking` calls the gate and stamps when the new status is
    WORK_IN_PROGRESS.
  - `backend/app/services/bookings.py`: `update_status_without_job_card` calls the same gate.
  - `backend/app/routers/bookings.py`: quotation approval, the override endpoint, read fields.
  - `backend/app/services/invoices.py`: the `record_prebill` cap.
  - `backend/app/routers/catalog.py`: `GET/PUT /api/advance-rules`.
  - `backend/app/schemas.py`, `backend/app/services/dues.py`: a `past_dues_for_customer(db, phone, email,
    exclude_booking_id)` helper reusing the `past_bills` rules.
  - `backend/app/main.py`: `ServiceError` extra already merged; nothing new.
- Test: `backend/tests/test_advances.py`

**Interfaces:**
- Produces:
  - `advances.rules(db) -> dict` (defaults merged).
  - `advances.requirement(db, booking) -> dict`: `{required, paid, missing, oldDues, oldDuesTotal, reasons: list[str],
    base, override: {reason, by, at}|None}`. `reasons` uses the codes `"big_quote"`, `"owes_money"`, `"waived_before"`.
  - `advances.can_start(db, booking) -> bool`.
  - `advances.mark_work_started(db, booking) -> None`: raises `AdvanceNeeded` (ServiceError 409, `extra =
    {"code": "ADVANCE_NEEDED", **requirement}`) unless allowed; sets `work_started_at` if empty.
  - Endpoints:
    - `POST /api/bookings/{id}/advance-override {reason}` (`credit.approve`).
    - `GET /api/advance-rules` (`bookings.manage`|`pricing.manage`|`invoices.manage`).
    - `PUT /api/advance-rules {enabled, quoteThreshold ≥ 0, percent 0–100}` (`pricing.manage`).
  - `GET /api/bookings/{id}` adds `advanceRequirement`. The tracking payload adds `advanceRequirement` (staff full;
    customer `{required, paid, missing, oldDuesTotal}`).
  - The bookings list adds `advanceMissing` for staff (0 once work started).
  - Quotation approval returns `{..., "advanceNeeded": requirement}` and keeps the booking status when not
    allowed. It notifies the customer (by email/in-app) and `bookings.manage`.

- [ ] **Step 1: Write failing tests** (helpers from `test_dues.py`: `new_booking`, `ready_job`-style check-in,
  `left_on_credit`, `waive`):
  - `test_small_job_starts_without_advance`: estimate below 10,000, no history → move to WIP is 200.
  - `test_big_quote_needs_half_before_work`:
    - A quotation item cost making the total ≥ 10,000 is approved by admin. The response has `advanceNeeded.missing
      == ceil(total*0.5)` and the booking is not WIP.
    - The job-card status to WORK_IN_PROGRESS is 409 with code `ADVANCE_NEEDED`.
    - A counter advance of `missing` → WIP is 200.
  - `test_advance_up_to_quote_total`: estimate small, quote 40,000 → `POST /bookings/{id}/advance` of 20,000 is
    accepted (was capped at the estimate).
  - `test_customer_with_old_dues_needs_clearing_and_half`: old dues exist (`left_on_credit` on the same phone) on a
    small job. Then `requirement.oldDuesTotal > 0`, `required == ceil(base*0.5)`, and WIP is refused until the old
    bill is paid and the advance recorded.
  - `test_waived_before_needs_half`: an owner waiver on an earlier bill → `waived_before` in reasons.
  - `test_driver_advance_counts_for_start`: a pending driver advance of the required amount → WIP is 200.
  - `test_owner_override_starts_work`: `advance-override` with a reason → WIP is 200, and an audit log entry
    `ADVANCE_OVERRIDE` exists. A manager (`invoices.manage`) gets 403.
  - `test_resume_after_additional_work_not_gated`: a started job goes WIP → APPROVAL_PENDING → WIP with no advance
    → 200. QC fail back to WIP → 200.
  - `test_rules_off_or_changed`: PUT rules `{enabled: false}` → a big quote starts freely. With `{quoteThreshold:
    5000, percent: 30}` the required amount follows. The front desk (no `pricing.manage`) PUT gets 403.
    `advance_rules` is not in `GET /api/settings`.
  - `test_customer_sees_missing_advance`: the customer's tracking shows `advanceRequirement.missing` and no
    `reasons`.
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement.**
  - The base: approved quotation `total` if one exists, else `price_breakdown.grandTotal`. For a cashless claim,
    subtract its `approved_amount`, and skip rule 1 when no amount is set (Task 3 creates claims; read the
    `InsuranceClaim` table directly here, since it exists from Task 1).
  - `paid`: pre-bill payments `success` or (`pending` and gateway `driver`).
  - The `record_prebill` cap becomes `max(estimate, approved quotation total)`.
- [ ] **Step 4: Run** the full suite. Expected: PASS.
- [ ] **Step 5: Checkpoint.**

### Task 3: Insurance split (backend, Part 4)

**Files:**
- Create: `backend/app/services/insurance.py`, `backend/app/routers/insurance.py` (registered in `main.py`)
- Modify:
  - `backend/app/services/invoices.py`: `_remaining` includes `insurer_share`; `create_from_booking` and
    `create_from_job_card` apply the claim.
  - `backend/app/services/dues.py`: `waived_by_customer` and rule-2 waivers ignore `source == "insurer_short"`;
    a waiver helper accepts `source`.
  - `backend/app/routers/invoices.py` and `backend/app/routers/bookings.py`: claim in the payloads.
  - `backend/app/routers/driver.py`: `insurerShare` on the task.
  - `backend/app/schemas.py`.
- Test: `backend/tests/test_insurance.py`

**Interfaces:**
- Produces:
  - `insurance.upsert_claim(db, booking, data, actor) -> InsuranceClaim`.
  - `insurance.apply_to_invoice(db, invoice) -> None`: sets `insurer_share = min(approved_amount, total)` for
    cashless, else 0. It calls `refresh_status`, and handles a refund-due or the car having left as in the spec.
  - `insurance.record_insurer_payment(db, claim, amount, reference, request_id, staff) -> Payment`.
  - `insurance.close_short(db, claim, action: "customer_pays"|"waive", reason, owner) -> InsuranceClaim`.
  - `insurance.receivables(db) -> list[dict]`.
  - Endpoints:
    - `PUT /api/bookings/{id}/insurance-claim` and `DELETE /api/bookings/{id}/insurance-claim`
      (`jobcards.manage`|`invoices.manage`).
    - `GET /api/insurance-claims?status=` (`invoices.view`).
    - `POST /api/insurance-claims/{id}/payments {amount, reference?, requestId?}` (`invoices.manage`).
    - `POST /api/insurance-claims/{id}/close-short {action, reason}` (`credit.approve`).
  - The invoice payload gets `insurerShare` (column) and `insuranceClaim` (claim serialized; for customers without
    `notes`).
  - The tracking and booking payloads add `insuranceClaim`.
  - The driver task adds `insurerShare`. `amountDue` stays the customer balance.
  - The claim serialization includes `receivable` and `customerRefundDue`.

- [ ] **Step 1: Write failing tests:**
  - `test_cashless_split_customer_pays_share_only`:
    - A cashless claim is approved for 6,000 on a 10,000 bill. Then `remainingAmount == 4000` and
      `insurerShare == 6000`.
    - Delivering with a 4,000 payment → 200. The invoice is `paid`, and the receivables list shows 6,000.
  - `test_cashless_customer_share_only_in_dues`: the same bill delivered on credit for the customer share. Dues show
    remaining 4,000 (not 10,000), and the next booking's `customerDue == 4000`.
  - `test_reimbursement_changes_nothing`: a reimbursement claim leaves `remainingAmount == total`, and the invoice
    payload shows the insurer and claim number.
  - `test_insurer_payment_settles_receivable`:
    - Paying 6,000 → status `settled` and receivable 0.
    - The invoice `paidAmount` is unchanged.
    - A payment row with gateway `insurer` exists.
    - Paying more than the receivable → 422.
  - `test_insurer_payment_same_request_once`.
  - `test_close_short_customer_pays_after_car_left`:
    - The insurer paid 5,000 of 6,000 and the car has left. Close short `customer_pays` → customer remaining
      +1,000.
    - The Dues list has the bill with an approval source `insurer_short`.
  - `test_close_short_waive_not_counted_as_customer_waiver`: close short `waive` → `waivedAmount` +1,000 with
    waiver source `insurer_short`. The customer's next booking has `customerWaived == 0`, and the advance reasons
    have no `waived_before`.
  - `test_share_raised_after_customer_paid_flags_refund`: the customer paid the full 10,000, then a cashless claim of
    6,000 is approved → the claim has `customerRefundDue == 6000` and an admin notification exists.
  - `test_share_lowered_after_car_left_goes_to_dues`: the approved amount is lowered by 2,000 after delivery → Dues
    show +2,000.
  - `test_claim_permissions`: front desk (`invoices.view` only) → PUT 403, list 200. Manager → close-short 403.
  - `test_cashless_quote_advance_uses_customer_share`: quote 40,000 with a cashless claim approved for 36,000 → the
    advance requirement has `base == 4000`, so it is below the threshold and there is no rule-1 advance. A claim
    without an amount → no rule-1 advance.
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement.**
  - A claim created before the invoice exists is applied by `create_from_*`.
  - Every claim change calls `apply_to_invoice` when the invoice exists.
  - Insurer payment idempotency: the payment row's `transaction_id` is the `requestId` (else the reference, else
    generated). A request whose `requestId` already exists on that invoice returns the existing row.
  - Auto credit when the car has left: reuse the pattern of `dues.undo_waiver` (approved `DueApproval`, source
    `insurer_short`, promise `ist_today()+7`, notify `credit.approve`).
- [ ] **Step 4: Run** the full suite. Expected: PASS.
- [ ] **Step 5: Checkpoint.**

### Task 4: Advance rules (frontend)

**Files:**
- Create:
  - `frontend/src/services/advanceService.ts`: `rules()`, `saveRules(r)`, `override(bookingId, reason)`.
  - `frontend/src/components/admin/AdminAdvanceRules.tsx`: card in the Pricing tab.
  - `frontend/src/components/tracker/TrackerAdvanceModal.tsx` and `useAdvanceGate.tsx`.
- Modify:
  - `frontend/src/types.ts`: `AdvanceRequirement`, `AdvanceRules`, `Booking.advanceRequirement?`,
    `Booking.advanceMissing?`.
  - `frontend/src/services/apiClient.ts`: `ApiError.requirement?` when code is `ADVANCE_NEEDED`.
  - `frontend/src/components/tracker/useServiceTracker.tsx`: an `ADVANCE_NEEDED` 409 opens the modal.
  - `frontend/src/components/tracker/TrackerHeader.tsx`: customer banner.
  - `frontend/src/components/admin/AdminPricingTab.tsx`.
  - `frontend/src/components/admin/AdminBookingsTab.tsx`: amber `Advance ₹X needed` badge.

- [ ] **Step 1: Implement.**
  - The modal shows: required, paid, missing; the old bills with an "Open Dues" hint; "Record advance" (reuses
    `AdminAdvanceModal`); for the owner, "Start without advance" with a reason field.
  - After recording or overriding, retry the stage move.
  - Customer banner: "₹X advance needed to start work (₹Y paid). Please pay at the workshop or to our driver."
- [ ] **Step 2: Run** `npx tsc --noEmit`. Expected: no errors.
- [ ] **Step 3: Checkpoint.**

### Task 5: Insurance (frontend)

**Files:**
- Create:
  - `frontend/src/services/insuranceService.ts`.
  - `frontend/src/components/tracker/TrackerInsuranceCard.tsx` (staff edit form).
  - `frontend/src/components/admin/AdminInsuranceReceivables.tsx` (in the Dues tab), with "Record insurer payment"
    (request id per dialog) and, for the owner, "Close short".
- Modify:
  - `frontend/src/types.ts`: `InsuranceClaim`, `Invoice.insurerShare?`, `Invoice.insuranceClaim?`,
    `DriverTask.insurerShare`.
  - Invoice views: `TrackerInvoiceTab.tsx`, `PayInvoicePanel.tsx`, `CustomerInvoicesTab.tsx`,
    `AdminInvoicesTab.tsx`. They show the insurer line, and for cashless `Insurer pays ₹X · Your share ₹Y`.
  - `TrackerHandoverModal.tsx` and `DriverCollectPayment.tsx`: a line "Insurer pays ₹X" when > 0.
  - `AdminDuesTab.tsx`: renders the receivables.

- [ ] **Step 1: Implement.**
- [ ] **Step 2: Run** `npx tsc --noEmit`. Expected: no errors.
- [ ] **Step 3: Checkpoint.**

### Task 6: Docs and end-to-end check

**Files:**
- Modify: `CLAUDE.md` (Where things live: advance rules and insurance rows), `backend/README.md` (endpoints +
  behaviour), `ARCHITECTURE.md` (tables `insurance_claims`; new columns), `DEPLOYMENT.md` (nothing new to set; note
  the advance rules default)

- [ ] **Step 1: Docs.**
- [ ] **Step 2: Verify.** Full pytest → all pass. `cd frontend && npm run lint && npm run build` → no errors.
- [ ] **Step 3: Browser run** on the isolated stack (SQLite in the scratchpad, API :8010, web :3010; never the
  owner's MySQL).
  - A big quote blocks "Next stage" with the advance dialog. Record the advance, and work starts.
  - Owner override works.
  - A cashless claim splits the bill; the handover takes the customer share only; the receivable shows in Dues; the
    insurer payment settles it.
  - No page errors.
- [ ] **Step 4: Checkpoint** (ask before committing).
