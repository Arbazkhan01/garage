"""Forgot password: emailed 6-digit code -> reset token -> new password."""
import re

import pytest

from app.services import mailer, password_reset

from .conftest import login


@pytest.fixture
def outbox(monkeypatch):
    sent: list[tuple[str, str, str]] = []
    monkeypatch.setattr(mailer, "enabled", lambda: True)
    monkeypatch.setattr(mailer, "send", lambda to, subject, body: sent.append((to, subject, body)) or True)
    return sent


def _code(outbox) -> str:
    return re.search(r"\b(\d{6})\b", outbox[-1][2]).group(1)


def _request(client, identifier: str) -> dict:
    res = client.post("/api/auth/forgot-password", json={"identifier": identifier})
    assert res.status_code == 200
    return res.json()


def test_code_is_emailed_never_returned(client, outbox):
    body = _request(client, "vikram@torqx.com")
    assert "resetToken" not in body and "code" not in body and body["challenge"]
    assert outbox[-1][0] == "vikram@torqx.com"
    assert _code(outbox) not in str(body)


def test_full_reset_and_single_use(client, outbox):
    ch = _request(client, "+91 98877 66554")["challenge"]  # phone works too: the code goes to the account email
    assert outbox[-1][0] == "ramesh@torqx.com"
    res = client.post("/api/auth/verify-reset-code", json={"challenge": ch, "code": _code(outbox)})
    assert res.status_code == 200
    token = res.json()["resetToken"]
    old = login(client, "ramesh@torqx.com")
    assert client.post("/api/auth/reset-password", json={"token": token, "newPassword": "brandnew1"}).status_code == 200
    login(client, "ramesh@torqx.com", "brandnew1")
    assert client.get("/api/auth/me", headers=old).status_code == 401  # old sessions are signed out
    # the code and the reset token both work only once
    assert client.post("/api/auth/verify-reset-code", json={"challenge": ch, "code": _code(outbox)}).status_code == 400
    assert client.post("/api/auth/reset-password", json={"token": token, "newPassword": "again1234"}).status_code == 400


def test_wrong_codes_lock_the_challenge(client, outbox):
    ch = _request(client, "admin@torqx.com")["challenge"]
    right = _code(outbox)
    wrong = "000000" if right != "000000" else "111111"
    for i in range(password_reset.MAX_ATTEMPTS):
        res = client.post("/api/auth/verify-reset-code", json={"challenge": ch, "code": wrong})
        assert res.status_code == 400
    assert "Request a new one" in res.json()["detail"]
    assert client.post("/api/auth/verify-reset-code", json={"challenge": ch, "code": right}).status_code == 400


def test_unknown_account_looks_the_same(client, outbox):
    before = len(outbox)
    body = _request(client, "nobody@example.com")
    assert set(body) == {"message", "challenge", "expiresInMinutes"}
    assert len(outbox) == before
    assert client.post("/api/auth/verify-reset-code", json={"challenge": body["challenge"], "code": "123456"}).status_code == 400


def test_tokens_cannot_stand_in_for_each_other(client, outbox):
    ch = _request(client, "vikram@torqx.com")["challenge"]
    access = login(client, "vikram@torqx.com")["Authorization"].split()[1]
    assert client.post("/api/auth/reset-password", json={"token": ch, "newPassword": "hacked123"}).status_code == 400
    assert client.post("/api/auth/reset-password", json={"token": access, "newPassword": "hacked123"}).status_code == 400
    assert client.post("/api/auth/verify-reset-code", json={"challenge": access, "code": "123456"}).status_code == 400


def test_without_smtp_the_code_only_goes_to_the_server_log(client, monkeypatch, caplog):
    monkeypatch.setattr(mailer, "enabled", lambda: False)
    with caplog.at_level("WARNING", logger="uvicorn.error"):
        body = _request(client, "vikram@torqx.com")
    code = re.search(r"code for vikram@torqx.com: (\d{6})", caplog.text).group(1)
    assert code not in str(body)
