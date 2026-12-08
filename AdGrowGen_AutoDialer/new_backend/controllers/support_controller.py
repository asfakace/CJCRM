from typing import Optional

from fastapi import HTTPException
from fastapi.responses import StreamingResponse

from lib.db import db
from models.common import utcnow
from models.support import Ticket, VoiceAgentSettings
from schemas.support import AgentChatIn, TicketCreate, TicketUpdate, VoiceAgentIn
from services.voice_agent import stream_reply


async def list_tickets(status: Optional[str] = None) -> list[Ticket]:
    query = {"status": status} if status else {}
    docs = await db.tickets.find(query, {"_id": 0}).sort("created_at", -1).to_list(1000)
    return [Ticket(**d) for d in docs]


async def create_ticket(data: TicketCreate) -> Ticket:
    total = await db.tickets.count_documents({})
    ticket = Ticket(number=f"TKT-{1001 + total}", **data.model_dump())
    await db.tickets.insert_one(ticket.model_dump())
    return ticket


async def update_ticket(ticket_id: str, data: TicketUpdate) -> Ticket:
    changes = {**data.model_dump(exclude_unset=True), "updated_at": utcnow()}
    res = await db.tickets.update_one({"id": ticket_id}, {"$set": changes})
    if res.matched_count == 0:
        raise HTTPException(status_code=404, detail="Ticket not found")
    return Ticket(**await db.tickets.find_one({"id": ticket_id}, {"_id": 0}))


async def get_agent() -> VoiceAgentSettings:
    doc = await db.settings.find_one({"key": "voice_agent"}, {"_id": 0, "key": 0})
    return VoiceAgentSettings(**doc) if doc else VoiceAgentSettings()


async def update_agent(data: VoiceAgentIn) -> VoiceAgentSettings:
    await db.settings.update_one({"key": "voice_agent"}, {"$set": {**data.model_dump(), "updated_at": utcnow()}}, upsert=True)
    return await get_agent()


async def agent_chat(data: AgentChatIn) -> StreamingResponse:
    cfg = await get_agent()
    if not cfg.enabled:
        raise HTTPException(status_code=409, detail="Turn the AI voice agent on to test it")
    return StreamingResponse(stream_reply(cfg, data.session_id, data.message), media_type="text/event-stream",
                             headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"})
