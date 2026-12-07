# Bill PDF, Download and Share Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The backend makes a clean A4 bill PDF with the owner's letterhead, footer and GSTIN; staff and customers download it, share the file or a secret link, and staff send it on WhatsApp.

**Architecture:** `fpdf2` renders the PDF in `backend/app/services/bill_pdf.py` from the invoice plus the `bill_settings` setting (defaults from `brand_info`). A random `share_token` on the invoice backs a public, rate-limited `GET /api/bills/{token}`. The frontend gets one shared `BillShareButtons` component and a letterhead editor card in the Invoices tab.

**Tech Stack:** FastAPI, SQLAlchemy, Alembic, `fpdf2` (new), `pypdf` (new, tests only), Noto Sans TTF; React 19 + TypeScript.

**Spec:** `docs/superpowers/specs/2026-12-07-bill-pdf-share-design.md`

## Global Constraints

- English everywhere in the product (code, UI, PDF text, messages). No Hinglish.
- Guard routes with `require_permission(...)`, never `role == "admin"`. New key: `bills.setup` ("Bill letterhead & GSTIN"), in no preset. Total keys becomes 21 (`tests/test_staff.py` asserts it).
- Schema changes only via Alembic: `backend/alembic/versions/0012_bill_share.py` (down_revision `0011_billing_corrections`).
- Never commit, push or touch git history without the owner's explicit "yes" in the conversation (CLAUDE.md). The "Commit" steps below mean: stop and ask, stating the exact command.
- UI files under ~200 lines; every `<label>` has `htmlFor`; pop-ups use `useDialogA11y`; icons from `lucide-react`.
- Backend tests: `cd backend && .venv/Scripts/python -m pytest -q` (temporary SQLite). Frontend: `cd frontend && npm run lint && npm run build && npm run test:e2e`.
- The made-up GSTIN `27AAACT2026Q1Z5` must never appear on a bill or the bill page again.
- Share token: `secrets.token_urlsafe(24)`. Links never expire. Renew kills the old link.

## Review Focus

1. A customer opening another customer's bill PDF by changing the id in `/api/invoices/{ref}/pdf` → 403 (Task 3 test `test_pdf_refused_for_other_customer`).
2. A bill with a long item description or many items (job card with 30 parts) → text wraps, table continues on page 2 with the header repeated, totals not cut off (Task 2 test `test_long_bill_spans_pages`).
3. Hindi/odd characters in names or notes (e.g. "Ravi–Patil", "₹", emoji) → PDF still renders; unsupported glyphs are dropped, no 500 (Task 2 test `test_odd_characters_do_not_break_pdf`).
4. A void bill opened from an old WhatsApp link → shows VOID and the replacement bill number, never looks payable (Task 3 test `test_void_bill_link_shows_void`).
5. Phone without file sharing (desktop browser, older Android) → Share falls back to sharing or copying the link, never a dead button (Task 4, browser check step).

---

### Task 1: Bill settings (letterhead, footer, GSTIN) backend

**Files:**
- Modify: `backend/app/permissions.py` (add `"bills.setup": ("Bill letterhead & GSTIN", "Change the bill's letterhead, footer and GSTIN")` after `discounts.approve`)
- Modify: `backend/app/schemas.py` (add `BillSettingsIn`)
- Create: `backend/app/services/bill_settings.py`
- Create: `backend/app/routers/bills.py` (registered in `backend/app/main.py`)
- Modify: `backend/app/config.py` (delete `GSTIN`; keep `SAC_CODE`)
- Modify: `backend/app/services/invoices.py` (both places that set `gstin=GSTIN` use `bill_settings.gstin(db) or None`)
- Modify: `backend/tests/test_staff.py` (count 21; `"bills.setup" not in presets["manager"]`)
- Modify: `frontend/src/types.ts` (`Permission` gets `| 'bills.setup'`; add `BillSettings` type mirroring the API)
- Test: `backend/tests/test_bill_settings.py`

