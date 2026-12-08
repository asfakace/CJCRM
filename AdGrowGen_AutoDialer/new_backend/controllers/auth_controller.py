from fastapi import HTTPException, Request, Response

from lib.db import db
from models.user import User
from schemas.auth import AuthUser, LoginIn
from services.security import clear_session_cookie, create_token, set_session_cookie, verify_password


def to_auth_user(user: User) -> AuthUser:
    return AuthUser(id=user.id, name=user.name, email=user.email, role=user.role)


async def login(data: LoginIn, request: Request, response: Response) -> AuthUser:
    doc = await db.users.find_one({"email": data.email.strip().lower()}, {"_id": 0})
    if not doc or not verify_password(data.password, doc["password_hash"]):
        raise HTTPException(status_code=401, detail="Invalid email or password")
    user = User(**doc)
    if not user.active:
        raise HTTPException(status_code=403, detail="This account has been deactivated")
    set_session_cookie(response, request, create_token(user))
    return to_auth_user(user)


def logout(response: Response) -> dict:
    clear_session_cookie(response)
    return {"ok": True}
