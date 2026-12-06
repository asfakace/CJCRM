from bson import ObjectId
from fastapi import HTTPException, status
from app.database.mongo import get_db
from app.core.security import hash_password, verify_password, create_access_token

async def register_user(payload):
    db = get_db()
    email = payload.email.lower()
    if await db.users.find_one({"email": email}):
        raise HTTPException(status_code=409, detail="Email is already registered")
    doc = {"name": payload.name.strip(), "email": email, "password_hash": hash_password(payload.password)}
    result = await db.users.insert_one(doc)
    user = {"id": str(result.inserted_id), "name": doc["name"], "email": email}
    return {"access_token": create_access_token(user["id"]), "token_type": "bearer", "user": user}

async def login_user(payload):
    db = get_db()
    user_doc = await db.users.find_one({"email": payload.email.lower()})
    if not user_doc or not verify_password(payload.password, user_doc["password_hash"]):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid email or password")
    user = {"id": str(user_doc["_id"]), "name": user_doc["name"], "email": user_doc["email"]}
    return {"access_token": create_access_token(user["id"]), "token_type": "bearer", "user": user}
