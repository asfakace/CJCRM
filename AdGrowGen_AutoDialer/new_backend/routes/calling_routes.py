from typing import Optional

from fastapi import APIRouter, Depends

from controllers import calling_controller
from models.calling import CallLog
from models.common import Disposition
from models.user import User
from schemas.calling import DialDispatchIn, DialDispatchOut, DispositionIn, QueueOut
from services.security import CALLING_ROLES, require_roles

router = APIRouter(prefix="/calling", tags=["calling"])
caller = require_roles(*CALLING_ROLES)


@router.get("/queue", response_model=QueueOut)
async def queue(_: User = Depends(caller)):
    return await calling_controller.get_queue()


@router.get("/logs", response_model=list[CallLog])
async def logs(limit: int = 50, disposition: Optional[Disposition] = None, _: User = Depends(caller)):
    return await calling_controller.list_call_logs(limit, disposition)


@router.post("/dispatch", response_model=DialDispatchOut)
async def dispatch(data: DialDispatchIn, user: User = Depends(caller)):
    return await calling_controller.dispatch_dialer(data, user)


@router.post("/dispositions", response_model=CallLog, status_code=201)
async def disposition(data: DispositionIn, user: User = Depends(caller)):
    return await calling_controller.submit_disposition(data, user)
