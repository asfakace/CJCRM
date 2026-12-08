import csv
import io
import re
from typing import Optional

from fastapi import HTTPException
from fastapi.responses import StreamingResponse
from openpyxl import Workbook

from lib.db import db
from models.common import normalize_in_phone, utcnow
from models.lead import Lead, LeadNote
from models.user import User
from schemas.lead import LeadCreate, LeadImportIn, LeadImportResult, LeadIntakeResult, LeadUpdate, NoteCreate
from services.automation_engine import SOURCE_LABELS, run_for_new_lead


def _filters(status: Optional[str], source: Optional[str], q: Optional[str]) -> dict:
    query: dict = {}
    if status:
        query["status"] = status
    if source:
        query["source"] = source
    if q:
        rx = {"$regex": re.escape(q.strip()), "$options": "i"}
        query["$or"] = [{"name": rx}, {"phone": rx}, {"requirement": rx}, {"email": rx}, {"city": rx}]
    return query


async def list_leads(status: Optional[str] = None, source: Optional[str] = None, q: Optional[str] = None) -> list[Lead]:
    docs = await db.leads.find(_filters(status, source, q), {"_id": 0}).sort("created_at", -1).to_list(2000)
    return [Lead(**d) for d in docs]


async def get_lead(lead_id: str) -> Lead:
    doc = await db.leads.find_one({"id": lead_id}, {"_id": 0})
    if not doc:
        raise HTTPException(status_code=404, detail="Lead not found")
    return Lead(**doc)


async def ingest_lead(data: LeadCreate) -> LeadIntakeResult:
    """Single intake path for manual + webhook leads: save, then fire instant automations."""
    lead = Lead(**{**data.model_dump(), "email": data.email.strip().lower()})
    await db.leads.insert_one(lead.model_dump())
    if lead.source in ("meta", "google", "linkedin"):
        await db.ad_accounts.update_one({"id": lead.source}, {"$inc": {"leads_synced": 1}})
    dispatches = await run_for_new_lead(lead)
    return LeadIntakeResult(lead=lead, dispatches=dispatches)


async def import_leads(data: LeadImportIn) -> LeadImportResult:
    """Batch lead list ingestion with Indian phone normalization and duplicate protection."""
    existing_docs = await db.leads.find({}, {"_id": 0, "phone": 1}).to_list(10000)
    seen_phones = {d["phone"] for d in existing_docs if d.get("phone")}
    imported: list[Lead] = []
    skipped = 0
    errors: list[str] = []

    for idx, item in enumerate(data.leads, start=1):
        try:
            phone = normalize_in_phone(item.phone)
        except ValueError as exc:
            skipped += 1
            if len(errors) < 20:
                errors.append(f"Row {idx} ({item.name}): {exc}")
            continue
        if phone in seen_phones:
            skipped += 1
            continue
        seen_phones.add(phone)
        lead = Lead(
            name=item.name.strip()[:80] or "Unknown",
            phone=phone,
            email=item.email.strip().lower(),
            source=item.source,
            requirement=item.requirement.strip(),
            city=item.city.strip(),
            campaign=item.campaign.strip(),
        )
        imported.append(lead)

    if imported:
        await db.leads.insert_many([lead.model_dump() for lead in imported])
        for src in ("meta", "google", "linkedin"):
            cnt = sum(1 for lead in imported if lead.source == src)
            if cnt:
                await db.ad_accounts.update_one({"id": src}, {"$inc": {"leads_synced": cnt}})
        if data.trigger_automations:
            for lead in imported:
                await run_for_new_lead(lead)

    return LeadImportResult(imported=len(imported), skipped=skipped, errors=errors, leads=imported)


async def update_lead(lead_id: str, data: LeadUpdate) -> Lead:
    changes = data.model_dump(exclude_unset=True)
    if not changes:
        return await get_lead(lead_id)
    if changes.get("status") in ("won", "lost"):
        changes["next_follow_up"] = None
    changes["updated_at"] = utcnow()
    res = await db.leads.update_one({"id": lead_id}, {"$set": changes})
    if res.matched_count == 0:
        raise HTTPException(status_code=404, detail="Lead not found")
    return await get_lead(lead_id)


async def add_note(lead_id: str, data: NoteCreate, user: User) -> Lead:
    note = LeadNote(text=data.text.strip(), author=user.name)
    res = await db.leads.update_one({"id": lead_id}, {"$push": {"notes": note.model_dump()}, "$set": {"updated_at": utcnow()}})
    if res.matched_count == 0:
        raise HTTPException(status_code=404, detail="Lead not found")
    return await get_lead(lead_id)


EXPORT_COLUMNS = ["Name", "Phone", "Email", "Source", "Requirement", "Status", "Deal Value (INR)", "City", "Campaign", "Assigned To", "Created At"]
STATUS_LABELS = {"new": "New", "contacted": "Contacted", "qualified": "Qualified", "won": "Closed Won", "lost": "Lost"}


def _row(lead: Lead) -> list:
    return [lead.name, lead.phone, lead.email, SOURCE_LABELS.get(lead.source, lead.source), lead.requirement,
            STATUS_LABELS[lead.status], lead.deal_value, lead.city, lead.campaign, lead.assigned_to,
            lead.created_at.strftime("%Y-%m-%d %H:%M UTC")]


async def export_leads(fmt: str, status: Optional[str], source: Optional[str], q: Optional[str]) -> StreamingResponse:
    leads = await list_leads(status, source, q)
    stamp = utcnow().strftime("%Y%m%d")
    if fmt == "xlsx":
        wb = Workbook()
        ws = wb.active
        ws.title = "Leads"
        ws.append(EXPORT_COLUMNS)
        for lead in leads:
            ws.append(_row(lead))
        buf = io.BytesIO()
        wb.save(buf)
        buf.seek(0)
        return StreamingResponse(buf, media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                                 headers={"Content-Disposition": f'attachment; filename="adgrowgen-leads-{stamp}.xlsx"'})
    out = io.StringIO()
    writer = csv.writer(out)
    writer.writerow(EXPORT_COLUMNS)
    for lead in leads:
        writer.writerow(_row(lead))
    data = ("\ufeff" + out.getvalue()).encode("utf-8")  # BOM so Excel renders ₹ correctly
    return StreamingResponse(io.BytesIO(data), media_type="text/csv; charset=utf-8",
                             headers={"Content-Disposition": f'attachment; filename="adgrowgen-leads-{stamp}.csv"'})
