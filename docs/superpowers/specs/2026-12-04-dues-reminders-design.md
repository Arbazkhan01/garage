# Dues part 2: reminders, settlement waivers, past dues at handover

Date: 2026-12-04 · Part 2 of 4 (part 1: `2026-12-04-udhaar-core-design.md`; next: advance rules, insurance split)

## Intent

Part 1 made unpaid money visible: a car leaves with money owed only on the owner's approval, and the Dues list
shows who owes what. Part 2 is about **getting that money back**. The owner's position is firm: a customer who owes
money must pay it. Nothing is ever written off as lost. The system should keep reminding the customer, make paying
easy, and stop the customer from quietly running up more debt on the next visit.

Customers in this garage answer on **WhatsApp**, not email.

## What the owner decided

- **Reminders:** a daily "Remind today" list in the Dues tab. Each row opens WhatsApp with the message already
  written; staff press send and tick "Sent". Also, **automatic emails** go out in the background to customers who
  gave an email.
- **No bad-debt write-off.** Money stays owed until it is paid. Reminders continue until then.
- **Settlement waivers stay, owner only.** Example: ₹1,803 due, the customer pays ₹1,500, and the owner waives
  ₹303. Only `credit.approve` (the owner) can waive.
- **A returning customer who owes money:** staff see a warning, and the **booking is not blocked**.
- **Past dues at handover:** the next car is handed over only when old dues are paid too, or the owner approves
  credit again for the total. This is Claude's proposal, accepted in the conversation.
- **Waiver storage: approach 1A** (below). **Email schedule: approach 2A** (below).
- **English everywhere in the product.** Hinglish is only for chat (now a rule in `CLAUDE.md`). Part 1 shipped
  Hinglish UI text and identifiers, and this part renames them.

## Goals

1. Staff can clear each day's reminders in about two minutes, one WhatsApp message per customer, from one list.
2. Reminders get firmer over time and include a one-tap UPI payment link for the exact amount.
3. The owner can waive part or all of a bill's balance with a reason, and undo it. Cash figures stay true.
4. A customer with old dues cannot take another car without paying them or getting fresh owner approval.
5. Staff see a warning on bookings from customers who owe money or had money waived before.
6. No Hinglish left in code, UI, API messages, notifications or docs.

## Non-goals

- Sending WhatsApp automatically (needs the paid WhatsApp Business API). SMS.
- Late fees or interest. Legal notices.
- Blocking bookings.
- Writing debt off as lost. There is no "bad debt" state.
- Hindi or Marathi message text (English only, per the owner's rule; revisit if customers don't respond).

## Anti-goals

- **A second "amount owed" number.** The invoice's remaining balance stays the only one; a waiver lowers it through
  the same formula, it is not a separate ledger.
- **Reminding someone who has paid, or reminding twice in a day.** Duplicate emails when the server restarts or two
  server processes run.
- **Waivers counted as money received.** Cash and payment totals must show only real money.
- **A second handover gate.** Past dues go into the existing `dues.assert_covered`, so counter, driver and staff
  handovers all get the rule at once.

## Approaches considered

**1. Where a waiver is stored**

- **1A, chosen: a `waived_amount` column on the invoice plus an `invoice_waivers` history table.** Remaining becomes
  `total - paid - waived`. Bills show `Paid ₹1,500 · Waived ₹303 · Due ₹0`. Paid amounts and cash stay true. Each
  waiver has who, when, how much and why, and can be undone. Cost: the remaining-balance formula changes in one place
  in the backend and one in the frontend, plus a migration.
- **1B, rejected: a fake payment with method "Waiver".** Less code, but "Paid" would say ₹1,803 when ₹1,500 came in.
  Every cash figure and report would have to filter it out. The owner cares about correct cash.

**2. How daily reminder emails run**

- **2A, chosen: a daily job inside the backend process at 10:00 IST**, guarded by a "last run date" row in the
  database. Even with restarts or several workers, only one run happens per day. Nothing to set up on hosting.
- **2B, deferred: an external cron** calling an API endpoint once a day. More robust, but hosting isn't chosen yet.

**3. Past dues at handover:** one way only. Extend `dues.assert_covered`, which every handover path already calls.
A separate check would leave a path out.

## Design

### A. English rename (Part 1 cleanup, done first)

- **UI text:**
  - "Baaki khata" → "Dues".
  - "₹X baaki" → "₹X due".
  - "Udhaar" → "credit": "Ask owner for credit", "Waiting for the owner's approval…", "Owner approved credit".
  - "Udhaar waiting for you" → "Credit requests".
  - Permission label "Udhaar approval" → "Credit approval".
