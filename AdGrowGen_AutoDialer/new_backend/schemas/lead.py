from typing import Optional

from pydantic import BaseModel, Field, field_validator

from models.automation import DispatchLog
from models.common import LeadSource, LeadStatus, WebhookSource, normalize_in_phone
from models.lead import Lead


class LeadCreate(BaseModel):
    name: str = Field(min_length=2, max_length=80)
    phone: str
    email: str = ""
    source: LeadSource = "manual"
    requirement: str = ""
    status: LeadStatus = "new"
    city: str = ""
    campaign: str = ""

    @field_validator("phone")
    @classmethod
    def _phone(cls, v: str) -> str:
        return normalize_in_phone(v)


class LeadUpdate(BaseModel):
    name: Optional[str] = Field(default=None, min_length=2, max_length=80)
    phone: Optional[str] = None
    email: Optional[str] = None
    requirement: Optional[str] = None
    status: Optional[LeadStatus] = None
    deal_value: Optional[float] = Field(default=None, ge=0)
    city: Optional[str] = None
    assigned_to: Optional[str] = None

    @field_validator("phone")
    @classmethod
    def _phone(cls, v: Optional[str]) -> Optional[str]:
        return normalize_in_phone(v) if v is not None else v


class NoteCreate(BaseModel):
    text: str = Field(min_length=1, max_length=2000)


class LeadIntakeResult(BaseModel):
    lead: Lead
    dispatches: list[DispatchLog]


class WebhookLeadIn(BaseModel):
    name: str = Field(min_length=2, max_length=80)
    phone: str
    email: str = ""
    requirement: str = ""
    city: str = ""
    campaign: str = ""

    @field_validator("phone")
    @classmethod
    def _phone(cls, v: str) -> str:
        return normalize_in_phone(v)


class WebhookAck(BaseModel):
    ok: bool
    source: WebhookSource
    lead_id: str
    automations_triggered: int


class LeadImportItem(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    phone: str
    email: str = ""
    source: LeadSource = "manual"
    requirement: str = ""
    city: str = ""
    campaign: str = ""


class LeadImportIn(BaseModel):
    leads: list[LeadImportItem] = Field(min_length=1, max_length=2000)
    trigger_automations: bool = False


class LeadImportResult(BaseModel):
    imported: int
    skipped: int
    errors: list[str] = Field(default_factory=list)
    leads: list[Lead] = Field(default_factory=list)