**Interfaces:**
- Produces (Python, `services/bill_settings.py`):
  - `KEY = "bill_settings"`
  - `get(db) -> dict` — camelCase dict with keys `businessName, tagline, address, phone, email, website, gstin, footerLines: list[str], signatureText`; missing values filled from `brand_info` (`name, tagline, address, phoneDisplay, email, siteUrl`), `gstin` default `""`, `footerLines` default `[]`, `signatureText` default `""`.
  - `save(db, body: BillSettingsIn, owner: User) -> dict` — stores `body.model_dump(by_alias=True)`, logs `UPDATE_BILL_SETTINGS`.
  - `gstin(db) -> str` — `get(db)["gstin"]`.
  - `FAKE_GSTIN = "27AAACT2026Q1Z5"`; `shown_gstin(inv) -> str | None` — `inv.gstin` unless empty or equal to `FAKE_GSTIN`.
- Produces (API): `GET /api/bill-settings` (`require_permission("invoices.view", "bills.setup")`), `PUT /api/bill-settings` (`require_permission("bills.setup")`), both return the `get()` dict.
- `BillSettingsIn`: `business_name` 1–120, `tagline` ≤160, `address` ≤400, `phone` ≤40, `email` ≤190, `website` ≤190, `gstin` "" or regex `^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$` (uppercase + strip before checking), `footer_lines: list[str]` max 6 items each ≤160, `signature_text` ≤120.

- [ ] **Step 1: Write the failing tests** in `test_bill_settings.py`:
  - `test_defaults_come_from_brand_info`: GET as admin → `businessName` equals the seeded `brand_info["name"]`, `gstin == ""`, `footerLines == []`.
  - `test_owner_saves_and_new_bill_stores_gstin`: PUT with `gstin: "27abcde1234f1z5"` → 200, returned `gstin == "27ABCDE1234F1Z5"`; then `make_invoice` (from `test_dues`) → invoice `gstin == "27ABCDE1234F1Z5"`.
  - `test_bad_gstin_rejected`: PUT `gstin: "12345"` → 422.
  - `test_needs_bills_setup`: staff with only `invoices.manage` (`make_staff`) → PUT 403, GET 200; staff with no permissions → GET 403.
  - `test_no_gstin_means_none_on_new_bill`: PUT `gstin: ""` → new invoice `gstin` is `None`.
- [ ] **Step 2: Run** `.venv/Scripts/python -m pytest tests/test_bill_settings.py -q` → FAIL (404 on `/api/bill-settings`).
- [ ] **Step 3: Implement** the files above. Update `test_staff.py` count and manager assertion.
- [ ] **Step 4: Run** the new file and `tests/test_staff.py` → PASS; then the full suite → all pass.
- [ ] **Step 5: Commit** (ask the owner first).

### Task 2: The PDF renderer

**Files:**
- Modify: `backend/requirements.txt` (`fpdf2>=2.8` in the main list; `pypdf>=4.0` under `# tests`)
- Create: `backend/app/assets/fonts/NotoSans-Regular.ttf`, `NotoSans-Bold.ttf`, `OFL.txt` (download from the `notofonts/latin-greek-cyrillic` GitHub release or Google Fonts; must contain the ₹ glyph U+20B9 — check with `fontTools` or by rendering)
- Create: `backend/app/services/bill_pdf.py`
- Test: `backend/tests/test_bill_pdf.py`

**Interfaces:**
- Consumes: `bill_settings.get(db)`, `bill_settings.shown_gstin(inv)`, `billing.refunds_for(db, inv)`, `brand_info` (`upiId`, `warranty`), `Payment` rows of the invoice with status success.
- Produces: `render(db: Session, inv: Invoice) -> bytes` (a complete PDF).

