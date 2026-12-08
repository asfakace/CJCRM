from typing import Optional

from pydantic import BaseModel, Field

from models.calling import CallLog
from models.common import Disposition, UTCDatetime
from models.lead import Lead


class DispositionIn(BaseModel):
    lead_id: str
    disposition: Disposition
    notes: str = Field(default="", max_length=2000)
    deal_value: Optional[float] = Field(default=None, ge=0)
    follow_up_at: Optional[UTCDatetime] = None
    duration_sec: int = Field(default=0, ge=0)


class CallingStats(BaseModel):
    calls_today: int
    won_today: int
    won_value_today: float
    queue_size: int


class QueueOut(BaseModel):
    queue: list[Lead]
    callbacks: list[Lead]
    recent_calls: list[CallLog]
    stats: CallingStats


class DialDispatchIn(BaseModel):
    lead_id: Optional[str] = None
    mode: str = Field(default="auto", max_length=20)


class DialDispatchOut(BaseModel):
    ok: bool
    lead: Lead
    tel_uri: str
    dispatched_by: str
    mode: str
