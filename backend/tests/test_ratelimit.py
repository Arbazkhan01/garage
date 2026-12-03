from app.ratelimit import SlidingWindowLimiter


def test_login_is_rate_limited(client):
    bad = {"identifier": "admin@torqx.com", "password": "wrong-password"}
    codes = [client.post("/api/auth/login", json=bad).status_code for _ in range(11)]
    assert codes[:10] == [401] * 10
    assert codes[10] == 429
    blocked = client.post("/api/auth/login", json={"identifier": "admin@torqx.com", "password": "password123"})
    assert blocked.status_code == 429  # even the right password waits until the window passes
    assert int(blocked.headers["Retry-After"]) >= 1


def test_forgot_password_is_rate_limited(client):
    codes = [client.post("/api/auth/forgot-password", json={"identifier": "nobody@example.com"}).status_code for _ in range(6)]
    assert codes == [200] * 5 + [429]


def test_limits_are_per_bucket(client):
    for _ in range(5):
        client.post("/api/auth/forgot-password", json={"identifier": "nobody@example.com"})
    # The forgot-password bucket is full, but login has its own counter.
    res = client.post("/api/auth/login", json={"identifier": "admin@torqx.com", "password": "password123"})
    assert res.status_code == 200


def test_sliding_window_expires(monkeypatch):
    now = [1000.0]
    monkeypatch.setattr("app.ratelimit.time.monotonic", lambda: now[0])
    lim = SlidingWindowLimiter()
    assert lim.hit("b", "1.2.3.4", 2, 60) == 0
    assert lim.hit("b", "1.2.3.4", 2, 60) == 0
    assert lim.hit("b", "1.2.3.4", 2, 60) > 0
    assert lim.hit("b", "5.6.7.8", 2, 60) == 0  # other IPs are unaffected
    now[0] += 61
    assert lim.hit("b", "1.2.3.4", 2, 60) == 0
