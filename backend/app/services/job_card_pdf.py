"""The job card as the customer's vehicle receipt (A4 PDF): what we received, what we'll do, the estimate, signatures.

Same letterhead and footer as the bill (`bill_settings`). No GSTIN: this is not a tax document.
"""
from sqlalchemy.orm import Session

from ..models import Booking, JobCard
from . import bill_settings
from .common import js_round
from .pdf_kit import GREY, INK, DocPdf, letterhead, pdf_response, rs, sign_images, t

GST_RATE = 0.18
COLS = (125, 25, 30)  # Item, Qty/Hours, Amount


def _label(pdf: DocPdf, text: str) -> None:
    pdf.set_text_color(*GREY)
    pdf.set_font("Noto", "B", 8)
    pdf.cell(0, 5, text.upper(), new_x="LMARGIN", new_y="NEXT")
    pdf.set_text_color(*INK)
    pdf.set_font("Noto", "", 9.5)


def _para(pdf: DocPdf, text: str, h: float = 5) -> None:
    pdf.multi_cell(0, h, align="L", text=t(text), new_x="LMARGIN", new_y="NEXT")


def _heading(pdf: DocPdf, jc: JobCard) -> None:
    pdf.set_text_color(*INK)
    pdf.set_font("Noto", "B", 15)
    pdf.cell(0, 8, "Job Card – Vehicle Receipt", new_x="LMARGIN", new_y="NEXT")
    pdf.set_font("Noto", "", 9)
    rows = [("Job card", jc.job_card_number), ("Booking", jc.booking_id), ("Received on", jc.check_in_date),
            ("Expected delivery", jc.expected_delivery_date), ("Service advisor", jc.service_advisor),
            ("Technician", jc.assigned_technician_name), ("Status", (jc.job_status or "").replace("_", " ").title())]
    for label, value in rows:
        if t(value):
            pdf.cell(0, 5, t(f"{label}: {value}"), new_x="LMARGIN", new_y="NEXT")
    pdf.ln(3)


def _customer_and_car(pdf: DocPdf, jc: JobCard) -> None:
    pdf.set_text_color(*GREY)
    pdf.set_font("Noto", "B", 8)
    pdf.cell(90, 5, "CUSTOMER")
    pdf.cell(90, 5, "VEHICLE", new_x="LMARGIN", new_y="NEXT")
    pdf.set_text_color(*INK)
    pdf.set_font("Noto", "", 9.5)
    car = " ".join(x for x in (jc.vehicle_brand, jc.vehicle_model, jc.vehicle_variant) if x)
    left = [jc.customer_name, jc.customer_phone, jc.customer_address]
    right = [car, jc.vehicle_reg_number, f"Odometer: {jc.current_km:,} km" if jc.current_km else ""]
    for a, b in zip(left, right):
        if t(a) or t(b):
            pdf.cell(90, 5, t(a)[:60])
            pdf.cell(90, 5, t(b)[:60], new_x="LMARGIN", new_y="NEXT")
    pdf.ln(3)


def _row(pdf: DocPdf, name: str, qty: str, amount: int | None) -> None:
    text = t(name) or "-"
    lines = pdf.multi_cell(COLS[0], 5, text, align="L", dry_run=True, output="LINES")
    height = 5 * max(1, len(lines)) + 1.5
    if pdf.get_y() + height > pdf.page_break_trigger:
        pdf.add_page()
    y = pdf.get_y()
    pdf.multi_cell(COLS[0], 5, text, align="L", new_x="RIGHT", new_y="TOP")
    pdf.set_xy(15 + COLS[0], y)
    pdf.cell(COLS[1], 5, qty, align="R")
    pdf.cell(COLS[2], 5, rs(amount) if amount is not None else "", align="R")
    pdf.set_xy(15, y + height)