- **Notifications, emails and API error texts:** same wording.
- **Identifiers:**
  - `DriverUdhaarRequest` → `DriverCreditRequest`, `requestUdhaar` → `requestCredit`.
  - `test_udhaar.py` → `test_dues.py`.
  - Comments and docstrings too.
- **Kept as they are:**
  - The API paths (`/due-approval`, `/dues`) and the `credit.approve` key, already English.
  - The Alembic revision id `0006_udhaar` (it may already be applied). The migration file name may stay.
- **Check:** a grep for `udhaar|baaki|khata|namaste|chhod` over `frontend/src` and `backend/app` must return nothing,
  apart from that revision id.

### B. Settlement waivers (owner only)

**Data:**
- `invoices.waived_amount` (int, default 0).
- New table `invoice_waivers`: id, invoice_id, booking_id, amount, reason, created_by_id, created_by_name,
  created_at, undone_at, undone_by_name.
- Migration `0007`.

**Balance:**
- `invoices._remaining` is `max(0, total - paid_amount - waived_amount)`, and `remaining_amount` is stored the same
  way.
- The frontend `balanceDue` follows.

**Status:**
- A bill whose remaining reaches 0 with `waived_amount > 0` gets `payment_status = "settled"`.
- Everywhere that treats `"paid"` as closed must treat `"settled"` the same. The builder lists those places by grep.

**API:**
- `POST /api/invoices/{id}/waive {amount, reason}`, guarded by `credit.approve`.
  - `amount` is at least 1 and at most the remaining balance minus **all** pending money: driver collections,
    customer UPI claims and Razorpay payments in progress. Money already on its way is never waived, so verifying
    it later can't fail.
  - `reason` is required, 300 characters at most.
- `POST /api/invoices/{id}/waivers/{waiverId}/undo`, guarded by `credit.approve`.
  - Undo adds the amount back to the balance.
  - **If the car has already left** (booking COMPLETED or pickup DELIVERED) and the bill has no approved credit
    covering the new balance, undo creates an approved credit automatically: source `waiver_undone`, promise date
    IST today + 7 days, and a notification to `credit.approve` holders. This mirrors Part 1's
    `after_driver_money_rejected`, so the money shows in Dues and gets reminders.
- Both write an audit log entry.

**Effects:**
- Same hook as a payment: if nothing is uncovered any more, pending credit requests are cancelled.
- The customer gets one message (in-app if they have an account, plus email if present):
  - Bill closed: "Your bill INV-… is settled."
  - Otherwise: "₹X was waived on INV-…; ₹Y is still due by DATE."

**Cash:**
- Waived amounts are never in `paid_amount`, payment rows or the payment queue.
- The Dues summary strip and the invoice view show "Waived" separately.

**When a waiver can be given:** any time, including at the counter during handover. The owner's own example (the
customer pays ₹1,500, the owner waives ₹303) happens at handover. A waiver that brings the bill to 0 lets the car go
without a credit approval.

**UI:**
- An owner-only "Waive" action on each bill in Dues and on the invoice. A dialog shows the amount (default empty),
  the reason, and a preview of the new due. Waivers appear in the bill's history with an Undo button.

### C. Past dues at handover

**Old dues:**
- Old dues for a bill are the uncovered balances of the **same customer's other bills whose car has already left**:
  the booking is COMPLETED or its pickup is DELIVERED. Whether the bill has a credit approval doesn't matter. A bill
  whose car is still in the garage is never old dues, even with an approval, so two cars in at the same time don't
  block each other, and Part 1 approvals for cars not yet handed over keep working. The customer is matched by `customer_key`: last 10
  phone digits, else the lower-cased email.
- The gate's total owed is this bill's uncovered balance plus the old dues.

**Gate:**
- `assert_covered` passes when that total is 0, or when the approved credit on **this** bill covers the total.
- When the owner approves credit on a bill while old dues exist, the approval amount is the total, so the new
  approval also covers the old dues at this handover.
- The old bills keep their own credit and promise dates. Nothing about them changes.

**Refusal:**
- `DueNotCovered` keeps code `DUE_NEEDS_APPROVAL` and gains `pastDues: [{invoiceId, invoiceNumber, remaining,
  promiseDate, daysLate}]`.
- `uncovered` stays this bill's amount, plus a new `totalOwed`.

**Paying old dues at handover:**
- One amount is applied **oldest bill first**, then this bill. Counter money settles each bill, and driver money
  becomes one pending driver row per bill. This allocation lives in one backend helper used by both paths.
- The counter dialog and the driver card list the old bills above this bill's total.

**Owner's approval screen:**
- Each request shows the customer's existing dues in red: "Already owes ₹1,803 on INV-…, 12 days late".

### D. Warnings on bookings (not blocking)

