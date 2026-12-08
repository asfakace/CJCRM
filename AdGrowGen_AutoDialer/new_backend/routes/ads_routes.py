from fastapi import APIRouter, Depends

from controllers import ads_controller
from models.ads import Campaign
from models.user import User
from schemas.ads import AdAccountOut, AdConfigIn, CampaignCreate
from services.security import ADMIN_ONLY, require_roles

router = APIRouter(prefix="/ads", tags=["ad-hub"])
admin = require_roles(*ADMIN_ONLY)


@router.get("/accounts", response_model=list[AdAccountOut])
async def accounts(_: User = Depends(admin)):
    return await ads_controller.list_accounts()


@router.put("/accounts/{platform}", response_model=AdAccountOut)
async def configure(platform: str, data: AdConfigIn, _: User = Depends(admin)):
    return await ads_controller.configure(platform, data)


@router.post("/accounts/{platform}/disconnect", response_model=AdAccountOut)
async def disconnect(platform: str, _: User = Depends(admin)):
    return await ads_controller.disconnect(platform)


@router.get("/campaigns", response_model=list[Campaign])
async def campaigns(_: User = Depends(admin)):
    return await ads_controller.list_campaigns()


@router.post("/campaigns", response_model=Campaign, status_code=201)
async def publish(data: CampaignCreate, user: User = Depends(admin)):
    return await ads_controller.publish_campaign(data, user)


@router.post("/campaigns/{campaign_id}/toggle", response_model=Campaign)
async def toggle(campaign_id: str, _: User = Depends(admin)):
    return await ads_controller.toggle_campaign(campaign_id)
