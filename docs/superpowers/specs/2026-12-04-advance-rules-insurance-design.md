# Dues parts 3 and 4: advance rules and insurance split

Date: 2026-12-04 · Parts 3 and 4 of 4. Earlier parts:

- `2026-12-04-udhaar-core-design.md`: credit approval, advances, Dues list.
- `2026-12-04-dues-reminders-design.md`: reminders, waivers, old dues at handover.

## Intent

**Part 3.** Some jobs are risky to start on trust: big repairs where parts are ordered, and customers who already
owe money. The owner wants an advance in hand **before work starts** in those cases, so the garage isn't carrying the
cost of parts and labour for someone who may not pay.

**Part 4.** Many cars are insurance jobs, of two kinds:

- **Cashless:** the insurer's surveyor approves an amount and the insurer pays the garage directly, often weeks
  later. The customer pays only their own share.
- **Reimbursement:** the customer pays the whole bill and claims it from the insurer themselves.

Today the system has no idea about either. A cashless car looks like a customer who owes the whole bill, so it
appears in Dues and gets reminders, and the money the insurer will pay is tracked nowhere.

## What the owner decided

**Part 3, as proposed and approved:**

1. A quotation of **₹10,000 or more** needs **50% of the quotation** as an advance before work starts.
2. A customer with **old dues** (money owed on earlier bills whose car has left), or who had money **waived**
   before, must clear the old dues and pay **50%** before work starts.
3. The rule applies on every path into "Work in progress": quotation approval, job card status, and booking
   status. It works like the handover gate.
4. The **owner can start work without the advance**, with a reason.
5. The customer sees "₹X advance needed to start work" on the tracker.
6. The owner can change ₹10,000 and 50% (and switch the rule off) in the Pricing tab.

**Part 4: the garage has both kinds.** Approach A (below) was chosen: one bill carries the insurer's share.

## Goals

- Work cannot start on a covered job until the required advance is in, unless the owner overrides.
- Cashless jobs:
  - The bill is split into **insurer's share** and **customer's share**.
  - The customer pays only their share to take the car.
  - The insurer's share is tracked as an **insurance receivable** until the insurer pays.
- Reimbursement jobs: the bill shows the insurer, policy number and claim number. Nothing else changes.
- Short settlement: when the insurer pays less, the owner decides whether the shortfall becomes the customer's or
  is waived.

## Non-goals

- Per-line-item insurance splits (covered or not covered per line). The insurer's share is one approved amount.
- Talking to insurers' systems, uploading documents, or surveyor workflows.
- Automatic reminders to insurers.
- Advances paid online (online payment stays off by default; advances are taken at the counter or by the driver,
  as today).

## Anti-goals

- **Insurer money counted as the customer's debt** anywhere: in Dues, reminders, old dues, the booking badges, or
  the handover gate.
- **A second "owed" formula.** The customer's balance stays the one `invoices._remaining` number, extended.
- **Blocking work that already started.** The advance gate applies only to the **first** start of work, never to
  QC rework or resuming after additional work (`respond_additional_work`, QC fail).
- **Hinglish in the product** (CLAUDE.md).

## Approaches considered (Part 4)

- **A, chosen: one bill with an insurer's share.**
  - The invoice gets `insurer_share`, and a separate `insurance_claims` table holds the claim details.
  - The customer's balance is `total − insurer_share − paid − waived`.
  - The gate, Dues, reminders and old dues are correct automatically.
- **B, rejected: two bills (one to the insurer, one to the customer).** Everything (handover, driver, Dues) assumes
  one bill per booking. It would touch every flow and risk breaking them.

Part 3 needs no approach choice. The rule is one function, called from the same place every "start work" path
already goes through.

## Design: Part 3 (advance rules)

**Settings:**

- A `settings` row `advance_rules`, default `{"enabled": true, "quoteThreshold": 10000, "percent": 50}`.
- It is edited in the Pricing tab with `pricing.manage`.
- It is **not** in the public settings list.

**Base amount:**

- The base is the approved quotation's `total` if one exists, else the booking estimate (`priceBreakdown.grandTotal`).
- For a booking with a **cashless** claim that has an approved amount, the base is the base minus that amount (the
  customer's expected share).
- For a cashless claim **without** an approved amount yet, rule 1 is skipped. The insurer pays most of a large
  repair, so 50% of the full quote would be wrong. Rule 2 still applies, but only as "old dues must be 0"; there is
  no percentage until the insurer's amount is known. *(Claude's call.)*

**What is needed (`advances.requirement(db, booking) -> {required, paid, missing, oldDues, reasons}`):**

