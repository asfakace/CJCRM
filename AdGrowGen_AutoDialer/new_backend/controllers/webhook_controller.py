from fastapi import HTTPException
from fastapi.responses import PlainTextResponse

from controllers.lead_controller import ingest_lead
from lib.db import db
from schemas.lead import LeadCreate, WebhookAck, WebhookLeadIn

WEBHOOK_SOURCES = {"meta", "google", "linkedin", "website"}


def _check_source(source: str) -> None:
    if source not in WEBHOOK_SOURCES:
        raise HTTPException(status_code=404, detail="Unknown webhook source. Use meta, google, linkedin or website")


async def receive(source: str, data: WebhookLeadIn) -> WebhookAck:
    _check_source(source)
    result = await ingest_lead(LeadCreate(**data.model_dump(), source=source, status="new"))
    return WebhookAck(ok=True, source=source, lead_id=result.lead.id,
                      automations_triggered=sum(1 for d in result.dispatches if d.status == "sent"))


async def verify(source: str, mode: str | None, token: str | None, challenge: str | None) -> PlainTextResponse:
    """Meta-style subscription handshake: echo hub.challenge when hub.verify_token matches."""
    _check_source(source)
    acc = await db.ad_accounts.find_one({"id": source}, {"_id": 0, "verify_token": 1})
    if mode == "subscribe" and acc and token == acc.get("verify_token") and challenge:
        return PlainTextResponse(challenge)
    raise HTTPException(status_code=403, detail="Verification failed")
