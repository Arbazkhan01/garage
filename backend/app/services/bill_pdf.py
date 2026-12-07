"""The bill as a clean A4 PDF (white paper, the owner's letterhead and footer), made with fpdf2.

One template for every way a bill leaves the garage: staff download, customer download and the shared link.
Letterhead and footer come from `bill_settings` when the PDF is made; the GSTIN is the one the bill was made with.
"""
from datetime import date
from functools import lru_cache
from pathlib import Path

from fontTools.ttLib import TTFont
from fastapi import Response
from fpdf import FPDF
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..models import Invoice, Payment, Setting
from . import bill_settings, billing
from .common import inr

FONTS = Path(__file__).resolve().parent.parent / "assets" / "fonts"
ACCENT = (255, 85, 0)
GREY = (110, 110, 110)
STAMPS = {"PAID": (22, 130, 70), "PAYMENT DUE": (200, 120, 0), "VOID": (200, 30, 30)}
# Description, Qty, Rate, Amount (mm). A4 is 210 wide, 15 mm margins.
COLS = (110, 15, 27, 28)


@lru_cache(maxsize=1)
def _glyphs() -> frozenset[int]:
    """Characters the bundled font can draw; anything else (emoji, Devanagari) is left out instead of failing."""
    return frozenset(TTFont(FONTS / "NotoSans-Regular.ttf").getBestCmap())


def _t(value) -> str:
    glyphs = _glyphs()
    return "".join(ch for ch in str(value if value is not None else "") if ord(ch) in glyphs or ch == "\n").strip()


def _rs(value) -> str:
    amount = int(value or 0)
    return ("-" if amount < 0 else "") + "₹" + inr(abs(amount))


def _stamp(inv: Invoice) -> str:
    if inv.payment_status == "void":
        return "VOID"
    return "PAID" if inv.payment_status in ("paid", "settled") or (inv.remaining_amount or 0) <= 0 else "PAYMENT DUE"


class _BillPdf(FPDF):
    def __init__(self, footer_text: str):
        super().__init__(format="A4")
        self._footer_text = footer_text
        self.add_font("Noto", "", str(FONTS / "NotoSans-Regular.ttf"))
        self.add_font("Noto", "B", str(FONTS / "NotoSans-Bold.ttf"))
        self.set_margins(15, 15, 15)
        self.set_auto_page_break(True, margin=18)
        self.set_title(footer_text)

    def footer(self):
        self.set_y(-12)
        self.set_font("Noto", "", 7.5)
        self.set_text_color(*GREY)
        self.cell(0, 5, f"{self._footer_text} · Page {self.page_no()}/{{nb}}", align="C")


def _letterhead(pdf: _BillPdf, s: dict, gstin: str | None) -> None:
    pdf.set_text_color(20, 20, 20)
    pdf.set_font("Noto", "B", 18)
    pdf.multi_cell(0, 8, align="L", text=_t(s["businessName"]), new_x="LMARGIN", new_y="NEXT")
    pdf.set_font("Noto", "", 9)
    pdf.set_text_color(*GREY)
    for line in (s["tagline"], s["address"], " · ".join(x for x in (s["phone"], s["email"], s["website"]) if x)):
        if _t(line):
            pdf.multi_cell(0, 4.6, align="L", text=_t(line), new_x="LMARGIN", new_y="NEXT")
    if gstin:
        pdf.set_text_color(20, 20, 20)
        pdf.set_font("Noto", "B", 9)
        pdf.cell(0, 5, f"GSTIN: {gstin}", new_x="LMARGIN", new_y="NEXT")
    pdf.ln(2)
    pdf.set_draw_color(*ACCENT)
    pdf.set_line_width(0.8)
    pdf.line(15, pdf.get_y(), 195, pdf.get_y())
    pdf.ln(4)


def _day(value: str) -> str:
    """'2026-12-07' -> '07 Dec 2026' (anything else is shown as stored)."""
    try:
        return date.fromisoformat((value or "")[:10]).strftime("%d %b %Y")
    except ValueError:
        return value