Layout (spec "The PDF" section, in this order): letterhead block (name bold 18pt, tagline, address, phone · email · website, "GSTIN: …" when `shown_gstin`), an accent `#ff5500` rule; title "Tax Invoice" if `shown_gstin` else "Bill"; bill no, date, booking ID; customer name, phone; car `vehicle_details` + `vehicle_reg`; items table (Description, Qty, Rate, Amount) with header repeated on a new page; totals (Subtotal, Discount with `discount_reason` when `extra_discount`, CGST, SGST, Total, Insurer pays when `insurer_share`, Paid, Waived when `waived_amount`, **Balance due**); payments and refunds lists when any; status stamp PAID / PAYMENT DUE / VOID (+ "Replaced by <invoice_number of replaced_by>"); UPI ID line when balance due > 0 and not void; footer lines, signature text, warranty, "This is a computer-generated bill." Money as `₹1,23,456` (Indian grouping; reuse `services.common.inr` if it formats that way).

- [ ] **Step 1: Write the failing tests** (extract text with `pypdf.PdfReader(io.BytesIO(data))`):
  - `test_pdf_has_letterhead_items_and_totals`: save settings with `footerLines: ["Bank: HDFC 1234"]`, make an invoice, `render` → text contains business name, invoice number, first item description, "Balance due", "Bank: HDFC 1234", "PAYMENT DUE".
  - `test_title_follows_gstin`: with GSTIN set → "Tax Invoice" and the GSTIN; with an invoice whose `gstin == FAKE_GSTIN` → "Bill" and no "27AAACT2026Q1Z5".
  - `test_paid_and_void_stamps`: pay in full → "PAID"; void (`POST /void`) → old bill text has "VOID" and the replacement's invoice number.
  - `test_long_bill_spans_pages`: invoice with 40 items (set `inv.items` directly in the DB session) → `len(reader.pages) >= 2`, last page text contains "Balance due".
  - `test_odd_characters_do_not_break_pdf`: customer name "Ravi–Patil 🚗" → `render` returns bytes starting `b"%PDF"`.
  - Tests get a DB session the way existing service-level tests do (look at `tests/conftest.py`; if none, call the Task 3 endpoint instead and keep these as API tests).
- [ ] **Step 2: Run** → FAIL (module missing).
- [ ] **Step 3: Implement** `render`. Use `FPDF(format="A4")`, `add_font("Noto", "", path)`, `add_font("Noto", "B", path)`, `set_auto_page_break(True, margin=18)`, `multi_cell` for wrapping; drop characters the font lacks (fpdf2 `set_fallback_fonts` is not needed — strip with a filter that keeps only codepoints in the font's cmap, or catch and replace).
- [ ] **Step 4: Run** the file → PASS; full suite → PASS.
- [ ] **Step 5: Commit** (ask the owner first).

### Task 3: PDF and share-link endpoints

**Files:**
- Modify: `backend/app/models.py` (`Invoice.share_token: Mapped[Optional[str]] = mapped_column(String(64), unique=True, nullable=True)`)
- Create: `backend/alembic/versions/0012_bill_share.py`
- Modify: `backend/app/routers/invoices.py` (3 routes below, reusing `_get`)
- Modify: `backend/app/routers/bills.py` (public route)
- Modify: `backend/tests/test_staff.py` (allow-list `("GET", "/api/bills/{token}")`)
- Test: `backend/tests/test_bill_share.py`

**Interfaces:**
- Consumes: `bill_pdf.render(db, inv)`.
- Produces (API):
  - `GET /api/invoices/{ref}/pdf` → `Response(media_type="application/pdf")`, `Content-Disposition: attachment; filename="<invoice_number>.pdf"`. Access = `_get(db, user, ref)`.
  - `POST /api/invoices/{ref}/share-link` → `{"token": str}`; sets `share_token` once (same token on later calls). Access = `_get`. Logs nothing.
  - `POST /api/invoices/{ref}/share-link/renew` → `{"token": str}` new token; `require_permission("invoices.manage")`; logs `RENEW_BILL_LINK`.
  - `GET /api/bills/{token}` → PDF, `Content-Disposition: inline; filename="<invoice_number>.pdf"`, headers `Cache-Control: no-store`, `X-Robots-Tag: noindex`; `dependencies=[Depends(rate_limit("bill-link", 30, 60))]`; unknown/empty token → 404 "Bill not found".
  - The frontend builds the link as `${Api.baseUrl}/api/bills/${token}`.

- [ ] **Step 1: Write the failing tests:**
  - `test_customer_and_staff_download_pdf`: the booking's customer (log in as the booking's customer as other invoice tests do) and admin → 200, body starts `b"%PDF"`, header `attachment`.
  - `test_pdf_refused_for_other_customer`: `vikram@torqx.com` on a bill that isn't theirs → 403; staff with no permissions → 403.
  - `test_share_link_opens_without_login_and_is_stable`: POST share-link twice → same token, length ≥ 30; `GET /api/bills/{token}` with no headers → 200 PDF, `inline`, `X-Robots-Tag: noindex`.
  - `test_renew_kills_old_link`: renew as admin → new token; old → 404; new → 200; staff without `invoices.manage` → 403 on renew.
  - `test_unknown_token_404`: `/api/bills/nope` → 404.
  - `test_void_bill_link_shows_void`: share, then void → link still 200 and text has "VOID".