- **Booking list badges:**
  - Red `₹X due` (already exists as `customerDue`, now with English text).
  - New amber `₹X waived before` badge when the customer has any active waiver: `customerWaived`, the total of
    waivers not undone. Staff roles only, like `customerDue`.
- **New booking notification:** today it fires only for overdue customers. It now fires for any open dues: "Booking
  from a customer who owes ₹X (oldest promise DATE)". It goes to `bookings.manage`.

### E. Reminders

**Stages, per customer** (stored in `due_reminders.stage`):
- `due_tomorrow`: the promise date is tomorrow. "Reminder: ₹X is due tomorrow".
- `due_today`: the promise date is today. "₹X is due today".
- `overdue`: 1 to 14 days past the promise date.
- `final`: 15 or more days late.

**"Remind today" list** (`GET /api/dues/reminders/today`, `invoices.manage`):
- **One row per customer**, with all their open bills summed.
- A customer is on the list when:
  - their earliest promise date is tomorrow (or today) and no WhatsApp reminder of stage `due_tomorrow` (or
    `due_today`) was sent for those bills. So a customer can get both, one each day, or
  - they are late and the last WhatsApp reminder was 3 or more days ago (or none was sent).
- Each row carries the stage, total, bills, days late, phone, and the ready message text.

**Mark sent:**
- `POST /api/dues/reminders {customerKey, stage}` (`invoices.manage`) logs one `due_reminders` row per open bill of
  that customer, channel `whatsapp`, with the staff name.
- The row leaves today's list. The bill shows "Last reminded 3 Dec by Priya (WhatsApp)".

**Message text** (English, from `brand_info`: garage name, phone, UPI ID):
- Customer name, total due, each bill number and amount, promise date or days late, a UPI link
  (`upi://pay?pa=…&am=<total>&tn=Dues <customer>`), and the garage phone.
- `final` adds: "This is a final reminder. Please pay or call us to arrange payment."
- The frontend opens `https://wa.me/91<digits>?text=<encoded>`.

**Call personally:**
- Customers in the `final` stage who got 2 or more `final` reminders on any channel (WhatsApp or email) appear in a
  separate "Call personally" list. Counting emails means a customer gets there even if staff fall behind on the
  WhatsApp list. The list shows
  the phone and a Call button.
- It is visible to `invoices.manage`, and the owner gets a daily in-app notification when it is not empty.

**Emails (approach 2A):**
- A loop started in the FastAPI `lifespan` wakes every 15 minutes.
- At or after 10:00 IST, it claims the day by a conditional update of a `settings` row
  `due_reminders_last_run`. The update succeeds only if the stored date is not today, so exactly one process wins.
- The winner sends emails by the same stage rules:
  - the day before the promise, on the promise day, then every 7 days while late.
  - only to customers with a real email address.
  - only when SMTP is configured.
- Each email is logged as a `due_reminders` row, channel `email`.
- Customers with an account also get an in-app notification.
- **One daily job, three steps.** In-app customer reminders and the owner's "Call personally" notification
  **always** run. The email step runs only when `DUE_REMINDER_EMAILS` is true (default) **and** SMTP is configured.
  Tests set the flag off and call the job function directly.
- `due_reminders` rows are written for WhatsApp (marked by staff) and email (sent by the job). In-app reminders are
  not logged; they follow the email schedule.

**Data:** new table `due_reminders`: id, invoice_id, customer_key, channel (`whatsapp|email`), stage,
sent_by_name (or `system`), created_at. It is in migration `0007` with the waiver changes.

**Dates:** reminder and overdue calculations use **IST dates** (`Asia/Kolkata`), not the server's date. This also
fixes Part 1's deferred minor for promise validation and the overdue flag.

### Permissions

| Action | Permission |
|---|---|
| Waive, undo waiver | `credit.approve` (owner) |
| Remind today list, mark sent, Call personally list | `invoices.manage` |
| Dues list (read) | `invoices.view` (unchanged) |

Every new endpoint needs a guard so `test_staff_without_permissions_is_denied_everywhere` keeps passing.

## Constraints

- Money integrity: retries must not double-log reminders for the same customer, stage and day, or double-waive
  (a waive request may carry a `requestId`; the same id is recorded once).
- `SessionLocal` has autoflush off: flush before same-request queries.
- Tests never send real email: stub the mailer, as in Part 1.
- Schema changes only through Alembic (`0007`).
- UI files stay under about 200 lines, follow the `useXxx` + `{ m }` pattern, and use `useDialogA11y` and
  `htmlFor` labels.

## Left to the builder

- Exact component split for the Remind today list, Call personally list and Waive dialog.
- Exact email wording within the stage rules above.
- How `"settled"` shows in each existing invoice view (a label and colour like "paid").
- Index choices for the new tables.
