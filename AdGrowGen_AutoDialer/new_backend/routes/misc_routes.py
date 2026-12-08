from typing import Optional

from fastapi import APIRouter, Depends, Query

from controllers import dashboard_controller, webhook_controller
from models.user import User
from schemas.dashboard import DashboardOut
from schemas.lead import WebhookAck, WebhookLeadIn
from services.security import ALL, require_roles

dashboard_router = APIRouter(prefix="/dashboard", tags=["dashboard"])


@dashboard_router.get("", response_model=DashboardOut)
async def overview(_: User = Depends(require_roles(*ALL))):
    return await dashboard_controller.overview()


# Public lead receivers: /api/v1/webhooks/{source}
webhook_router = APIRouter(prefix="/v1/webhooks", tags=["webhooks"])


@webhook_router.post("/{source}", response_model=WebhookAck, status_code=201)
async def receive(source: str, data: WebhookLeadIn):
    return await webhook_controller.receive(source, data)


@webhook_router.get("/{source}")
async def verify(source: str, mode: Optional[str] = Query(None, alias="hub.mode"),
                 token: Optional[str] = Query(None, alias="hub.verify_token"),
                 challenge: Optional[str] = Query(None, alias="hub.challenge")):
    return await webhook_controller.verify(source, mode, token, challenge)
