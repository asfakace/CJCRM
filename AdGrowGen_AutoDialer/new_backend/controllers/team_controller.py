from fastapi import HTTPException

from lib.db import db
from models.common import normalize_in_phone
from models.user import User
from schemas.team import MemberCreate, MemberOut, MemberUpdate
from services.security import hash_password


def to_out(user: User) -> MemberOut:
    return MemberOut(**user.model_dump(exclude={"password_hash"}))


def _phone(raw: str) -> str:
    if not raw.strip():
        return ""
    try:
        return normalize_in_phone(raw)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc))


async def list_members() -> list[MemberOut]:
    docs = await db.users.find({}, {"_id": 0}).sort("created_at", 1).to_list(500)
    return [to_out(User(**d)) for d in docs]


async def create_member(data: MemberCreate) -> MemberOut:
    email = data.email.strip().lower()
    if await db.users.find_one({"email": email}):
        raise HTTPException(status_code=409, detail="A member with this email already exists")
    user = User(name=data.name.strip(), email=email, role=data.role, phone=_phone(data.phone),
                password_hash=hash_password(data.password))
    await db.users.insert_one(user.model_dump())
    return to_out(user)


async def update_member(member_id: str, data: MemberUpdate, actor: User) -> MemberOut:
    doc = await db.users.find_one({"id": member_id}, {"_id": 0})
    if not doc:
        raise HTTPException(status_code=404, detail="Member not found")
    target = User(**doc)
    changes = data.model_dump(exclude_unset=True, exclude={"password"})
    if "phone" in changes and changes["phone"] is not None:
        changes["phone"] = _phone(changes["phone"])
    losing_admin = target.role == "admin" and (
        (changes.get("role") not in (None, "admin")) or changes.get("active") is False)
    if losing_admin:
        if target.id == actor.id:
            raise HTTPException(status_code=409, detail="You can't remove your own admin access")
        if await db.users.count_documents({"role": "admin", "active": True}) <= 1:
            raise HTTPException(status_code=409, detail="Keep at least one active admin")
    if data.password:
        changes["password_hash"] = hash_password(data.password)
    changes = {k: v for k, v in changes.items() if v is not None}
    if changes:
        await db.users.update_one({"id": member_id}, {"$set": changes})
    return to_out(User(**await db.users.find_one({"id": member_id}, {"_id": 0})))
