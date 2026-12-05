"""Browser tests for the public website, run against the production build (`npm run build` first).

    pip install pytest playwright && python -m playwright install chromium
    npm run build
    npm run test:e2e            # = python -m pytest e2e -q

The backend is not needed: every call to the API is answered by the `api` fixture (see `mock_api`),
so the tests never touch a real database. Set E2E_BASE_URL to test a site that is already running.
"""
import json
import os
import shutil
import socket
import subprocess
import time
from pathlib import Path

import pytest
from playwright.sync_api import Page, Route, sync_playwright

FRONTEND = Path(__file__).resolve().parent.parent
API_PREFIX = "http://127.0.0.1:8000"  # VITE_API_URL default; production builds for tests use it
PORT = 4179


def _wait_for_port(port: int, timeout: float = 30) -> None:
    end = time.time() + timeout
    while time.time() < end:
        with socket.socket() as s:
            if s.connect_ex(("127.0.0.1", port)) == 0:
                return
        time.sleep(0.2)
    raise RuntimeError(f"vite preview did not start on port {port}")


@pytest.fixture(scope="session")
def base_url():
    if os.environ.get("E2E_BASE_URL"):
        yield os.environ["E2E_BASE_URL"].rstrip("/")
        return
    if not (FRONTEND / "dist" / "index.html").exists():
        pytest.exit("No production build found. Run `npm run build` in frontend/ first.", returncode=1)
    npx = shutil.which("npx.cmd") or shutil.which("npx")
    proc = subprocess.Popen(
        [npx, "vite", "preview", "--host", "127.0.0.1", "--port", str(PORT), "--strictPort"],
        cwd=FRONTEND,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    try:
        _wait_for_port(PORT)
        yield f"http://127.0.0.1:{PORT}"
    finally:
        if os.name == "nt":
            subprocess.run(["taskkill", "/F", "/T", "/PID", str(proc.pid)], capture_output=True)
        else:
            proc.terminate()


@pytest.fixture(scope="session")
def browser():
    with sync_playwright() as p:
        b = p.chromium.launch()
        yield b
        b.close()


class MockApi:
    """Answers API calls: records each request, replies from `responses` or with a 503 (offline backend)."""

    def __init__(self):
        self.requests: list[dict] = []
        self.responses: dict[tuple[str, str], tuple[int, object]] = {}

    def handle(self, route: Route):
        req = route.request
        path = req.url[len(API_PREFIX):].split("?")[0]
        body = req.post_data_json if req.method in ("POST", "PUT", "PATCH") and req.post_data else None
        self.requests.append({"method": req.method, "path": path, "body": body})
        status, payload = self.responses.get((req.method, path), (503, {"detail": "offline in tests"}))
        route.fulfill(status=status, content_type="application/json", body=json.dumps(payload))


@pytest.fixture
def api():
    return MockApi()


def _new_page(browser, api: MockApi, **context_args) -> tuple[Page, list[str]]:
    ctx = browser.new_context(**context_args)
    ctx.route(f"{API_PREFIX}/**", api.handle)
    page = ctx.new_page()
    errors: list[str] = []
    page.on("console", lambda msg: errors.append(msg.text) if msg.type == "error" else None)
    page.on("pageerror", lambda exc: errors.append(str(exc)))
    return page, errors


@pytest.fixture
def desktop(browser, api):
    page, errors = _new_page(browser, api, viewport={"width": 1440, "height": 900})
    page.console_errors = errors  # type: ignore[attr-defined]
    yield page
    page.context.close()


@pytest.fixture
def phone(browser, api):
    page, errors = _new_page(browser, api, viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True)
    page.console_errors = errors  # type: ignore[attr-defined]
    yield page
    page.context.close()
