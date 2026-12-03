"""Small in-memory rate limiter for the public, abuse-prone endpoints (login, register, password reset,
guest bookings, public tracking).

Usage on a route:  dependencies=[Depends(rate_limit("login", 10, 60))]
-> at most 10 calls per client IP per 60 seconds; the 11th gets HTTP 429 with a Retry-After header.

The counters live in this process's memory, which is right for the single uvicorn process this
project runs. With several workers each one counts separately (the real limit becomes N x limit);
move the counters to Redis if you scale out.
"""
from __future__ import annotations

import math
import threading
import time
from collections import defaultdict, deque

from fastapi import HTTPException, Request, status

from .config import get_settings


class SlidingWindowLimiter:
    def __init__(self) -> None:
        self._hits: dict[tuple[str, str], deque[float]] = defaultdict(deque)
        self._lock = threading.Lock()
        self._calls = 0

    def hit(self, bucket: str, client: str, limit: int, window: float) -> float:
        """Record one call. Returns 0 if allowed, otherwise the seconds until the next call is allowed."""
        now = time.monotonic()
        key = (bucket, client)
        with self._lock:
            hits = self._hits[key]
            while hits and hits[0] <= now - window:
                hits.popleft()
            if len(hits) >= limit:
                return max(hits[0] + window - now, 0.001)
            hits.append(now)
            self._calls += 1
            if self._calls % 1000 == 0:
                self._prune(now)
            return 0.0

    def _prune(self, now: float) -> None:
        # Drop clients with no recent calls so memory doesn't grow forever. The longest window used is 1 hour.
        for key in [k for k, v in self._hits.items() if not v or v[-1] <= now - 3600]:
            del self._hits[key]

    def reset(self) -> None:
        with self._lock:
            self._hits.clear()


limiter = SlidingWindowLimiter()


def client_ip(request: Request) -> str:
    """The caller's IP. Behind a reverse proxy (nginx, a load balancer) set TRUST_PROXY_HEADERS=true so the
    real visitor IP from X-Forwarded-For is used instead of the proxy's. Never enable it without a proxy:
    clients could then fake the header and dodge the limit."""
    if get_settings().trust_proxy_headers:
        forwarded = request.headers.get("x-forwarded-for", "")
        if forwarded:
            return forwarded.split(",")[0].strip()
        real_ip = request.headers.get("x-real-ip")
        if real_ip:
            return real_ip.strip()
    return request.client.host if request.client else "unknown"


def rate_limit(bucket: str, limit: int, window_seconds: int):
    """FastAPI dependency: at most `limit` calls per client IP per `window_seconds` for this bucket."""

    def dependency(request: Request) -> None:
        if not get_settings().rate_limit_enabled:
            return
        retry_after = limiter.hit(bucket, client_ip(request), limit, window_seconds)
        if retry_after:
            raise HTTPException(
                status.HTTP_429_TOO_MANY_REQUESTS,
                "Too many attempts. Please wait a moment and try again.",
                headers={"Retry-After": str(math.ceil(retry_after))},
            )

    return dependency