- [ ] **Step 2: Run** → FAIL.
- [ ] **Step 3: Implement** the model column, migration (add column + unique index, downgrade drops both), routes, allow-list entry.
- [ ] **Step 4: Run** the file, `tests/test_migrations.py`, `tests/test_staff.py`, then the full suite → PASS.
- [ ] **Step 5: Commit** (ask the owner first).

### Task 4: Download, Share and WhatsApp buttons (frontend)

**Files:**
- Modify: `frontend/src/services/invoiceService.ts` (methods below)
- Create: `frontend/src/components/payment/BillShareButtons.tsx`
- Modify: `frontend/src/components/admin/AdminInvoicesTab.tsx` (buttons on each bill, `staff`)
- Modify: `frontend/src/components/tracker/TrackerInvoiceTab.tsx` (replace both `window.print()` buttons; drop the `'27AAACT2026Q1Z5'` fallback: show the GSTIN line only when `invoice.gstin` is set and not that value)
- Modify: `frontend/src/components/customer/CustomerInvoicesTab.tsx` (buttons on each bill, not `staff`)
- Modify: `frontend/src/types.ts` (`Invoice.shareToken?: string`)

**Interfaces:**
- Produces (`InvoiceService`):
  - `downloadPdf(invoice: Invoice): Promise<void>` — `fetch(`${Api.baseUrl}/api/invoices/${invoice.id}/pdf`, { headers: { Authorization: `Bearer ${Api.getToken()}` } })`, non-OK → throw `ApiError`; save as `<invoiceNumber>.pdf` via object URL + `<a download>`.
  - `pdfFile(invoice: Invoice): Promise<File>` — same fetch, returns `new File([blob], '<invoiceNumber>.pdf', { type: 'application/pdf' })`.
  - `shareLink(invoiceId: string): Promise<string>` — POST share-link, returns the full URL.
  - `renewShareLink(invoiceId: string): Promise<string>`.
- Produces: `BillShareButtons({ invoice, staff, canRenew }: { invoice: Invoice; staff: boolean; canRenew?: boolean })`:
  - **Download PDF** (`Download` icon).
  - **Share** (`Share2`): `url = await shareLink`; if `navigator.canShare?.({ files: [file] })` → `navigator.share({ files: [file], title, text: message, url })`; else if `navigator.share` → `navigator.share({ title, text: message, url })`; else `navigator.clipboard.writeText(url)` + `showToast('Link copied')`. A user cancelling the share sheet (`AbortError`) is silent.
  - **Send on WhatsApp** (only `staff`, only when `invoice.customerPhone`): opens `https://wa.me/<digits, 91 prefixed when 10 digits>?text=<message>` in a new tab.
  - **New link** (only `canRenew`): confirm dialog (`useDialogA11y`) "The old link will stop working." → `renewShareLink` → toast "New link ready".
  - Message (exact copy): `Hello ${customerName}, your bill ${invoiceNumber} from ${BRAND_INFO.name} is ${inr(total)}. ${balance > 0 ? `Balance due ${inr(balance)}.` : 'Paid in full.'} View or download: ${url}` — void bills: `Your bill ${invoiceNumber} was cancelled. View: ${url}`.
  - Errors through `reportError`. Buttons disabled while busy.
