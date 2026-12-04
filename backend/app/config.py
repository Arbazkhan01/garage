from functools import lru_cache

from typing import Optional

from pydantic import Field, field_validator, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict
from sqlalchemy.engine import URL


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    # Database: set the MYSQL_* parts below, or a full DATABASE_URL (which wins if both are set;
    # the tests use DATABASE_URL=sqlite:///...).
    database_url: str = Field(default="", repr=False)
    mysql_host: str = "localhost"
    mysql_port: int = 3306
    mysql_user: str = "root"
    mysql_password: str = Field(default="", repr=False)
    mysql_database: str = "caronmechanic"
    mysql_ssl: bool = False  # true for cloud MySQL that enforces TLS (e.g. Azure Database for MySQL)

    jwt_secret: str = Field(default="change-me-in-production", repr=False)
    jwt_algorithm: str = "HS256"
    access_token_expire_minutes: int = 60 * 24 * 7
    cors_origins: str = "http://localhost:3000,http://127.0.0.1:3000,http://localhost:3001,http://127.0.0.1:3001"
    debug: bool = True

    # Rate limiting of login/register/password reset/guest booking/tracking (see app/ratelimit.py).
    rate_limit_enabled: bool = True
    # true only when running behind a reverse proxy (nginx, load balancer) that sets X-Forwarded-For.
    trust_proxy_headers: bool = False

    # Customers paying invoices from the website (UPI claim + Razorpay). false = pay at handover only: cash/UPI
    # to the driver (recorded in the driver app) or at the counter (recorded by staff).
    online_payments: bool = False
    # Daily payment reminders (app/services/reminders.py): the job itself, and whether it emails customers.
    due_reminder_job: bool = True
    # None = on in production, off with DEBUG=true (a dev copy of the data must not email real customers).
    due_reminder_emails: Optional[bool] = None

    # Razorpay online payments: switched on only when both keys are set (and online_payments is true).
    razorpay_key_id: str = ""
    razorpay_key_secret: str = Field(default="", repr=False)
    razorpay_webhook_secret: str = Field(default="", repr=False)  # Dashboard > Webhooks; needed for payment.captured events

    # Outgoing email (password reset codes). Off until SMTP_HOST and SMTP_FROM are set; port 465 uses SSL,
    # any other port uses STARTTLS unless SMTP_STARTTLS=false.
    smtp_host: str = ""
    smtp_port: int = 587
    smtp_user: str = ""
    smtp_password: str = Field(default="", repr=False)
    smtp_from: str = ""  # e.g. "Car On Mechanic <no-reply@example.com>"
    smtp_starttls: bool = True

    @field_validator("due_reminder_emails", mode="before")
    @classmethod
    def _empty_is_default(cls, v):
        # `DUE_REMINDER_EMAILS=` (empty, as in .env.example) means "use the default", not an invalid boolean.
        return None if isinstance(v, str) and not v.strip() else v

    @model_validator(mode="after")
    def _build_database_url(self) -> "Settings":
        if not self.database_url:
            # URL.create escapes special characters in the password (@, :, /, # ...).
            self.database_url = URL.create(
                "mysql+pymysql",
                username=self.mysql_user,
                password=self.mysql_password or None,
                host=self.mysql_host,
                port=self.mysql_port,
                database=self.mysql_database,
                query={"charset": "utf8mb4"},
            ).render_as_string(hide_password=False)
        return self

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()


# Business constants (mirrors the frontend's hard-coded values)
GST_RATE = 0.18
GSTIN = "27AAACT2026Q1Z5"
SAC_CODE = "998714"
DEFAULT_LABOUR_RATE_PER_HOUR = 950
