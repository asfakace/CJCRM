from pydantic import BaseModel

from models.common import Role


class LoginIn(BaseModel):
    email: str
    password: str


class AuthUser(BaseModel):
    id: str
    name: str
    email: str
    role: Role
