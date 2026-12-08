from typing import Literal

from pydantic import BaseModel, Field

from models.common import LeadSource, UTCDatetime, new_id, utcnow

Channel = Literal["whatsapp", "email"]


class AutomationRule(BaseModel):
    """`automation_rules` document. Fires instantly when a new lead is ingested."""
    id: str = Field(default_factory=new_id)
    name: str
    channel: Channel
    trigger: Literal["new_lead"] = "new_lead"
    sources: list[LeadSource] = Field(default_factory=list)  # empty == every source
    subject: str = ""
    template: str
    enabled: bool = True
    sent_count: int = 0
    archived: bool = False  # soft delete
    created_at: UTCDatetime = Field(default_factory=utcnow)


class DispatchLog(BaseModel):
    """`dispatch_logs` document — simulated WhatsApp/email send."""
    id: str = Field(default_factory=new_id)
    rule_id: str
    rule_name: str
    channel: Channel
    lead_id: str
    lead_name: str
    recipient: str
    message: str
    status: Literal["sent", "skipped"] = "sent"
    detail: str = ""
    created_at: UTCDatetime = Field(default_factory=utcnow)
