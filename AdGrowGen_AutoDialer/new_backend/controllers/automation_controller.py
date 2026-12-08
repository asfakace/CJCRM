from typing import Optional

from fastapi import HTTPException

from lib.db import db
from models.automation import AutomationRule, DispatchLog
from models.lead import Lead
from schemas.automation import RuleIn
from services.automation_engine import dispatch

ACTIVE_RULES = {"archived": {"$ne": True}}


async def list_rules() -> list[AutomationRule]:
    docs = await db.automation_rules.find(ACTIVE_RULES, {"_id": 0}).sort("created_at", 1).to_list(200)
    return [AutomationRule(**d) for d in docs]


async def _get(rule_id: str) -> AutomationRule:
    doc = await db.automation_rules.find_one({"id": rule_id, **ACTIVE_RULES}, {"_id": 0})
    if not doc:
        raise HTTPException(status_code=404, detail="Rule not found")
    return AutomationRule(**doc)


async def create_rule(data: RuleIn) -> AutomationRule:
    rule = AutomationRule(**data.model_dump())
    await db.automation_rules.insert_one(rule.model_dump())
    return rule


async def update_rule(rule_id: str, data: RuleIn) -> AutomationRule:
    await _get(rule_id)
    await db.automation_rules.update_one({"id": rule_id}, {"$set": data.model_dump()})
    return await _get(rule_id)


async def toggle_rule(rule_id: str, enabled: bool) -> AutomationRule:
    await _get(rule_id)
    await db.automation_rules.update_one({"id": rule_id}, {"$set": {"enabled": enabled}})
    return await _get(rule_id)


async def archive_rule(rule_id: str) -> dict:
    await _get(rule_id)
    await db.automation_rules.update_one({"id": rule_id}, {"$set": {"archived": True, "enabled": False}})
    return {"ok": True}


async def test_rule(rule_id: str, lead_id: Optional[str]) -> DispatchLog:
    rule = await _get(rule_id)
    doc = await db.leads.find_one({"id": lead_id}, {"_id": 0}) if lead_id else \
        await db.leads.find_one({}, {"_id": 0}, sort=[("created_at", -1)])
    if not doc:
        raise HTTPException(status_code=404, detail="Lead not found")
    return await dispatch(rule, Lead(**doc))


async def list_logs(limit: int = 60) -> list[DispatchLog]:
    docs = await db.dispatch_logs.find({}, {"_id": 0}).sort("created_at", -1).to_list(min(limit, 200))
    return [DispatchLog(**d) for d in docs]