def _estimate(pdf: DocPdf, db: Session, jc: JobCard) -> None:
    rows: list[tuple[str, str, int]] = []
    for p in jc.parts_required or []:
        rows.append((p.get("name", "Part"), str(p.get("quantity", 1)), p.get("total", 0)))
    for lab in jc.labour or []:
        rows.append((lab.get("description", "Labour"), f"{lab.get('hours', 0)} hrs", lab.get("total", 0)))
    for w in jc.additional_work or []:
        if w.get("status") == "approved":
            rows.append((f"Extra work (approved): {w.get('description', '')}", "1", (w.get("partsCost") or 0) + (w.get("labourCost") or 0)))

    _label(pdf, "Estimated cost")
    if rows:
        pdf.set_fill_color(245, 245, 245)
        pdf.set_font("Noto", "B", 9)
        for width, title, align in zip(COLS, ("Item", "Qty / hours", "Amount"), ("L", "R", "R")):
            pdf.cell(width, 7, title, align=align, fill=True)
        pdf.ln(7)
        pdf.set_font("Noto", "", 9)
        for name, qty, amount in rows:
            _row(pdf, name, qty, amount)
        subtotal = sum(r[2] for r in rows)
        gst = js_round(subtotal * GST_RATE)
        for label, amount, strong in (("Subtotal", subtotal, False), ("GST 18%", gst, False), ("Estimated total", subtotal + gst, True)):
            pdf.set_x(15 + 95)
            pdf.set_font("Noto", "B" if strong else "", 10.5 if strong else 9.5)
            pdf.cell(55, 6.5, label)
            pdf.cell(30, 6.5, rs(amount), align="R", new_x="LMARGIN", new_y="NEXT")
    else:
        booking = db.get(Booking, jc.booking_id)
        estimate = ((booking.price_breakdown or {}).get("grandTotal") if booking else 0) or 0
        _para(pdf, f"Estimated as booked: {rs(estimate)} (including GST)." if estimate else "We will share the estimate after inspection.")

    pending = [w for w in jc.additional_work or [] if w.get("status") == "pending"]
    if pending:
        pdf.ln(2)
        pdf.set_text_color(200, 120, 0)
        pdf.set_font("Noto", "B", 9.5)
        pdf.cell(0, 6, "Waiting for your approval", new_x="LMARGIN", new_y="NEXT")
        pdf.set_text_color(*INK)
        pdf.set_font("Noto", "", 9.5)
        for w in pending:
            _para(pdf, f"{w.get('description', '')}: {rs(w.get('total', 0))} (including GST)")
    pdf.set_text_color(*GREY)
    pdf.set_font("Noto", "", 8.5)
    _para(pdf, "This is an estimate. The final bill may change; any extra work is done only with your approval.", 4.5)
    pdf.set_text_color(*INK)
    pdf.ln(3)


def _signatures(pdf: DocPdf, jc: JobCard, images: dict) -> None:
    if pdf.get_y() + 46 > pdf.page_break_trigger:
        pdf.add_page()
    pdf.set_font("Noto", "", 9)
    _para(pdf, "I have handed over the vehicle above for the work listed and agree to the estimate on this receipt.")
    pdf.ln(22 if images else 14)
    y = pdf.get_y()
    sign_images(pdf, images, 120, y - 1)
    pdf.set_draw_color(*GREY)
    pdf.set_line_width(0.3)
    pdf.line(15, y, 90, y)
    pdf.line(120, y, 195, y)
    pdf.set_xy(15, y + 1)
    pdf.cell(75, 5, t(f"Customer signature ({jc.customer_name})")[:55])
    pdf.set_x(120)
    pdf.cell(75, 5, "Service advisor", new_x="LMARGIN", new_y="NEXT")
    if t(jc.service_advisor):
        pdf.set_x(120)
        pdf.set_text_color(*GREY)
        pdf.set_font("Noto", "", 8)
        pdf.multi_cell(75, 4, align="L", text=t(jc.service_advisor), new_x="LMARGIN", new_y="NEXT")
        pdf.set_text_color(*INK)
        pdf.set_font("Noto", "", 9)
    pdf.ln(5)


def render(db: Session, jc: JobCard) -> bytes:
    s = bill_settings.get(db)
    pdf = DocPdf(t(f"{s['businessName']} · Job card {jc.job_card_number}"))
    pdf.add_page()
    letterhead(pdf, s, None)
    _heading(pdf, jc)
    _customer_and_car(pdf, jc)
    show = s["show"]["jobCard"]
    if t(jc.customer_complaint) and show["complaint"]:
        _label(pdf, "Customer's complaint")
        _para(pdf, jc.customer_complaint)
        pdf.ln(2)
    if t(jc.technician_diagnosis) and show["findings"]:
        _label(pdf, "Our findings")
        _para(pdf, jc.technician_diagnosis)
        pdf.ln(2)
    if jc.work_required:
        _label(pdf, "Work to be done")
        for item in jc.work_required:
            _para(pdf, f"• {item}")
        pdf.ln(2)
    if show["estimate"]:
        _estimate(pdf, db, jc)
    if show["signatures"]:
        _signatures(pdf, jc, bill_settings.images(db))
    pdf.set_font("Noto", "", 9)
    for line in s["footerLines"]:
        _para(pdf, line)
    pdf.set_text_color(*GREY)
    pdf.set_font("Noto", "", 8)
    _para(pdf, "Please keep this receipt; show it when you collect your car.", 4.5)
    return bytes(pdf.output())


def response(db: Session, jc: JobCard, disposition: str):
    return pdf_response(render(db, jc), jc.job_card_number, disposition)
