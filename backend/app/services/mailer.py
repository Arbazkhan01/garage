"""Outgoing email over SMTP (standard library only). Switched on when SMTP_HOST and SMTP_FROM are set."""
import logging
import smtplib
import ssl
from email.message import EmailMessage

from ..config import get_settings

logger = logging.getLogger("uvicorn.error")


def enabled() -> bool:
    s = get_settings()
    return bool(s.smtp_host and s.smtp_from)


def send(to: str, subject: str, body: str) -> bool:
    """Sends a plain-text email. Returns False (and logs) instead of raising, so callers in background tasks stay quiet."""
    s = get_settings()
    msg = EmailMessage()
    msg["From"], msg["To"], msg["Subject"] = s.smtp_from, to, subject
    msg.set_content(body)
    try:
        context = ssl.create_default_context()
        if s.smtp_port == 465:
            server = smtplib.SMTP_SSL(s.smtp_host, s.smtp_port, context=context, timeout=20)
        else:
            server = smtplib.SMTP(s.smtp_host, s.smtp_port, timeout=20)
            if s.smtp_starttls:
                server.starttls(context=context)
        with server:
            if s.smtp_user:
                server.login(s.smtp_user, s.smtp_password)
            server.send_message(msg)
        return True
    except (OSError, smtplib.SMTPException) as exc:
        logger.error("Could not send email to %s: %s", to, exc)
        return False
