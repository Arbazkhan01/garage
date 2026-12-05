"""Readability, tap targets, mobile length, section contrast, opening offer and review link."""
import re
from pathlib import Path

import pytest
from playwright.sync_api import expect

SITE_CONFIG = (Path(__file__).resolve().parent.parent / "site.config.ts").read_text(encoding="utf-8")


def _config_value(pattern: str) -> str:
    m = re.search(pattern, SITE_CONFIG)
    return m.group(1) if m else ""


def _scroll_through(page):
    """Scroll down and back so lazy and in-view content renders."""
    height = page.evaluate("document.body.scrollHeight")
    for y in range(0, height, 800):
        page.evaluate(f"window.scrollTo(0, {y})")
        page.wait_for_timeout(30)
    page.evaluate("window.scrollTo(0, 0)")
    page.wait_for_timeout(200)


TINY_TEXT_JS = """() => {
  const out = [];
  for (const el of document.querySelectorAll('body *')) {
    if (el.closest('[aria-hidden="true"], .sr-only, svg')) continue;
    const own = [...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim().length > 1);
    if (!own) continue;
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height) continue;
    const fs = parseFloat(getComputedStyle(el).fontSize);
    if (fs < 12) out.push(fs + 'px ' + el.textContent.trim().slice(0, 40));
  }
  return out;
}"""

SMALL_TARGETS_JS = """() => {
  const out = [];
  for (const el of document.querySelectorAll('a, button, select, input, textarea')) {
    if (el.closest('.sr-only, [aria-hidden="true"], p')) continue;
    if (el.type === 'hidden' || el.type === 'checkbox' || el.type === 'radio') continue;
    const r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) continue;
    const st = getComputedStyle(el);
    if (st.visibility === 'hidden' || st.display === 'none') continue;
    if (r.height < 44) out.push(Math.round(r.height) + 'px ' + (el.innerText || el.getAttribute('aria-label') || el.tagName).trim().slice(0, 30));
  }
  return out;
}"""


@pytest.mark.parametrize("path", ["/", "/services", "/contact", "/login"])
@pytest.mark.parametrize("device", ["phone", "desktop"])
def test_no_text_below_12px(request, device, path, base_url):
    page = request.getfixturevalue(device)
    page.goto(f"{base_url}{path}", wait_until="networkidle")
    _scroll_through(page)
    tiny = page.evaluate(TINY_TEXT_JS)
    assert tiny == [], f"{len(tiny)} pieces of text under 12px on {path}: {tiny[:10]}"


@pytest.mark.parametrize("path", ["/", "/contact", "/login"])
def test_tap_targets_on_phone(phone, path, base_url):
    phone.goto(f"{base_url}{path}", wait_until="networkidle")
    _scroll_through(phone)
    small = phone.evaluate(SMALL_TARGETS_JS)
    assert small == [], f"{len(small)} tap targets under 44px on {path}: {small[:12]}"


def test_phone_home_is_short(phone, base_url):
    phone.goto(f"{base_url}/", wait_until="networkidle")
    _scroll_through(phone)
    height = phone.evaluate("document.body.scrollHeight")
    # Was 22 484px before the compact layout; ~16 000px after. Headroom so new content does not break it.
    assert height < 17500, f"phone home page is {height}px tall"


def _visible_gallery_cards(page) -> int:
    return page.locator("#our-work [aria-label^='View project:']").evaluate_all(
        "els => els.filter(e => e.getBoundingClientRect().height > 0).length"
    )


def test_gallery_see_more_on_phone(phone, base_url):
    phone.goto(f"{base_url}/", wait_until="networkidle")
    gallery = phone.locator("#our-work")
    gallery.scroll_into_view_if_needed()
    assert _visible_gallery_cards(phone) == 4
    gallery.get_by_role("button", name="See more").click()
    assert _visible_gallery_cards(phone) == 6
    gallery.get_by_role("button", name="Engine Work").click()
    gallery.get_by_role("button", name="All Builds").click()
    assert _visible_gallery_cards(phone) == 4


def test_gallery_shows_all_on_desktop(desktop, base_url):
    desktop.goto(f"{base_url}/", wait_until="networkidle")
    assert _visible_gallery_cards(desktop) == 6
    expect(desktop.locator("#our-work").get_by_role("button", name="See more")).to_be_hidden()


