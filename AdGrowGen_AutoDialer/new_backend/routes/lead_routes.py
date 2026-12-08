from typing import Literal, Optional

from fastapi import APIRouter, Depends

from controllers import lead_controller
from models.common import LeadSource, LeadStatus
from models.lead import Lead
from models.user import User
from schemas.lead import LeadCreate, LeadImportIn, LeadImportResult, LeadIntakeResult, LeadUpdate, NoteCreate
from services.security import CRM_ROLES, require_roles

router = APIRouter(prefix="/leads", tags=["crm"])
crm_user = require_roles(*CRM_ROLES)


@router.get("", response_model=list[Lead])
async def list_leads(status: Optional[LeadStatus] = None, source: Optional[LeadSource] = None,
                     q: Optional[str] = None, _: User = Depends(crm_user)):
    return await lead_controller.list_leads(status, source, q)


@router.get("/export")
async def export_leads(format: Literal["csv", "xlsx"] = "csv", status: Optional[LeadStatus] = None,
                       source: Optional[LeadSource] = None, q: Optional[str] = None, _: User = Depends(crm_user)):
    return await lead_controller.export_leads(format, status, source, q)


@router.post("", response_model=LeadIntakeResult, status_code=201)
async def create_lead(data: LeadCreate, _: User = Depends(crm_user)):
    return await lead_controller.ingest_lead(data)


@router.post("/import", response_model=LeadImportResult, status_code=201)
async def import_lead_list(data: LeadImportIn, _: User = Depends(crm_user)):
    return await lead_controller.import_leads(data)


@router.get("/{lead_id}", response_model=Lead)
async def get_lead(lead_id: str, _: User = Depends(crm_user)):
    return await lead_controller.get_lead(lead_id)


@router.patch("/{lead_id}", response_model=Lead)
async def update_lead(lead_id: str, data: LeadUpdate, _: User = Depends(crm_user)):
    return await lead_controller.update_lead(lead_id, data)


@router.post("/{lead_id}/notes", response_model=Lead)
async def add_note(lead_id: str, data: NoteCreate, user: User = Depends(crm_user)):
    return await lead_controller.add_note(lead_id, data, user)
