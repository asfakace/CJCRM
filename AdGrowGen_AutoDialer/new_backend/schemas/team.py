from typing import Optional

from pydantic import BaseModel, Field

from models.common import Role, UTCDatetime


class MemberOut(BaseModel):
    id: str
    name: str
    email: str
    role: Role
    phone: str
    active: bool
    created_at: UTCDatetime


class MemberCreate(BaseModel):
    name: str = Field(min_length=2, max_length=80)
    email: str = Field(pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
    role: Role
    phone: str = ""
    password: str = Field(default="Welcome@123", min_length=6)


class MemberUpdate(BaseModel):
    name: Optional[str] = Field(default=None, min_length=2, max_length=80)
    role: Optional[Role] = None
    phone: Optional[str] = None
    active: Optional[bool] = None
    password: Optional[str] = Field(default=None, min_length=6)
