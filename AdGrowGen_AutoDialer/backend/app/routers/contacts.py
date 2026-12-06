from fastapi import APIRouter, Depends, Query
from fastapi.responses import StreamingResponse
from io import StringIO
import csv
from app.controllers.auth_controller import current_user
from app.controllers import contact_controller
from app.models.schemas import ContactInput, ContactPatch

router = APIRouter(prefix="/api/contacts", tags=["Contacts"], dependencies=[Depends(current_user)])

@router.get("")
async def list_contacts(q: str = Query(default="", max_length=100), user=Depends(current_user)):
    return await contact_controller.get_contacts(user, q)

@router.post("/import")
async def import_contacts(contacts: list[ContactInput], user=Depends(current_user)):
    return await contact_controller.create_import(user, contacts)

@router.patch("/{contact_id}")
async def update_contact(contact_id: str, payload: ContactPatch, user=Depends(current_user)):
    return await contact_controller.patch_contact(user, contact_id, payload)

@router.delete("/{contact_id}")
async def delete_contact(contact_id: str, user=Depends(current_user)):
    return await contact_controller.remove_contact(user, contact_id)

@router.get("/export")
async def export_contacts(user=Depends(current_user)):
    items = await contact_controller.get_contacts(user)
    output = StringIO()
    writer = csv.writer(output)
    writer.writerow(["Name", "Phone", "Result", "Notes"])
    for item in items:
        writer.writerow([item["name"], item["phone"], item["result"], item["notes"]])
    output.seek(0)
    return StreamingResponse(iter([output.getvalue()]), media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=AdGrowGen_Call_Results.csv"})
