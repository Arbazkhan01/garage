from datetime import datetime
from typing import Any, Iterable

from sqlalchemy import inspect as sa_inspect

_HIDDEN = {"password_hash", "token_version", "share_token"}


def to_camel(name: str) -> str:
    head, *rest = name.split("_")
    return head + "".join(p.title() for p in rest)


def to_snake(name: str) -> str:
    out = []
    for ch in name:
        if ch.isupper():
            out.append("_")
            out.append(ch.lower())
        else:
            out.append(ch)
    return "".join(out)


def iso(dt: datetime | None) -> str | None:
    if dt is None:
        return None
    return dt.isoformat(timespec="milliseconds") + "Z" if dt.tzinfo is None else dt.isoformat()


def parse_dt(value: Any) -> datetime | None:
    """Parse the ISO strings coming from the frontend seed data into naive UTC datetimes."""
    if value is None or isinstance(value, datetime):
        return value
    try:
        dt = datetime.fromisoformat(str(value).replace("Z", "+00:00"))
    except ValueError:
        return None
    if dt.tzinfo is not None:
        from datetime import timezone

        dt = dt.astimezone(timezone.utc).replace(tzinfo=None)
    return dt


def serialize(obj: Any) -> dict[str, Any]:
    """ORM row -> camelCase dict matching frontend/src/types.ts. None values are omitted
    (the frontend models them as optional/undefined)."""
    data: dict[str, Any] = {}
    for col in sa_inspect(obj).mapper.column_attrs:
        if col.key in _HIDDEN:
            continue
        value = getattr(obj, col.key)
        if value is None:
            continue
        if isinstance(value, datetime):
            value = iso(value)
        data[to_camel(col.key)] = value
    return data


def serialize_many(rows: Iterable[Any]) -> list[dict[str, Any]]:
    return [serialize(r) for r in rows]


def apply_updates(obj: Any, updates: dict[str, Any], allowed: set[str] | None = None) -> None:
    """Set camelCase keys on an ORM object (only existing columns, optionally whitelisted)."""
    cols = {c.key for c in sa_inspect(obj).mapper.column_attrs}
    for key, value in updates.items():
        attr = to_snake(key)
        if attr in cols and attr != "id" and (allowed is None or attr in allowed):
            setattr(obj, attr, value)
