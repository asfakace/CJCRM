"""Auth service: bcrypt hashing, JWT issue/verify, and the RBAC FastAPI dependencies."""

import os
from datetime import timedelta

import bcrypt
import jwt
from fastapi import Depends, HTTPException, Request, Response

from lib.db import db
from models.common import Role, utcnow
from models.user import User

COOKIE_NAME = "agg_session"
ALGORITHM = "HS256"
TOKEN_TTL_HOURS = 12


def _secret() -> str:
    return os.environ["JWT_SECRET"]


def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode(), bcrypt.gensalt()).decode()


def verify_password(password: str, password_hash: str) -> bool:
    try:
        return bcrypt.checkpw(password.encode(), password_hash.encode())
    except ValueError:
        return False


def create_token(user: User) -> str:
    payload = {"sub": user.id, "role": user.role, "exp": utcnow() + timedelta(hours=TOKEN_TTL_HOURS)}
    return jwt.encode(payload, _secret(), algorithm=ALGORITHM)


def set_session_cookie(response: Response, request: Request, token: str) -> None:
    secure = request.headers.get("x-forwarded-proto", request.url.scheme) == "https"
    response.set_cookie(
        COOKIE_NAME, token, httponly=True, secure=secure, samesite="lax",
        max_age=TOKEN_TTL_HOURS * 3600, path="/",
    )


def clear_session_cookie(response: Response) -> None:
    response.delete_cookie(COOKIE_NAME, path="/")


async def get_current_user(request: Request) -> User:
    """JWT from the httpOnly cookie, or `Authorization: Bearer` for API clients.
    The role is always re-read from the database, never trusted from the token."""
    auth = request.headers.get("authorization", "")
    token = auth[7:] if auth.lower().startswith("bearer ") else request.cookies.get(COOKIE_NAME, "")
    if not token:
        raise HTTPException(status_code=401, detail="Not signed in")
    try:
        claims = jwt.decode(token, _secret(), algorithms=[ALGORITHM])
    except jwt.PyJWTError:
        raise HTTPException(status_code=401, detail="Session expired, please sign in again")
    doc = await db.users.find_one({"id": claims.get("sub")}, {"_id": 0})
    if not doc or not doc.get("active", True):
        raise HTTPException(status_code=401, detail="Account not found or disabled")
    return User(**doc)


def require_roles(*roles: Role):
    async def checker(user: User = Depends(get_current_user)) -> User:
        if user.role not in roles:
            raise HTTPException(status_code=403, detail="Your role does not have access to this module")
        return user
    return checker


# Module access matrix — mirrored by the frontend's sidebar config (lib/nav.ts).
ALL = ("admin", "sales", "support")
CRM_ROLES = ("admin", "sales")
CALLING_ROLES = ("admin", "sales")
SUPPORT_ROLES = ("admin", "sales", "support")
ADMIN_ONLY = ("admin",)