- In `AdminInvoicesTab` pass `staff` and `canRenew={allowed.invoices}`.

- [ ] **Step 1: Implement** the service methods and component; wire into the three screens.
- [ ] **Step 2: Run** `npm run lint` → 0 errors; `npm run build` → success.
- [ ] **Step 3: Browser check** (backend on 8011 with a temp SQLite DB, Vite on 3111 as in earlier checks): admin Invoices → Download PDF saves a file starting `%PDF`; Share in desktop Chromium copies the link (Review Focus 5) and opening it without login shows the PDF; WhatsApp link has the right number and text; customer `vikram@` sees Download/Share on their bill page and no WhatsApp button; no `27AAACT2026Q1Z5` anywhere on the bill page.
- [ ] **Step 4: Run** `npm run test:e2e` → all pass.
- [ ] **Step 5: Commit** (ask the owner first).

### Task 5: Letterhead editor (frontend) and docs

**Files:**
- Modify: `frontend/src/services/invoiceService.ts` (`getBillSettings(): Promise<BillSettings>`, `saveBillSettings(s: BillSettings): Promise<BillSettings>`)
- Create: `frontend/src/components/admin/AdminBillLetterhead.tsx`
- Modify: `frontend/src/components/admin/useAdminDashboard.tsx` (`allowed.billsSetup: can(me, 'bills.setup')`)
- Modify: `frontend/src/components/admin/AdminInvoicesTab.tsx` (render the card when `allowed.billsSetup`, next to `AdminDiscountRules`)
- Modify: `CLAUDE.md` ("Where things live" row: bill PDF, share links, letterhead/footer/GSTIN → `services/bill_pdf.py`, `services/bill_settings.py`, `routers/bills.py`, `payment/BillShareButtons.tsx`, `admin/AdminBillLetterhead.tsx`; setting `bill_settings`, permission `bills.setup`)

**Interfaces:**
- Consumes: `GET/PUT /api/bill-settings` (Task 1), `BillSettings` type (Task 1).
- `AdminBillLetterhead` (no props): loads settings, fields with `id`/`htmlFor` — `bill-business-name`, `bill-tagline`, `bill-address` (textarea), `bill-phone`, `bill-email`, `bill-website`, `bill-gstin` (uppercased as typed, hint "15 characters, e.g. 27ABCDE1234F1Z5. Leave empty if the garage has no GSTIN."), `bill-footer` (textarea, one line per footer line, max 6), `bill-signature`; a small white preview box showing the top and bottom of the bill; **Save** → toast "Bill letterhead saved". Uses `catalogUi` classes. Client check mirrors the server GSTIN regex before saving.

- [ ] **Step 1: Implement** the service methods, card and wiring; add the CLAUDE.md row.
- [ ] **Step 2: Run** `npm run lint` and `npm run build` → pass.
- [ ] **Step 3: Browser check:** owner saves a GSTIN, a footer line and a new tagline → a freshly downloaded PDF shows all three; a staff account with only `invoices.manage` doesn't see the card.
- [ ] **Step 4: Run** the full backend suite and `npm run test:e2e` → pass.
- [ ] **Step 5: Commit** (ask the owner first). Remind the owner: on live run `pip install -r requirements.txt` and `alembic upgrade head` (migration 0012), then fill in the letterhead and GSTIN in the Invoices tab.
