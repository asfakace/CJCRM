"""Instant lead automation engine. Sending is SIMULATED: every dispatch is written to
`dispatch_logs` with status 'sent' (or 'skipped' when the lead lacks that channel)."""

import re

from lib.db import db
from models.automation import AutomationRule, DispatchLog
from models.lead import Lead

SOURCE_LABELS = {"meta": "Meta Ads", "google": "Google Ads", "linkedin": "LinkedIn Ads",
                 "website": "Website", "manual": "Manual entry"}


def render_template(template: str, lead: Lead) -> str:
    values = {
        "name": lead.name,
        "first_name": lead.name.split(" ")[0],
        "phone": lead.phone,
        "email": lead.email or "",
        "source": SOURCE_LABELS.get(lead.source, lead.source),
        "requirement": lead.requirement or "your requirement",
        "city": lead.city or "",
        "company": "AdGrowGen",
    }
    return re.sub(r"\{\{\s*(\w+)\s*\}\}", lambda m: values.get(m.group(1), m.group(0)), template)


def rule_matches(rule: AutomationRule, lead: Lead) -> bool:
    return rule.enabled and (not rule.sources or lead.source in rule.sources)


async def dispatch(rule: AutomationRule, lead: Lead) -> DispatchLog:
    body = render_template(rule.template, lead)
    if rule.channel == "email":
        subject = render_template(rule.subject or "Thanks for your enquiry", lead)
        message = f"Subject: {subject}\n\n{body}"
        recipient, ok = lead.email, bool(lead.email)
        detail = "Simulated email delivered" if ok else "Lead has no email address"
    else:
        message, recipient, ok = body, lead.phone, True
        detail = "Simulated WhatsApp message delivered"
    log = DispatchLog(
        rule_id=rule.id, rule_name=rule.name, channel=rule.channel, lead_id=lead.id,
        lead_name=lead.name, recipient=recipient or "-", message=message,
        status="sent" if ok else "skipped", detail=detail,
    )
    await db.dispatch_logs.insert_one(log.model_dump())
    if ok:
        await db.automation_rules.update_one({"id": rule.id}, {"$inc": {"sent_count": 1}})
    return log


async def run_for_new_lead(lead: Lead) -> list[DispatchLog]:
    """WhatsApp-first: WhatsApp rules dispatch before email rules."""
    docs = await db.automation_rules.find({"enabled": True, "archived": {"$ne": True}}, {"_id": 0}).to_list(200)
    rules = sorted((AutomationRule(**d) for d in docs), key=lambda r: (r.channel != "whatsapp", r.created_at))
    return [await dispatch(r, lead) for r in rules if rule_matches(r, lead)]
