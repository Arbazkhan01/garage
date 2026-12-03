"""Razorpay REST calls and signature checks. Off unless RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET are set."""
import hashlib
import hmac

import httpx

from ..config import get_settings
from .common import ServiceError

API = "https://api.razorpay.com/v1"


def enabled() -> bool:
    s = get_settings()
    return bool(s.razorpay_key_id and s.razorpay_key_secret)


def create_order(amount_paise: int, receipt: str, notes: dict) -> dict:
    """POST /v1/orders. The amount is always decided by the server (remaining balance), never the browser."""
    s = get_settings()
    try:
        res = httpx.post(f"{API}/orders", auth=(s.razorpay_key_id, s.razorpay_key_secret), timeout=15,
                         json={"amount": amount_paise, "currency": "INR", "receipt": receipt[:40], "notes": notes})
    except httpx.HTTPError as exc:
        raise ServiceError("Could not reach Razorpay. Please try again or pay by UPI.", 502) from exc
    if res.status_code >= 400:
        raise ServiceError("Razorpay refused the payment request. Please pay by UPI or at the counter.", 502)
    return res.json()


def _hmac(secret: str, message: bytes) -> str:
    return hmac.new(secret.encode(), message, hashlib.sha256).hexdigest()


def checkout_signature_ok(order_id: str, payment_id: str, signature: str) -> bool:
    """Checkout returns razorpay_signature = HMAC-SHA256(key_secret, "order_id|payment_id")."""
    secret = get_settings().razorpay_key_secret
    return bool(secret) and hmac.compare_digest(_hmac(secret, f"{order_id}|{payment_id}".encode()), signature or "")


def webhook_signature_ok(raw_body: bytes, signature: str) -> bool:
    """Webhooks are signed with the separate webhook secret over the raw request body."""
    secret = get_settings().razorpay_webhook_secret
    return bool(secret) and hmac.compare_digest(_hmac(secret, raw_body), signature or "")