- **Rule 1:** if base ≥ `quoteThreshold`, the required advance is `ceil(base × percent / 100)`.
- **Rule 2:**
  - Triggered when the customer (by `customer_key`) has old dues on bills whose car has left, or any active
    **owner** waiver. Waivers from an insurer's short settlement don't count: that was the insurer's money.
  - The required advance is the same `percent` of the base, at any amount.
  - In addition, the old dues must be **0** (paid on those old bills).
- When both rules apply, the advance is the larger figure, never the sum.
- **paid:** the booking's pre-bill payments that are `success`, or `pending` with gateway `driver` (money in a
  driver's hand counts, as at handover).
- **missing:** `max(0, required − paid)`. The gate passes when `missing == 0` and `oldDues == 0`, or an override
  exists.

**Advance cap:** `invoices.record_prebill` today refuses an advance above the booking estimate. It becomes
"at most max(booking estimate, approved quotation total)", so staff can record the advance a large quotation needs.

**First start of work:** new column `bookings.work_started_at`, set the first time the booking enters
WORK_IN_PROGRESS by any path. The gate runs only while it is empty.

- The resume path after additional work (APPROVAL_PENDING → WORK_IN_PROGRESS) is never gated, because
  `work_started_at` is already set.
- Migration 0008 sets `work_started_at` (to the migration time) for every existing booking whose status is not one
  of BOOKING_CONFIRMED, CHECKED_IN, INSPECTION, DIAGNOSIS, QUOTE_PENDING or CANCELLED. Jobs already in progress at
  deploy time are never blocked.

**Gate (`advances.assert_can_start(db, booking)`):**

- Raises 409 with `code: "ADVANCE_NEEDED"` and the requirement fields.
- Called on every **first** move into WORK_IN_PROGRESS (`work_started_at` empty). That is a move from BOOKING_CONFIRMED, CHECKED_IN,
  INSPECTION, DIAGNOSIS, QUOTE_PENDING, APPROVAL_PENDING or PARTS_RESERVED. The paths are:
  - `jobcards.update_status`;
  - the booking status change without a job card;
  - quotation approval.
- It is **not** called for moves out of QUALITY_CHECK, or from `respond_additional_work`.

**Quotation approval when an advance is needed:**

- The quotation is marked `approved` and the booking stays where it is (not WIP).
- The customer is notified: "Your quotation is approved. Please pay ₹X advance so we can start work."
- Staff with `bookings.manage` are notified too.
- The approve call returns 200 with `advanceNeeded`.
- When the advance comes in, staff press "Next stage" as usual. Work does not start automatically.

**Owner override:**

- `POST /api/bookings/{id}/advance-override {reason}`, `credit.approve` only.
- It is stored on the booking: new columns `advance_override_reason`, `advance_override_by`, `advance_override_at`.
- It writes an audit log entry.

**Read:**

- `GET /api/bookings/{id}` adds `advanceRequirement`. The tracking endpoint adds it for staff.
- For the customer it adds `{required, paid, missing}`, but not the reasons or the old-dues detail of other bills.
  It does add `oldDuesTotal`.

**Frontend:**

- **Tracker, staff:** when moving to Work in progress gets `ADVANCE_NEEDED`, a dialog shows the requirement with:
  - "Record advance" (the existing `AdminAdvanceModal`);
  - "Collect old dues" (the existing record-payment flow per old bill);
  - for the owner, "Start without advance" with a reason.
- **Tracker, customer:** a banner "₹X advance needed to start work (₹Y paid)".
- **Bookings tab:** an amber `Advance ₹X needed` badge while missing > 0 and work hasn't started.
- **Pricing tab:** an "Advance rules" card (on/off, threshold, percent).

## Design: Part 4 (insurance split)

**Data (migration `0008`):**

- **`insurance_claims` table:**
  - `id`, `booking_id` (unique, one claim per booking), `invoice_id` (nullable, linked when the invoice exists).
  - `mode` (`cashless`|`reimbursement`), `insurer_name`, `policy_number`, `claim_number`, `surveyor_name`
    (optional).
  - `approved_amount` (int, nullable; cashless only), `insurer_paid` (int, default 0).
  - `status` (`open`|`approved`|`settled`|`closed_short`), `notes`, `created_by_name`, `created_at`, `updated_at`.
- **`invoices.insurer_share`** (int, default 0).
- **`invoice_waivers.source`** (`owner`|`insurer_short`, default `owner`). Insurer-short waivers are left out of:
  - Part 3 Rule 2;
  - `waived_by_customer` (the booking badge);
  - the customer's "₹X was waived" notice.
- **Booking columns for the Part 3 override** are in the same migration.

**Balance:**

