from fastapi import APIRouter, Depends, Request, Response

from controllers import auth_controller
from models.user import User
from schemas.auth import AuthUser, LoginIn
from services.security import get_current_user

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/login", response_model=AuthUser)
async def login(data: LoginIn, request: Request, response: Response):
    return await auth_controller.login(data, request, response)


@router.post("/logout")
async def logout(response: Response):
    return auth_controller.logout(response)


@router.get("/me", response_model=AuthUser)
async def me(user: User = Depends(get_current_user)):
    return auth_controller.to_auth_user(user)