def _heading(pdf: _BillPdf, inv: Invoice, gstin: str | None, stamp: str) -> None:
    top = pdf.get_y()
    pdf.set_text_color(20, 20, 20)
    pdf.set_font("Noto", "B", 15)
    pdf.cell(100, 8, "Tax Invoice" if gstin else "Bill", new_x="LMARGIN", new_y="NEXT")
    pdf.set_font("Noto", "", 9)
    for label, value in (("Bill no.", inv.invoice_number), ("Date", _day(inv.date)), ("Booking", inv.booking_id),
                         ("Job card", inv.job_card_number), ("SAC code", inv.sac_code if gstin else None)):
        if value:
            pdf.cell(100, 5, _t(f"{label}: {value}"), new_x="LMARGIN", new_y="NEXT")
    # Status stamp on the right.
    pdf.set_xy(130, top + 1)
    pdf.set_font("Noto", "B", 14)
    pdf.set_text_color(*STAMPS[stamp])
    pdf.set_draw_color(*STAMPS[stamp])
    pdf.set_line_width(0.6)
    pdf.cell(65, 11, stamp, border=1, align="C")
    pdf.set_xy(15, max(pdf.get_y(), top + 30))


def _customer(pdf: _BillPdf, inv: Invoice) -> None:
    pdf.ln(2)
    pdf.set_text_color(*GREY)
    pdf.set_font("Noto", "B", 8)
    pdf.cell(90, 5, "BILLED TO")
    pdf.cell(90, 5, "VEHICLE", new_x="LMARGIN", new_y="NEXT")
    pdf.set_text_color(20, 20, 20)
    pdf.set_font("Noto", "", 9.5)
    left = [inv.customer_name, inv.customer_phone, inv.customer_address]
    right = [inv.vehicle_details, inv.vehicle_reg]
    for i in range(max(len(left), len(right))):
        a = _t(left[i]) if i < len(left) and left[i] else ""
        b = _t(right[i]) if i < len(right) and right[i] else ""
        if a or b:
            pdf.cell(90, 5, a[:60])
            pdf.cell(90, 5, b[:60], new_x="LMARGIN", new_y="NEXT")
    pdf.ln(4)


def _table_header(pdf: _BillPdf) -> None:
    pdf.set_fill_color(245, 245, 245)
    pdf.set_text_color(20, 20, 20)
    pdf.set_font("Noto", "B", 9)
    for width, title, align in zip(COLS, ("Description", "Qty", "Rate", "Amount"), ("L", "R", "R", "R")):
        pdf.cell(width, 7, title, align=align, fill=True)
    pdf.ln(7)
    pdf.set_font("Noto", "", 9)


def _items(pdf: _BillPdf, inv: Invoice) -> None:
    _table_header(pdf)
    for item in inv.items or []:
        text = _t(item.get("description")) or "-"
        lines = pdf.multi_cell(COLS[0], 5, text, align="L", dry_run=True, output="LINES")
        height = 5 * max(1, len(lines)) + 1.5
        if pdf.get_y() + height > pdf.page_break_trigger:
            pdf.add_page()
            _table_header(pdf)
        y = pdf.get_y()
        pdf.multi_cell(COLS[0], 5, text, align="L", new_x="RIGHT", new_y="TOP")
        pdf.set_xy(15 + COLS[0], y)
        pdf.cell(COLS[1], 5, str(item.get("quantity", 1)), align="R")
        pdf.cell(COLS[2], 5, _rs(item.get("rate", 0)), align="R")
        pdf.cell(COLS[3], 5, _rs(item.get("amount", 0)), align="R")
        pdf.set_xy(15, y + height)
        pdf.set_draw_color(230, 230, 230)
        pdf.set_line_width(0.2)
        pdf.line(15, pdf.get_y() - 0.75, 195, pdf.get_y() - 0.75)


def _totals(pdf: _BillPdf, inv: Invoice) -> None:
    rows: list[tuple[str, int, bool]] = [("Subtotal", inv.subtotal, False)]
    if inv.discount:
        coupon = (inv.discount or 0) - (inv.extra_discount or 0)
        if coupon:
            rows.append((f"Coupon {inv.coupon_code}" if inv.coupon_code else "Discount", -coupon, False))
        if inv.extra_discount:
            reason = f" ({_t(inv.discount_reason)[:40]})" if inv.discount_reason else ""
            rows.append((f"Discount{reason}", -inv.extra_discount, False))
    if inv.cgst is not None and inv.sgst is not None:
        rows += [("CGST 9%", inv.cgst, False), ("SGST 9%", inv.sgst, False)]
    elif inv.gst:
        rows.append(("GST 18%", inv.gst, False))
    rows.append(("Total", inv.total, True))
    if inv.insurer_share:
        rows.append(("Insurer pays", -inv.insurer_share, False))
    rows.append(("Paid", -(inv.paid_amount or 0), False))
    if inv.waived_amount:
        rows.append(("Waived", -inv.waived_amount, False))
    if inv.payment_status != "void":
        rows.append(("Balance due", inv.remaining_amount or 0, True))

    if pdf.get_y() + 7 * len(rows) + 4 > pdf.page_break_trigger:
        pdf.add_page()
    pdf.ln(3)
    for label, amount, strong in rows:
        pdf.set_x(15 + 95)
        pdf.set_font("Noto", "B" if strong else "", 10.5 if strong else 9.5)
        pdf.cell(55, 6.5, label)
        pdf.cell(30, 6.5, _rs(amount), align="R", new_x="LMARGIN", new_y="NEXT")


