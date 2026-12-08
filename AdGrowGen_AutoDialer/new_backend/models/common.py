"""Shared model helpers: ids, aware-UTC datetimes, Indian phone normalisation."""

import re
import uuid
from datetime import datetime, timezone
from typing import Annotated, Literal

from pydantic import AfterValidator


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


def new_id() -> str:
    return str(uuid.uuid4())


def _aware(d: datetime) -> datetime:
    # motor hands back naive datetimes; treat them as UTC so JSON carries the offset
    return d.replace(tzinfo=timezone.utc) if d.tzinfo is None else d.astimezone(timezone.utc)


UTCDatetime = Annotated[datetime, AfterValidator(_aware)]

LeadSource = Literal["meta", "google", "linkedin", "website", "manual"]
WebhookSource = Literal["meta", "google", "linkedin", "website"]
LeadStatus = Literal["new", "contacted", "qualified", "won", "lost"]
Disposition = Literal["interested", "callback", "no_answer", "won"]
Role = Literal["admin", "sales", "support"]
AdPlatform = Literal["meta", "google", "linkedin"]


def normalize_in_phone(raw: str) -> str:
    """'9876543210' / '+91-98765 43210' -> '+91 98765 43210'. Raises ValueError if invalid."""
    digits = re.sub(r"\D", "", raw or "")
    if len(digits) == 12 and digits.startswith("91"):
        digits = digits[2:]
    elif len(digits) == 11 and digits.startswith("0"):
        digits = digits[1:]
    if len(digits) != 10:
        raise ValueError("Enter a valid 10-digit Indian mobile number")
    return f"+91 {digits[:5]} {digits[5:]}"
