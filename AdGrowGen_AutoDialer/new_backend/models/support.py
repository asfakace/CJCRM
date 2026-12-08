from typing import Literal

from pydantic import BaseModel, Field

from models.common import UTCDatetime, new_id, utcnow

TicketStatus = Literal["open", "in_progress", "resolved"]
TicketPriority = Literal["low", "medium", "high"]
TicketChannel = Literal["voice", "whatsapp", "email", "web"]


class Ticket(BaseModel):
    """`tickets` collection document."""
    id: str = Field(default_factory=new_id)
    number: str
    subject: str
    customer_name: str
    customer_phone: str = ""
    description: str = ""
    channel: TicketChannel = "web"
    priority: TicketPriority = "medium"
    status: TicketStatus = "open"
    assignee: str = ""
    created_at: UTCDatetime = Field(default_factory=utcnow)
    updated_at: UTCDatetime = Field(default_factory=utcnow)


class VoiceAgentSettings(BaseModel):
    """Single `settings` document with key 'voice_agent'."""
    enabled: bool = True
    agent_name: str = "Aria"
    greeting: str = ""
    prompt: str = ""
    calls_handled: int = 0
    updated_at: UTCDatetime = Field(default_factory=utcnow)
