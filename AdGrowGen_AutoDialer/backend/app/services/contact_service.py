from bson import ObjectId
from fastapi import HTTPException
from app.database.mongo import get_db

def serialize(doc):
    return {"id": str(doc["_id"]), "name": doc["name"], "phone": doc["phone"], "result": doc.get("result", ""), "notes": doc.get("notes", "")}

async def list_contacts(user_id: str, q: str = ""):
    query = {"user_id": user_id}
    if q:
        query["$or"] = [{"name": {"$regex": q, "$options": "i"}}, {"phone": {"$regex": q, "$options": "i"}}]
    cursor = get_db().contacts.find(query).sort("_id", -1).limit(2000)
    return [serialize(doc) async for doc in cursor]

async def import_contacts(user_id: str, contacts: list):
    if len(contacts) > 5000:
        raise HTTPException(status_code=413, detail="Maximum 5000 contacts per import")
    docs = []
    for item in contacts:
        name, phone = item.name.strip(), item.phone.strip()
        if phone:
            docs.append({"user_id": user_id, "name": name or "Unknown", "phone": phone, "result": item.result, "notes": item.notes})
    if docs:
        await get_db().contacts.insert_many(docs)
    return {"imported": len(docs)}

async def update_contact(user_id: str, contact_id: str, changes: dict):
    if not ObjectId.is_valid(contact_id):
        raise HTTPException(status_code=400, detail="Invalid contact ID")
    changes = {k: v for k, v in changes.items() if v is not None}
    if not changes:
        raise HTTPException(status_code=400, detail="No changes supplied")
    result = await get_db().contacts.update_one({"_id": ObjectId(contact_id), "user_id": user_id}, {"$set": changes})
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Contact not found")
    doc = await get_db().contacts.find_one({"_id": ObjectId(contact_id), "user_id": user_id})
    return serialize(doc)

async def delete_contact(user_id: str, contact_id: str):
    if not ObjectId.is_valid(contact_id):
        raise HTTPException(status_code=400, detail="Invalid contact ID")
    result = await get_db().contacts.delete_one({"_id": ObjectId(contact_id), "user_id": user_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Contact not found")
    return {"deleted": True}
