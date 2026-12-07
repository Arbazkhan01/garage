# Bill PDF, download and share: design

Date: 2026-12-07. Status: approved by the owner (with the letterhead, footer and GSTIN editor added).

## Why

The owner wants to hand the customer a proper bill and send it on WhatsApp. Today the bill page's
**Print** and **Save PDF Receipt** buttons only call `window.print()`, so the "PDF" is a copy of the
website page (dark background, menus, buttons). Admin has no way to get a bill as a file at all.

The owner wants both ways of sharing: the PDF file itself, and a link they can give the customer.

## Goals

- A clean A4 bill PDF made by the backend, the same everywhere it is downloaded.
- **Download PDF** for staff (Invoices tab) and for the customer (their bill page and Invoices list).
- **Share**: on a phone, the share sheet with the PDF file attached (so it can go straight into
  WhatsApp or anywhere else) plus the link; on a computer, copy the link.
- **Send on WhatsApp** (staff): opens WhatsApp to the customer's number with a ready message:
  bill number, amount, what is still due, and the link.
- The link opens the PDF without logging in, and nobody can guess another customer's link.
- The owner sets the bill's **letterhead** (top), **footer** (bottom) and the **GSTIN** in the admin
  panel and can change them any time.

## Non-goals

- Sending files automatically through the WhatsApp Business API (paid, needs Meta approval). Staff tap
  "Send" in WhatsApp themselves, as they already do for due reminders.
- PDFs of job cards, estimates or reports (can follow later on the same base).
- Emailing the PDF.
- Changing how GST is calculated.

## Anti-goals (a failure even if it works)

- A bill that shows a wrong or made-up GSTIN.
- A link that lets someone open other customers' bills by changing a number.
- A voided bill that can be passed off as valid.

## Approaches considered

- **A. Backend makes the PDF (picked).** One template, the same file for staff, customer and link;
  a public link is possible. Cost: one Python library (`fpdf2`) and a bundled font.
- B. Browser makes the PDF. No backend change, but there is no link to share and the website grows.
- C. Print-only styling. Cheapest, but not a real file and no help with WhatsApp.

The owner picked A, and asked for both the file and the link.

## Design

### The PDF (backend `services/bill_pdf.py`, library `fpdf2`)

A4, white, black text, the accent colour only for the header line. Top to bottom:

1. The owner's letterhead (see below): business name, tagline, address, phone, email, website, and
   the bill's GSTIN when it has one.
2. Title: "Tax Invoice" when a GSTIN is set, otherwise "Bill". Bill number, date, booking ID.
3. Customer name, phone; car (`vehicle_details`, registration number).
4. Items table: description, qty, rate, amount (from `invoice.items`).
5. Totals: subtotal, coupon/counter discount (with reason), CGST, SGST, total; insurer's share when
   there is one; amount paid, waived, **balance due**.
6. Payments received (date, method, amount) and refunds, when any.
7. Status stamp: PAID, PAYMENT DUE, or **VOID** (with "replaced by <bill no>" and the reason date).
8. When money is due: the UPI ID for payment. Then the owner's footer lines and signature text, the
   warranty text, and "This is a computer-generated bill."

The ₹ sign needs a real font: bundle Noto Sans (regular + bold, SIL Open Font License) in
`backend/app/assets/fonts/` with its licence file.

### Letterhead, footer and GSTIN (owner edits them)

Asked by the owner: the GSTIN, the bill's letterhead and footer are set in the admin panel, not in code.

- Saved in the settings table as `bill_settings` (like `discount_rules`), edited with a new permission
  key `bills.setup` ("Bill letterhead & GSTIN", owner-only by default, in no preset). Mirrored in
  `frontend/src/types.ts` and `services/permissions.ts`; the permission count test goes to 21.
- Fields:
  - Letterhead: business name (default: the garage name), one tagline line, address (multi-line),
    phone, email, website. Defaults come from `brand_info`, so an empty form still gives a good bill.
  - GSTIN (checked: 15 characters, the standard GSTIN pattern; empty = none). SAC code stays 998714.
  - Footer: free text, up to 6 lines (terms, bank details, thank-you note), plus an optional
    signature line text (e.g. "For Car On Mechanic, Authorised signatory").
- Editor: a "Bill letterhead" card in the admin **Invoices** tab (shown with `bills.setup`), with a
  small text preview of the top and bottom of the bill.
- Every bill PDF reads these settings when it is made, so a change shows on all bills, old ones too,
  except the GSTIN: each bill keeps the GSTIN it was made with (it is a tax record). New bills store
  the GSTIN from the settings. Bills that stored the made-up `27AAACT2026Q1Z5` show none.
- `config.py`'s `GSTIN` constant is removed. The website bill page (`TrackerInvoiceTab`) stops
  falling back to the made-up number too.
- No logo image for now (there is no image upload yet); the business name is the logo text.
- Title: "Tax Invoice" when the bill has a GSTIN, otherwise "Bill".

### Links

- New invoice column `share_token` (migration 0012, unique, empty until first shared). The token is
  `secrets.token_urlsafe(24)`: random, about 32 characters, not guessable.
- The link is `<API URL>/api/bills/<token>`: opens the PDF in the phone's browser, no login. No
  expiry (customers need the bill later for warranty).
- A voided bill's link still opens, showing the VOID stamp.
- **New link** (staff with `invoices.manage`): makes a fresh token, so an old link stops working.

### API

| Route | Who | Does |
|---|---|---|
| `GET /api/invoices/{ref}/pdf` | same as viewing the bill (staff with invoice access, or the customer who owns it) | PDF as a download, `<bill no>.pdf` |
| `POST /api/invoices/{ref}/share-link` | same as above | returns `{url}`; makes the token the first time |
| `POST /api/invoices/{ref}/share-link/renew` | `invoices.manage` | new token, old link dead |
| `GET`/`PUT /api/bill-settings` | read: staff with invoice access; save: `bills.setup` | letterhead, footer, GSTIN |
| `GET /api/bills/{token}` | public, rate-limited | the PDF, shown in the browser; unknown token → 404 |

The public route goes in the allow-list of `tests/test_staff.py`'s "denied everywhere" test.

### Frontend

One shared component `components/payment/BillShareButtons.tsx` (`{ invoice, staff }`):

- **Download PDF**: fetches the PDF with the login token and saves it.
- **Share**: gets the link; if the phone can share files, opens the share sheet with the PDF file and
  the link; else shares the link; on a computer copies the link and shows "Link copied".
- **Send on WhatsApp** (staff only): `wa.me/<customer phone>` with the message
  "Hello <name>, your bill <no> from <garage> is ₹<total>. <Balance due ₹X. / Paid in full.> View or
  download: <link>".
- **New link** (staff with `invoices.manage`), with a confirm.

Used in: admin `AdminInvoicesTab` (each bill), the service tracker's bill tab (`TrackerInvoiceTab`,
replacing both `window.print()` buttons), and the customer's `CustomerInvoicesTab`.

### Tests

Backend: PDF opens for the owner customer and staff, refused for another customer and for staff
without invoice access; share link works without login, a renewed link kills the old one, unknown
token 404; void bill shows VOID; no GSTIN set → no GSTIN on the bill; letterhead and footer text
appear in the PDF; bill settings save needs `bills.setup` and rejects a malformed GSTIN; a new bill
stores the GSTIN from the settings. Frontend: type check and build;
a browser check of the buttons.

## Left to the builder

Exact layout spacing and font sizes; file names inside the backend; how the PDF text is checked in
tests (e.g. extract text with `fpdf2`'s own reader or check for key strings).
