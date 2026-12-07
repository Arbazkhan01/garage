"""Shared pieces of the printed documents (bill, job card receipt): A4 page with the Noto font, the owner's
letterhead (from `bill_settings`), safe text, rupee amounts and the HTTP response."""
from datetime import date
from functools import lru_cache
from pathlib import Path

from fastapi import Response
from fontTools.ttLib import TTFont
from fpdf import FPDF

from .common import inr

FONTS = Path(__file__).resolve().parent.parent / "assets" / "fonts"
ACCENT = (255, 85, 0)
GREY = (110, 110, 110)
INK = (20, 20, 20)


@lru_cache(maxsize=1)
def _glyphs() -> frozenset[int]:
    """Characters the bundled font can draw; anything else (emoji, Devanagari) is left out instead of failing."""
    return frozenset(TTFont(FONTS / "NotoSans-Regular.ttf").getBestCmap())


def t(value) -> str:
    glyphs = _glyphs()
    return "".join(ch for ch in str(value if value is not None else "") if ord(ch) in glyphs or ch == "\n").strip()


def rs(value) -> str:
    amount = int(round(value or 0))
    return ("-" if amount < 0 else "") + "₹" + inr(abs(amount))


def day(value: str) -> str:
    """'2026-12-07' -> '07 Dec 2026' (anything else is shown as stored)."""
    try:
        return date.fromisoformat((value or "")[:10]).strftime("%d %b %Y")
    except ValueError:
        return value


class DocPdf(FPDF):
    """A4, 15 mm margins, a small grey footer line with the page number on every page."""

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


def letterhead(pdf: DocPdf, s: dict, gstin: str | None) -> None:
    pdf.set_text_color(*INK)
    pdf.set_font("Noto", "B", 18)
    pdf.multi_cell(0, 8, align="L", text=t(s["businessName"]), new_x="LMARGIN", new_y="NEXT")
    pdf.set_font("Noto", "", 9)
    pdf.set_text_color(*GREY)
    for line in (s["tagline"], s["address"], " · ".join(x for x in (s["phone"], s["email"], s["website"]) if x)):
        if t(line):
            pdf.multi_cell(0, 4.6, align="L", text=t(line), new_x="LMARGIN", new_y="NEXT")
    if gstin:
        pdf.set_text_color(*INK)
        pdf.set_font("Noto", "B", 9)
        pdf.cell(0, 5, f"GSTIN: {gstin}", new_x="LMARGIN", new_y="NEXT")
    pdf.ln(2)
    pdf.set_draw_color(*ACCENT)
    pdf.set_line_width(0.8)
    pdf.line(15, pdf.get_y(), 195, pdf.get_y())
    pdf.ln(4)


def pdf_response(data: bytes, name: str, disposition: str) -> Response:
    """"attachment" (download) or "inline" (open in the browser), saved as <name>.pdf."""
    return Response(data, media_type="application/pdf", headers={"Content-Disposition": f'{disposition}; filename="{name}.pdf"'})