- `_remaining(invoice) = max(0, total − insurer_share − paid_amount − waived_amount)` is the customer's balance.
  `refresh_status` keeps using it.
- `insurer_share` is set from the claim's `approved_amount` on a cashless claim, capped at the invoice total.
- It is applied when the invoice is created (`create_from_booking`/`create_from_job_card` look for the claim), and
  whenever the claim's approved amount changes later.
- A reimbursement claim leaves `insurer_share` at 0.
- **Raised after the customer paid** (or a cashless claim added late), so the customer has paid more than their new
  share:
  - The share is still set in full, because the garage will collect it from the insurer.
  - The extra is shown on the claim as `customerRefundDue`, and admins are notified "Refund ₹X to the customer".
  - The balance never goes negative. *(Claude's call.)*
- **Lowered, or the claim deleted, after the car left:** the customer's balance grows. An approved credit entry is
  created automatically (source `insurer_short`, promise IST today + 7, `credit.approve` holders notified), exactly
  as with close-short `customer_pays`, so the money shows in Dues and gets reminders.

**Insurer receivable:**

- The receivable is `insurer_share − insurer_paid`.
- `POST /api/insurance-claims/{id}/payments {amount, reference}` (`invoices.manage`) records money from the insurer.
  It adds a `payments` row with gateway `insurer` and status `success`.
  - It **does not** touch `paid_amount` (customer money).
  - It increases `claim.insurer_paid`.
  - Up to the receivable, else 422.
  - When the receivable reaches 0, the status becomes `settled`.
- Cash and payment reports list insurer payments as their own gateway.

**Short settlement (owner, `credit.approve`):** `POST /api/insurance-claims/{id}/close-short {action, reason}` when
the insurer has paid less than the share and won't pay more. The shortfall is `insurer_share − insurer_paid`.

- **`customer_pays`:**
  - `invoice.insurer_share` is reduced by the shortfall, so the customer's balance grows by it.
  - If the car already left, an approved credit entry is created automatically (source `insurer_short`, promise IST
    today + 7), as with an undone waiver, so it shows in Dues and gets reminders.
- **`waive`:**
  - `insurer_share` is reduced by the shortfall, and a waiver of the same amount is recorded with source
    `insurer_short` (reason given).
  - The customer's balance is unchanged.
- In both cases the claim status becomes `closed_short`.

**Claim API:**

- `PUT /api/bookings/{id}/insurance-claim` creates or updates the claim (`jobcards.manage` or `invoices.manage`).
  It refuses to lower `approved_amount` below `insurer_paid`.
- `GET /api/insurance-claims?status=` gives the receivables list (`invoices.view`). Each row has the customer,
  vehicle, insurer, claim number, share, paid, receivable and days since approval.
- `DELETE` is allowed only while `insurer_paid == 0`, and resets `insurer_share`.

**Everything else follows from the balance formula.** The handover gate, Dues, reminders, old dues, the booking
badges and the waive cap use the customer's balance only. Check every place that reads `total` directly as "what the
customer owes", for example the driver's `amountDue` and the tracker invoice tab, and make it use `_remaining`.

**Frontend:**

- **Job card / tracker (staff):** an "Insurance claim" card. It has the mode, insurer, policy number, claim number,
  surveyor, approved amount (cashless) and notes.
- **Invoice views** (tracker, customer dashboard, admin invoices, print): when a claim exists, show
  `Insurer: <name> · Policy <no> · Claim <no>`. For cashless also show `Insurer pays ₹X · Your share ₹Y`.
- **Dues tab:** a new "Insurance receivables" section with "Record insurer payment" and, for the owner, "Close
  short".
- **Handover dialog and driver card:** show the customer's share only, with a line "Insurer pays ₹X".

## Permissions

| Action | Permission |
|---|---|
| Edit advance rules | `pricing.manage` |
| Start work without the advance | `credit.approve` |
| Create or edit an insurance claim | `jobcards.manage` or `invoices.manage` |
| Record an insurer payment | `invoices.manage` |
| Close a claim short | `credit.approve` |
| Insurance receivables list | `invoices.view` |

Every new endpoint needs a guard (`test_staff_without_permissions_is_denied_everywhere`).

## Constraints

- English only in the product, as in Parts 1 and 2: autoflush off, so flush; IST dates; stub the mailer in tests;
  schema changes only via Alembic `0008`; no commits without the owner's OK.
- Money retries: an insurer payment may carry a `requestId`; the same id is recorded once.

## Left to the builder

- Component split for the advance dialog, the claim card and the receivables list.
- Exact notification wording within the rules above.
- How the claim card looks on the printed invoice.
