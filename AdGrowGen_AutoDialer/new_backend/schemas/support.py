from typing import Optional

from pydantic import BaseModel, Field

from models.support import TicketChannel, TicketPriority, TicketStatus


class TicketCreate(BaseModel):
    subject: str = Field(min_length=3, max_length=160)
    customer_name: str = Field(min_length=2, max_length=80)
    customer_phone: str = ""
    description: str = Field(default="", max_length=3000)
    channel: TicketChannel = "web"
    priority: TicketPriority = "medium"


class TicketUpdate(BaseModel):
    status: Optional[TicketStatus] = None
    priority: Optional[TicketPriority] = None
    assignee: Optional[str] = None


class VoiceAgentIn(BaseModel):
    enabled: bool
    agent_name: str = Field(min_length=2, max_length=40)
    greeting: str = Field(default="", max_length=500)
    prompt: str = Field(min_length=10, max_length=8000)


class AgentChatIn(BaseModel):
    session_id: Optional[str] = None
    message: str = Field(min_length=1, max_length=1000)
