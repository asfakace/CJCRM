from typing import Optional

from fastapi import APIRouter, Depends

from controllers import support_controller
from models.support import Ticket, TicketStatus, VoiceAgentSettings
from models.user import User
from schemas.support import AgentChatIn, TicketCreate, TicketUpdate, VoiceAgentIn
from services.security import SUPPORT_ROLES, require_roles

router = APIRouter(prefix="/support", tags=["support"])
desk = require_roles(*SUPPORT_ROLES)


@router.get("/tickets", response_model=list[Ticket])
async def tickets(status: Optional[TicketStatus] = None, _: User = Depends(desk)):
    return await support_controller.list_tickets(status)


@router.post("/tickets", response_model=Ticket, status_code=201)
async def create_ticket(data: TicketCreate, _: User = Depends(desk)):
    return await support_controller.create_ticket(data)


@router.patch("/tickets/{ticket_id}", response_model=Ticket)
async def update_ticket(ticket_id: str, data: TicketUpdate, _: User = Depends(desk)):
    return await support_controller.update_ticket(ticket_id, data)


@router.get("/voice-agent", response_model=VoiceAgentSettings)
async def voice_agent(_: User = Depends(desk)):
    return await support_controller.get_agent()


@router.put("/voice-agent", response_model=VoiceAgentSettings)
async def update_voice_agent(data: VoiceAgentIn, _: User = Depends(desk)):
    return await support_controller.update_agent(data)


@router.post("/voice-agent/chat")
async def voice_agent_chat(data: AgentChatIn, _: User = Depends(desk)):
    return await support_controller.agent_chat(data)