def _money_moves(pdf: _BillPdf, db: Session, inv: Invoice) -> None:
    payments = list(db.scalars(select(Payment).where(
        Payment.invoice_id == inv.id, Payment.status == "success", (Payment.gateway.is_(None)) | (Payment.gateway != "insurer"),
    ).order_by(Payment.created_at)))
    refunds = billing.refunds_for(db, inv)
    if not payments and not refunds:
        return
    pdf.ln(4)
    pdf.set_font("Noto", "B", 9)
    pdf.cell(0, 6, "Payments", new_x="LMARGIN", new_y="NEXT")
    pdf.set_font("Noto", "", 9)
    for p in payments:
        pdf.cell(0, 5, _t(f"{p.created_at:%d %b %Y} · {p.method} · {_rs(p.amount)}"), new_x="LMARGIN", new_y="NEXT")
    for r in refunds:
        pdf.cell(0, 5, _t(f"{r.created_at:%d %b %Y} · Refund ({r.method}) · {_rs(-r.amount)}"), new_x="LMARGIN", new_y="NEXT")


def _closing(pdf: _BillPdf, db: Session, inv: Invoice, s: dict, brand: dict, stamp: str) -> None:
    pdf.ln(4)
    pdf.set_text_color(20, 20, 20)
    pdf.set_font("Noto", "", 9)
    if stamp == "VOID":
        pdf.set_text_color(*STAMPS["VOID"])
        pdf.set_font("Noto", "B", 10)
        replaced = db.get(Invoice, inv.replaced_by) if inv.replaced_by else None
        pdf.multi_cell(0, 5.5, align="L", text=_t("This bill was cancelled and is not valid for payment."
                                  + (f" Replaced by bill {replaced.invoice_number}." if replaced else "")),
                       new_x="LMARGIN", new_y="NEXT")
        pdf.set_text_color(20, 20, 20)
        pdf.set_font("Noto", "", 9)
    elif stamp == "PAYMENT DUE" and brand.get("upiId"):
        pdf.multi_cell(0, 5, align="L", text=_t(f"Pay by UPI to {brand['upiId']} (mention bill {inv.invoice_number})."), new_x="LMARGIN", new_y="NEXT")
    for line in s["footerLines"]:
        pdf.multi_cell(0, 5, align="L", text=_t(line), new_x="LMARGIN", new_y="NEXT")
    if s["signatureText"]:
        pdf.ln(10)
        pdf.set_x(120)
        pdf.cell(75, 5, _t(s["signatureText"]), align="R", new_x="LMARGIN", new_y="NEXT")
    pdf.ln(3)
    pdf.set_text_color(*GREY)
    pdf.set_font("Noto", "", 8)
    if brand.get("warranty"):
        pdf.multi_cell(0, 4.5, align="L", text=_t(f"Workshop warranty on repairs: {brand['warranty']}."), new_x="LMARGIN", new_y="NEXT")
    pdf.multi_cell(0, 4.5, align="L", text="This is a computer-generated bill.", new_x="LMARGIN", new_y="NEXT")


def render(db: Session, inv: Invoice) -> bytes:
    s = bill_settings.get(db)
    row = db.get(Setting, "brand_info")
    brand = (row.value or {}) if row else {}
    gstin = bill_settings.shown_gstin(inv)
    stamp = _stamp(inv)

    pdf = _BillPdf(_t(f"{s['businessName']} · Bill {inv.invoice_number}"))
    pdf.add_page()
    _letterhead(pdf, s, gstin)
    _heading(pdf, inv, gstin, stamp)
    _customer(pdf, inv)
    _items(pdf, inv)
    _totals(pdf, inv)
    _money_moves(pdf, db, inv)
    _closing(pdf, db, inv, s, brand, stamp)
    return bytes(pdf.output())


def response(db: Session, inv: Invoice, disposition: str) -> Response:
    """The PDF as an HTTP response: "attachment" (download) or "inline" (open in the browser)."""
    return Response(render(db, inv), media_type="application/pdf",
                    headers={"Content-Disposition": f'{disposition}; filename="{inv.invoice_number}.pdf"'})
