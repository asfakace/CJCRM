from typing import Literal, Optional

from pydantic import BaseModel, Field

from models.common import AdPlatform, UTCDatetime, new_id, utcnow


class AdAccount(BaseModel):
    """`ad_accounts` collection document; id == platform key."""
    id: AdPlatform
    platform: AdPlatform
    label: str
    connected: bool = False
    app_id: str = ""
    account_id: str = ""
    access_token: str = ""
    verify_token: str = Field(default_factory=lambda: new_id().replace("-", "")[:20])
    connected_at: Optional[UTCDatetime] = None
    monthly_spend: float = 0
    leads_synced: int = 0


class CampaignDelivery(BaseModel):
    platform: AdPlatform
    external_id: str
    status: Literal["live", "paused"] = "live"


class Campaign(BaseModel):
    """`campaigns` collection document (publishing is simulated)."""
    id: str = Field(default_factory=new_id)
    title: str
    copy_text: str
    image_url: str = ""
    cta: str = "Learn More"
    daily_budget: float = 0
    platforms: list[AdPlatform]
    deliveries: list[CampaignDelivery] = Field(default_factory=list)
    status: Literal["active", "paused"] = "active"
    impressions: int = 0
    clicks: int = 0
    leads: int = 0
    created_by: str = ""
    created_at: UTCDatetime = Field(default_factory=utcnow)
