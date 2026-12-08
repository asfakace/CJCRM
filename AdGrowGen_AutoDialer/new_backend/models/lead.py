from typing import Optional

from pydantic import BaseModel, Field

from models.common import Disposition, LeadSource, LeadStatus, UTCDatetime, new_id, utcnow


class LeadNote(BaseModel):
    id: str = Field(default_factory=new_id)
    text: str
    author: str
    created_at: UTCDatetime = Field(default_factory=utcnow)


class Lead(BaseModel):
    """`leads` collection document."""
    id: str = Field(default_factory=new_id)
    name: str
    phone: str
    email: str = ""
    source: LeadSource = "manual"
    requirement: str = ""
    status: LeadStatus = "new"
    deal_value: float = 0
    city: str = ""
    campaign: str = ""
    assigned_to: str = ""
    notes: list[LeadNote] = Field(default_factory=list)
    next_follow_up: Optional[UTCDatetime] = None
    last_disposition: Optional[Disposition] = None
    call_count: int = 0
    created_at: UTCDatetime = Field(default_factory=utcnow)
    updated_at: UTCDatetime = Field(default_factory=utcnow)
