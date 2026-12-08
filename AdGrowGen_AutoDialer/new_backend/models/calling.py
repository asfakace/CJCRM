from typing import Optional

from pydantic import BaseModel, Field

from models.common import Disposition, UTCDatetime, new_id, utcnow


class CallLog(BaseModel):
    """`calls` collection document — one per completed call disposition."""
    id: str = Field(default_factory=new_id)
    lead_id: str
    lead_name: str
    lead_phone: str = ""
    agent_id: str
    agent_name: str
    disposition: Disposition
    notes: str = ""
    deal_value: float = 0
    follow_up_at: Optional[UTCDatetime] = None
    duration_sec: int = 0
    created_at: UTCDatetime = Field(default_factory=utcnow)
