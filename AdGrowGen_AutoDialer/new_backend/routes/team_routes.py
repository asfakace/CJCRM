from fastapi import APIRouter, Depends

from controllers import team_controller
from models.user import User
from schemas.team import MemberCreate, MemberOut, MemberUpdate
from services.security import ADMIN_ONLY, require_roles

router = APIRouter(prefix="/team", tags=["administration"])
admin = require_roles(*ADMIN_ONLY)


@router.get("", response_model=list[MemberOut])
async def members(_: User = Depends(admin)):
    return await team_controller.list_members()


@router.post("", response_model=MemberOut, status_code=201)
async def create(data: MemberCreate, _: User = Depends(admin)):
    return await team_controller.create_member(data)


@router.patch("/{member_id}", response_model=MemberOut)
async def update(member_id: str, data: MemberUpdate, actor: User = Depends(admin)):
    return await team_controller.update_member(member_id, data, actor)
