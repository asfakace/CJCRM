import re
from datetime import datetime, timedelta, timezone
from typing import Optional

from fastapi import HTTPException

from lib.db import db
from models.calling import CallLog
from models.common import utcnow
from models.lead import Lead, LeadNote
from models.user import User
from schemas.calling import CallingStats, DialDispatchIn, DialDispatchOut, DispositionIn, QueueOut

ACTIVE = ["new", "contacted", "qualified"]
STATUS_FOR = {"interested": "qualified", "callback": "contacted", "no_answer": "contacted", "won": "won"}
LABELS = {"interested": "Interested", "callback": "Callback Scheduled", "no_answer": "No Answer", "won": "Deal Won"}


def _start_of_today() -> datetime:
    now = utcnow()
    return datetime(now.year, now.month, now.day, tzinfo=timezone.utc)


async def get_queue() -> QueueOut:
    now = utcnow()
    due_q = {"status": {"$in": ACTIVE}, "$or": [{"next_follow_up": None}, {"next_follow_up": {"$lte": now}}]}
    due = [Lead(**d) for d in await db.leads.find(due_q, {"_id": 0}).sort("created_at", -1).to_list(500)]
    # Due callbacks first, then freshest leads (speed-to-lead).
    queue = [lead for lead in due if lead.next_follow_up] + [lead for lead in due if not lead.next_follow_up]
    cb_q = {"status": {"$in": ACTIVE}, "next_follow_up": {"$gt": now}}
    callbacks = [Lead(**d) for d in await db.leads.find(cb_q, {"_id": 0}).sort("next_follow_up", 1).to_list(200)]
    recent = [CallLog(**d) for d in await db.calls.find({}, {"_id": 0}).sort("created_at", -1).to_list(10)]
    today = {"created_at": {"$gte": _start_of_today()}}
    won_today = [CallLog(**d) for d in await db.calls.find({**today, "disposition": "won"}, {"_id": 0}).to_list(500)]
    stats = CallingStats(
        calls_today=await db.calls.count_documents(today),
        won_today=len(won_today),
        won_value_today=sum(c.deal_value for c in won_today),
        queue_size=len(queue),
    )
    return QueueOut(queue=queue, callbacks=callbacks, recent_calls=recent, stats=stats)


async def submit_disposition(data: DispositionIn, user: User) -> CallLog:
    doc = await db.leads.find_one({"id": data.lead_id}, {"_id": 0})
    if not doc:
        raise HTTPException(status_code=404, detail="Lead not found")
    lead = Lead(**doc)
    now = utcnow()
    if data.disposition == "won" and not (data.deal_value and data.deal_value > 0):
        raise HTTPException(status_code=422, detail="Deal value (₹) is required for Deal Won")
    if data.disposition == "callback" and not data.follow_up_at:
        raise HTTPException(status_code=422, detail="Pick a follow-up date & time for the callback")
    if data.follow_up_at and data.follow_up_at <= now:
        raise HTTPException(status_code=422, detail="Follow-up time must be in the future")

    follow_up = data.follow_up_at
    if data.disposition == "no_answer" and not follow_up:
        follow_up = now + timedelta(hours=2)  # auto-retry unanswered leads
    if data.disposition == "won":
        follow_up = None

    log = CallLog(
        lead_id=lead.id, lead_name=lead.name, lead_phone=lead.phone, agent_id=user.id, agent_name=user.name,
        disposition=data.disposition, notes=data.notes.strip(), deal_value=(data.deal_value or 0) if data.disposition == "won" else 0,
        follow_up_at=follow_up, duration_sec=data.duration_sec,
    )
    note_text = f"[{LABELS[data.disposition]}] " + (data.notes.strip() or "No notes")
    changes = {
        "status": STATUS_FOR[data.disposition], "last_disposition": data.disposition, "next_follow_up": follow_up,
        "updated_at": now, "assigned_to": lead.assigned_to or user.name,
    }
    if data.disposition == "won":
        changes["deal_value"] = data.deal_value
    await db.leads.update_one({"id": lead.id}, {
        "$set": changes, "$inc": {"call_count": 1},
        "$push": {"notes": LeadNote(text=note_text, author=user.name).model_dump()},
    })
    await db.calls.insert_one(log.model_dump())
    return log


async def list_call_logs(limit: int = 50, disposition: Optional[str] = None) -> list[CallLog]:
    query = {"disposition": disposition} if disposition else {}
    docs = await db.calls.find(query, {"_id": 0}).sort("created_at", -1).to_list(min(limit, 200))
    return [CallLog(**d) for d in docs]


async def dispatch_dialer(data: DialDispatchIn, user: User) -> DialDispatchOut:
    """Assign and prepare the next due lead (or specified lead) for auto-dialer dispatch."""
    if data.lead_id:
        doc = await db.leads.find_one({"id": data.lead_id}, {"_id": 0})
        if not doc:
            raise HTTPException(status_code=404, detail="Lead not found")
        lead = Lead(**doc)
    else:
        q = await get_queue()
        if not q.queue:
            raise HTTPException(status_code=404, detail="No due leads remaining in the calling queue")
        lead = q.queue[0]

    if not lead.assigned_to:
        await db.leads.update_one({"id": lead.id}, {"$set": {"assigned_to": user.name, "updated_at": utcnow()}})
        lead.assigned_to = user.name

    tel_digits = re.sub(r"[^\d+]", "", lead.phone)
    return DialDispatchOut(
        ok=True,
        lead=lead,
        tel_uri=f"tel:{tel_digits}",
        dispatched_by=user.name,
        mode=data.mode,
    )
