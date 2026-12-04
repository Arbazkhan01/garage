"""Production safety: what a deployed API exposes and how it warns about risky settings."""
from app.config import Settings


def test_public_settings_only_public_keys(client, admin):
    from app.database import SessionLocal
    from app.models import Setting

    with SessionLocal() as db:
        db.merge(Setting(key="internal_note", value={"secret": "x"}))
        db.merge(Setting(key="due_reminders_run:2027-01-01", value=True))
        db.commit()
    data = client.get("/api/settings").json()
    assert "pickup_drop_prices" in data
    assert "internal_note" not in data and not any(k.startswith("due_reminders_run") for k in data)


def test_settings_repr_hides_secrets():
    s = Settings(jwt_secret="j" * 40, mysql_password="dbpass-123", smtp_password="mailpass-123",
                 razorpay_key_secret="rzpsecret-123", razorpay_webhook_secret="whsec-123")
    text = repr(s) + str(s)
    for secret in ("j" * 40, "dbpass-123", "mailpass-123", "rzpsecret-123", "whsec-123"):
        assert secret not in text


def test_api_docs_hidden_in_production():
    from app.main import docs_urls

    assert docs_urls(debug=False) == {"docs_url": None, "redoc_url": None, "openapi_url": None}
    assert docs_urls(debug=True)["docs_url"] == "/docs"


def test_production_warnings():
    from app.main import production_warnings

    risky = Settings(debug=False, jwt_secret="j" * 40, cors_origins="http://localhost:3000", smtp_host="", smtp_from="")
    text = " ".join(production_warnings(risky))
    assert "CORS_ORIGINS" in text and "SMTP" in text
    fine = Settings(debug=False, jwt_secret="j" * 40, cors_origins="https://caronmechanic.in",
                    smtp_host="smtp.example.com", smtp_from="Garage <a@b.c>", trust_proxy_headers=True)
    assert production_warnings(fine) == []


def _fresh_db():
    from sqlalchemy import create_engine
    from sqlalchemy.orm import sessionmaker
    from sqlalchemy.pool import StaticPool
    from app.models import Base

    engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    Base.metadata.create_all(engine)
    return sessionmaker(bind=engine)()


def test_production_setup_has_catalogue_and_owner_but_no_demo_data():
    from app import models as m
    from app.security import verify_password
    from scripts.setup_production import setup

    db = _fresh_db()
    counts = setup(db, owner_name="Garage Owner", owner_email="Owner@Example.com", owner_phone="+91 90000 00001",
                   owner_password="a-strong-pass-123")
    assert counts["services"] > 0 and db.query(m.CatalogService).count() > 0 and db.query(m.ServiceBay).count() > 0
    assert db.get(m.Setting, "brand_info") and db.get(m.Setting, "pickup_drop_prices")
    users = db.query(m.User).all()
    assert len(users) == 1 and users[0].role == "admin" and users[0].email == "owner@example.com"
    assert verify_password("a-strong-pass-123", users[0].password_hash)
    for model in (m.Booking, m.Invoice, m.Review, m.Coupon, m.Technician, m.InventoryPart, m.JobCard):
        assert db.query(model).count() == 0, model.__name__


def test_production_setup_is_safe_to_run_twice():
    from app import models as m
    from scripts.setup_production import setup

    db = _fresh_db()
    setup(db, owner_name="Owner", owner_email="o@example.com", owner_phone="9000000001", owner_password="a-strong-pass-123")
    services = db.query(m.CatalogService).count()
    second = setup(db, owner_name="Owner", owner_email="o@example.com", owner_phone="9000000001", owner_password="another-pass-456")
    assert db.query(m.CatalogService).count() == services and db.query(m.User).count() == 1
    assert second["owner"] == "exists"


def test_production_setup_rejects_weak_password():
    import pytest
    from scripts.setup_production import setup

    with pytest.raises(ValueError):
        setup(_fresh_db(), owner_name="Owner", owner_email="o@example.com", owner_phone="9000000001", owner_password="short")
