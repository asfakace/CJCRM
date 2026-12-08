from typing import Optional

from pydantic import BaseModel, Field

from models.common import AdPlatform, UTCDatetime


class AdAccountOut(BaseModel):
    id: AdPlatform
    platform: AdPlatform
    label: str
    connected: bool
    app_id: str
    account_id: str
    access_token_masked: str
    verify_token: str
    webhook_path: str
    connected_at: Optional[UTCDatetime] = None
    monthly_spend: float
    leads_synced: int


class AdConfigIn(BaseModel):
    app_id: str = Field(min_length=2, max_length=120)
    account_id: str = Field(min_length=2, max_length=120)
    access_token: str = Field(default="", max_length=2000)  # blank keeps the saved token


class CampaignCreate(BaseModel):
    title: str = Field(min_length=3, max_length=120)
    copy_text: str = Field(min_length=10, max_length=1200)
    image_url: str = ""
    cta: str = "Learn More"
    daily_budget: float = Field(default=1000, ge=100)
    platforms: list[AdPlatform] = Field(min_length=1)
