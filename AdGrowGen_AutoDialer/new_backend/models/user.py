from pydantic import BaseModel, Field

from models.common import Role, UTCDatetime, new_id, utcnow


class User(BaseModel):
    """`users` collection document."""
    id: str = Field(default_factory=new_id)
    name: str
    email: str
    role: Role
    phone: str = ""
    active: bool = True
    password_hash: str
    created_at: UTCDatetime = Field(default_factory=utcnow)
