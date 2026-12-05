"""Public website: home page, price list, quick booking, navigation, login."""
import re
import urllib.request

from playwright.sync_api import expect


def real_errors(page) -> list[str]:
    """Console errors other than the expected 'API offline' ones."""
    return [e for e in page.console_errors if "Failed to load resource" not in e]


def test_prerendered_home_has_real_content(base_url):
    html = urllib.request.urlopen(f"{base_url}/").read().decode("utf-8")
    # Stats are plain numbers in the HTML Google reads (they used to be "0" until JavaScript ran).
    assert re.search(r">5,000<", html)
    assert "Know the price before you come" in html
    assert 'id="booking"' in html


def test_home_loads_without_errors(desktop, base_url):
    desktop.goto(f"{base_url}/", wait_until="networkidle")
    expect(desktop.get_by_role("heading", level=1)).to_contain_text("Keep your car")
    for section in ("services", "prices", "about", "booking", "contact"):
        expect(desktop.locator(f"#{section}")).to_be_attached()
    # No hydration mismatch or crash (the home page is prerendered, then hydrated).
    assert real_errors(desktop) == []


def test_price_list_switches_car_type(desktop, base_url):
    desktop.goto(f"{base_url}/#prices", wait_until="networkidle")
    prices = desktop.locator("#prices")
    small = prices.get_by_role("button", name="Small & family cars")
    luxury = prices.get_by_role("button", name="Luxury cars")
    expect(small).to_have_attribute("aria-pressed", "true")
    first_row = prices.locator("li").first
    expect(first_row).to_contain_text("Periodic Service")
    expect(first_row).to_contain_text("₹2,999")
    luxury.click()
    expect(luxury).to_have_attribute("aria-pressed", "true")
    expect(first_row).to_contain_text("₹12,999")
    expect(prices).to_contain_text("BMW")


def test_quick_booking_sends_the_chosen_service(desktop, base_url, api):
    api.responses[("POST", "/api/bookings")] = (200, {"id": "TORQX-2026-E2E01"})
    desktop.goto(f"{base_url}/", wait_until="networkidle")

    # "Book" on the AC card preselects the matching catalogue service in the quick form.
    ac_card = desktop.locator("#services").locator("div.group").filter(has_text="AC & Climate").first
    ac_card.get_by_role("button", name="Book").click()
    expect(desktop.locator("#booking-service-required")).to_have_value("ac-service")

    desktop.fill("#booking-full-name", "Test Customer")
    desktop.fill("#booking-phone-number", "+91 98765 43210")
    desktop.select_option("#booking-vehicle-brand", "Hyundai")
    desktop.fill("#booking-vehicle-model-year", "Creta 2022")
    desktop.fill("#booking-preferred-date", "2099-01-15")
    desktop.click("#submit-booking-btn")

    expect(desktop.get_by_text("Thank you! Your booking is in.")).to_be_visible()
    expect(desktop.get_by_text("Booking received • ID TORQX-2026-E2E01")).to_be_visible()
    sent = [r for r in api.requests if r["method"] == "POST" and r["path"] == "/api/bookings"]
    assert len(sent) == 1
    body = sent[0]["body"]
    assert body["serviceId"] == "ac-service"
    assert body["vehicleBrand"] == "Hyundai"
    assert body["serviceTime"].startswith("09:00 AM")


def test_quick_booking_shows_errors_for_missing_fields(desktop, base_url, api):
    desktop.goto(f"{base_url}/", wait_until="networkidle")
    desktop.locator("#booking").scroll_into_view_if_needed()
    desktop.click("#submit-booking-btn")
    expect(desktop.get_by_text("Please enter your full name (at least 3 letters).")).to_be_visible()
    expect(desktop.get_by_text("Please enter a valid 10-digit phone number.")).to_be_visible()
    assert not [r for r in api.requests if r["method"] == "POST"]


def test_mobile_menu_opens_and_navigates(phone, base_url):
    phone.goto(f"{base_url}/", wait_until="networkidle")
    toggle = phone.locator("#mobile-menu-toggle-btn")
    toggle.click()
    expect(toggle).to_have_attribute("aria-expanded", "true")
    menu = phone.locator("#mobile-nav")
    menu.get_by_role("button", name="Services").click()
    expect(phone).to_have_url(re.compile(r"/services$"))
    expect(phone.get_by_role("heading", level=1)).to_have_text("Car services and prices")


def test_no_horizontal_scroll_on_phone(phone, base_url):
    for path in ("/", "/services", "/about", "/contact"):
        phone.goto(f"{base_url}{path}", wait_until="networkidle")
        overflow = phone.evaluate("document.documentElement.scrollWidth - window.innerWidth")
        assert overflow <= 1, f"{path} scrolls sideways by {overflow}px"


def test_login_shows_server_error(desktop, base_url, api):
    api.responses[("POST", "/api/auth/login")] = (401, {"detail": "Invalid email or password"})
    desktop.goto(f"{base_url}/login", wait_until="networkidle")
    desktop.fill("#login-email-address-or-registered-mo", "nobody@example.com")
    desktop.fill("#login-password", "wrong-password")
    desktop.locator("form button[type=submit]").click()
    expect(desktop.get_by_text("Invalid email or password")).to_be_visible()
