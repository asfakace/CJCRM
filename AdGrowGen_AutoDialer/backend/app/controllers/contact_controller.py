from fastapi import HTTPException
from app.models.schemas import ContactInput
from app.services import contact_service

async def get_contacts(user, q=""):
    return await contact_service.list_contacts(user["id"], q)

async def create_import(user, contacts: list[ContactInput]):
    return await contact_service.import_contacts(user["id"], contacts)

async def patch_contact(user, contact_id, payload):
    return await contact_service.update_contact(user["id"], contact_id, payload.model_dump(exclude_unset=True))

async def remove_contact(user, contact_id):
    return await contact_service.delete_contact(user["id"], contact_id)
