"""The quotation as an A4 PDF for the customer: items, GST, total, status, and where to approve it.

Same letterhead and footer as the bill (`bill_settings`). No GSTIN: this is not a tax document.
"""
from sqlalchemy.orm import Session

from ..models import Booking, Quotation, Setting
from . import bill_settings
from .pdf_kit import GREY, INK, DocPdf, company_sign, day, letterhead, pdf_response, rs, t

COLS = (120, 30, 30)  # Item, Type, Amount
COLS_NO_TYPE = (150, 0, 30)  # the owner turned the Type column off
TYPES = {"parts": "Parts", "labour": "Labour", "addon": "Add-on"}
STAMPS = {
    "pending": ("AWAITING APPROVAL", (200, 120, 0)),
    "approved": ("APPROVED", (22, 130, 70)),
    "changes_requested": ("CHANGES REQUESTED", (200, 120, 0)),
    "rejected": ("REJECTED", (200, 30, 30)),
}


def _site_url(db: Session) -> str:
    row = db.get(Setting, "brand_info")
    return ((row.value or {}).get("siteUrl") or "").rstrip("/") if row else ""


def _heading(pdf: DocPdf, q: Quotation, booking: Booking) -> None:
    top = pdf.get_y()
    pdf.set_text_color(*INK)
    pdf.set_font("Noto", "B", 15)
    pdf.cell(100, 8, "Quotation", new_x="LMARGIN", new_y="NEXT")
    pdf.set_font("Noto", "", 9)
    for label, value in (("Quotation no.", q.quotation_number), ("Date", day(q.date)), ("Booking", booking.id)):
        if value:
            pdf.cell(100, 5, t(f"{label}: {value}"), new_x="LMARGIN", new_y="NEXT")
    text, colour = STAMPS.get(q.status, (q.status.replace("_", " ").upper(), GREY))
    pdf.set_xy(130, top + 1)
    pdf.set_font("Noto", "B", 12)
    pdf.set_text_color(*colour)
    pdf.set_draw_color(*colour)
    pdf.set_line_width(0.6)
    pdf.cell(65, 11, text, border=1, align="C")
    pdf.set_xy(15, max(pdf.get_y(), top + 24))


def _customer_and_car(pdf: DocPdf, booking: Booking) -> None:
    pdf.ln(2)
    pdf.set_text_color(*GREY)
    pdf.set_font("Noto", "B", 8)
    pdf.cell(90, 5, "CUSTOMER")
    pdf.cell(90, 5, "VEHICLE", new_x="LMARGIN", new_y="NEXT")
    pdf.set_text_color(*INK)
    pdf.set_font("Noto", "", 9.5)
    car = " ".join(x for x in (booking.vehicle_brand, booking.vehicle_model, booking.vehicle_variant) if x)
    for a, b in zip((booking.customer_name, booking.customer_phone), (car, booking.vehicle_reg_number)):
        if t(a) or t(b):
            pdf.cell(90, 5, t(a)[:60])
            pdf.cell(90, 5, t(b)[:60], new_x="LMARGIN", new_y="NEXT")
    pdf.ln(4)


def _items(pdf: DocPdf, q: Quotation, type_column: bool) -> None:
    cols = COLS if type_column else COLS_NO_TYPE

    def header():
        pdf.set_fill_color(245, 245, 245)
        pdf.set_text_color(*INK)
        pdf.set_font("Noto", "B", 9)
        for width, title, align in zip(cols, ("Item", "Type", "Amount"), ("L", "L", "R")):
            if width:
                pdf.cell(width, 7, title, align=align, fill=True)
        pdf.ln(7)
        pdf.set_font("Noto", "", 9)

    header()
    for item in q.items or []:
        text = t(item.get("name")) or "-"
        lines = pdf.multi_cell(cols[0], 5, text, align="L", dry_run=True, output="LINES")
        height = 5 * max(1, len(lines)) + 1.5
        if pdf.get_y() + height > pdf.page_break_trigger:
            pdf.add_page()
            header()
        y = pdf.get_y()
        pdf.multi_cell(cols[0], 5, text, align="L", new_x="RIGHT", new_y="TOP")
        pdf.set_xy(15 + cols[0], y)
        if type_column:
            pdf.cell(cols[1], 5, TYPES.get(item.get("type"), t(item.get("type"))))
        pdf.cell(cols[2], 5, rs(item.get("cost", 0)), align="R")
        pdf.set_xy(15, y + height)
    if pdf.get_y() + 26 > pdf.page_break_trigger:
        pdf.add_page()
    pdf.ln(2)
    for label, amount, strong in (("Subtotal", q.subtotal, False), ("GST 18%", q.gst, False), ("Total", q.total, True)):
        pdf.set_x(15 + 95)
        pdf.set_font("Noto", "B" if strong else "", 10.5 if strong else 9.5)
        pdf.cell(55, 6.5, label)
        pdf.cell(30, 6.5, rs(amount), align="R", new_x="LMARGIN", new_y="NEXT")


def _para(pdf: DocPdf, text: str, h: float = 5) -> None:
    pdf.multi_cell(0, h, align="L", text=t(text), new_x="LMARGIN", new_y="NEXT")


def render(db: Session, q: Quotation) -> bytes:
    s = bill_settings.get(db)
    booking = db.get(Booking, q.booking_id)
    pdf = DocPdf(t(f"{s['businessName']} · Quotation {q.quotation_number}"))
    pdf.add_page()
    letterhead(pdf, s, None)
    _heading(pdf, q, booking)
    _customer_and_car(pdf, booking)
    show = s["show"]["quotation"]
    _items(pdf, q, show["typeColumn"])
    pdf.ln(4)
    pdf.set_text_color(*INK)
    pdf.set_font("Noto", "", 9.5)
    if t(q.customer_notes) and show["notes"]:
        pdf.set_font("Noto", "B", 9)
        pdf.cell(0, 6, "Notes", new_x="LMARGIN", new_y="NEXT")
        pdf.set_font("Noto", "", 9.5)
        _para(pdf, q.customer_notes)
        pdf.ln(2)
    if q.status in ("pending", "changes_requested") and show["howToApprove"]:
        site = _site_url(db)
        where = f"{site}/service/{booking.id}" if site else f"your service tracker (booking {booking.id})"
        _para(pdf, f"To approve this quotation or ask for changes, open {where}, or reply to us on WhatsApp.")
        _para(pdf, "Work starts only after you approve.")
    pdf.ln(2)
    for line in s["footerLines"]:
        _para(pdf, line)
    if show["signature"]:
        company_sign(pdf, s, bill_settings.images(db))
    if show["estimateNote"]:
        pdf.ln(2)
        pdf.set_text_color(*GREY)
        pdf.set_font("Noto", "", 8)
        _para(pdf, "This quotation is an estimate; the final bill follows the work actually done.", 4.5)
    return bytes(pdf.output())


def response(db: Session, q: Quotation, disposition: str):
    return pdf_response(render(db, q), q.quotation_number, disposition)
