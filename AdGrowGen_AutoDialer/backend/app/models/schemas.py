from pydantic import BaseModel, EmailStr, Field, ConfigDict
from typing import Literal

class UserCreate(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)

class UserLogin(BaseModel):
    email: EmailStr
    password: str

class UserPublic(BaseModel):
    id: str
    name: str
    email: EmailStr

class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserPublic

class ContactInput(BaseModel):
    name: str = Field(min_length=1, max_length=200)
    phone: str = Field(min_length=3, max_length=40)
    result: Literal["Interested", "Not Interested", "Not Answered", "Busy", "Call Back", "Wrong Number", ""] = ""
    notes: str = Field(default="", max_length=3000)

class ContactPatch(BaseModel):
    result: Literal["Interested", "Not Interested", "Not Answered", "Busy", "Call Back", "Wrong Number", ""] | None = None
    notes: str | None = Field(default=None, max_length=3000)

class ContactPublic(BaseModel):
    id: str
    name: str
    phone: str
    result: str = ""
    notes: str = ""
    model_config = ConfigDict(from_attributes=True)
