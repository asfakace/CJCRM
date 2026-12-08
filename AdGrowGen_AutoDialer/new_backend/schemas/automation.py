from typing import Optional

from pydantic import BaseModel, Field

from models.automation import Channel
from models.common import LeadSource


class RuleIn(BaseModel):
    name: str = Field(min_length=3, max_length=80)
    channel: Channel
    sources: list[LeadSource] = Field(default_factory=list)
    subject: str = Field(default="", max_length=200)
    template: str = Field(min_length=5, max_length=1500)
    enabled: bool = True


class RuleToggleIn(BaseModel):
    enabled: bool


class RuleTestIn(BaseModel):
    lead_id: Optional[str] = None