def test_no_horizontal_scroll_at_320px(browser, api, base_url):
    ctx = browser.new_context(viewport={"width": 320, "height": 700}, is_mobile=True, has_touch=True)
    page = ctx.new_page()
    for path in ("/", "/services"):
        page.goto(f"{base_url}{path}", wait_until="networkidle")
        overflow = page.evaluate("document.documentElement.scrollWidth - window.innerWidth")
        assert overflow <= 1, f"{path} scrolls sideways by {overflow}px at 320px"
    ctx.close()


def test_footer_has_no_iso_claim(desktop, base_url):
    desktop.goto(f"{base_url}/", wait_until="networkidle")
    assert "ISO 9001" not in desktop.locator("body").inner_text()


def test_home_sections_alternate(desktop, base_url):
    desktop.goto(f"{base_url}/", wait_until="networkidle")
    rows = desktop.evaluate("""() => [...document.querySelectorAll('section')]
        .filter(s => s.offsetHeight > 0 && !s.parentElement.closest('section'))
        .map((s, i) => [s.id || 'section' + i, getComputedStyle(s).backgroundColor])""")

    def rgb(css: str):
        parts = [float(x) for x in re.findall(r"[\d.]+", css)]
        return None if len(parts) == 4 and parts[3] == 0 else parts[:3]

    solid = [(name, rgb(css)) for name, css in rows if rgb(css)]
    # A visible step between neighbours: at least 24 across R+G+B (about 8 per channel).
    same = [f"{a[0]}+{b[0]}" for a, b in zip(solid, solid[1:]) if abs(sum(a[1]) - sum(b[1])) < 24]
    assert same == [], f"neighbouring sections look the same: {same}"


def test_opening_offer_shown(desktop, base_url):
    desktop.goto(f"{base_url}/", wait_until="networkidle")
    expect(desktop.get_by_text("20% off labour on your first service")).to_be_visible()


def test_review_button_links_to_google(desktop, base_url):
    expected = _config_value(r"googleBusiness:\s*'([^']*)'") or _config_value(r"link:\s*'([^']*)'")
    desktop.goto(f"{base_url}/", wait_until="networkidle")
    link = desktop.locator("#reviews").get_by_role("link", name="Review us on Google")
    if not expected:  # no Google link configured: the button is hidden, never a dead link
        expect(link).to_have_count(0)
        return
    expect(link).to_have_attribute("href", expected)
    expect(link).to_have_attribute("target", "_blank")
    assert "noopener" in (link.get_attribute("rel") or "")


def test_touch_rule_only_on_public_site(phone, base_url):
    """The 44px touch rule is for the public site; portal screens keep their own sizes."""
    phone.goto(f"{base_url}/", wait_until="networkidle")
    heights = phone.evaluate("""() => {
        const make = parent => { const b = document.createElement('button'); b.textContent = 'x';
            b.style.height = '20px'; parent.appendChild(b); return b.getBoundingClientRect().height; };
        return [make(document.querySelector('#main-content')), make(document.body)];
    }""")
    assert heights == [44, 20], f"inside site / outside site heights: {heights}"


ICON_ONLY_JS = """() => [...document.querySelectorAll('a, button')]
    .filter(el => !el.innerText.trim() && !el.closest('.sr-only'))
    .map(el => [el.getAttribute('aria-label') || el.outerHTML.slice(0, 60), el.getBoundingClientRect()])
    .filter(([, r]) => r.width > 2 && r.height > 2 && (r.width < 44 || r.height < 44))
    .map(([n, r]) => n + ' ' + Math.round(r.width) + 'x' + Math.round(r.height))"""


def test_icon_buttons_are_square_on_phone(phone, base_url):
    phone.goto(f"{base_url}/", wait_until="networkidle")
    _scroll_through(phone)
    small = phone.evaluate(ICON_ONLY_JS)
    phone.locator("#our-work [aria-label^='View project:']").first.click()
    expect(phone.get_by_role("dialog")).to_be_visible()
    phone.wait_for_timeout(600)  # let the open animation (scale) finish before measuring
    small += phone.evaluate(ICON_ONLY_JS)
    assert small == [], f"icon-only buttons under 44x44 on a phone: {small}"
