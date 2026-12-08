import random

from fastapi import HTTPException

from lib.db import db
from models.ads import AdAccount, Campaign, CampaignDelivery
from models.common import utcnow
from models.user import User
from schemas.ads import AdAccountOut, AdConfigIn, CampaignCreate

PLATFORMS = {"meta", "google", "linkedin"}
LABELS = {"meta": "Meta Ads", "google": "Google & YouTube Ads", "linkedin": "LinkedIn Ads"}
ID_PREFIX = {"meta": "meta", "google": "gads", "linkedin": "li"}


def _mask(token: str) -> str:
    return "" if not token else ("•" * 8 + token[-4:])


def to_out(acc: AdAccount) -> AdAccountOut:
    return AdAccountOut(
        **acc.model_dump(exclude={"access_token"}),
        access_token_masked=_mask(acc.access_token),
        webhook_path=f"/api/v1/webhooks/{acc.platform}",
    )


async def _get_account(platform: str) -> AdAccount:
    if platform not in PLATFORMS:
        raise HTTPException(status_code=404, detail="Unknown ad platform")
    doc = await db.ad_accounts.find_one({"id": platform}, {"_id": 0})
    if not doc:  # self-heal if a platform row is missing
        acc = AdAccount(id=platform, platform=platform, label=LABELS[platform])
        await db.ad_accounts.insert_one(acc.model_dump())
        return acc
    return AdAccount(**doc)


async def list_accounts() -> list[AdAccountOut]:
    return [to_out(await _get_account(p)) for p in ("meta", "google", "linkedin")]


async def configure(platform: str, data: AdConfigIn) -> AdAccountOut:
    acc = await _get_account(platform)
    token = data.access_token.strip() or acc.access_token
    if not token:
        raise HTTPException(status_code=422, detail="Access token is required to connect")
    changes = {"app_id": data.app_id.strip(), "account_id": data.account_id.strip(), "access_token": token,
               "connected": True, "connected_at": acc.connected_at or utcnow()}
    await db.ad_accounts.update_one({"id": platform}, {"$set": changes})
    return to_out(await _get_account(platform))


async def disconnect(platform: str) -> AdAccountOut:
    await _get_account(platform)
    await db.ad_accounts.update_one({"id": platform}, {"$set": {"connected": False, "access_token": "", "connected_at": None}})
    return to_out(await _get_account(platform))


async def list_campaigns() -> list[Campaign]:
    docs = await db.campaigns.find({}, {"_id": 0}).sort("created_at", -1).to_list(500)
    return [Campaign(**d) for d in docs]


async def publish_campaign(data: CampaignCreate, user: User) -> Campaign:
    platforms = list(dict.fromkeys(data.platforms))
    for p in platforms:
        if not (await _get_account(p)).connected:
            raise HTTPException(status_code=400, detail=f"Connect {LABELS[p]} in the integration grid before publishing")
    campaign = Campaign(
        **data.model_dump(exclude={"platforms"}), platforms=platforms, created_by=user.name,
        deliveries=[CampaignDelivery(platform=p, external_id=f"{ID_PREFIX[p]}_{random.randint(10**8, 10**9 - 1)}") for p in platforms],
    )
    await db.campaigns.insert_one(campaign.model_dump())
    return campaign


async def toggle_campaign(campaign_id: str) -> Campaign:
    doc = await db.campaigns.find_one({"id": campaign_id}, {"_id": 0})
    if not doc:
        raise HTTPException(status_code=404, detail="Campaign not found")
    c = Campaign(**doc)
    new_status = "paused" if c.status == "active" else "active"
    deliveries = [{**d.model_dump(), "status": "live" if new_status == "active" else "paused"} for d in c.deliveries]
    await db.campaigns.update_one({"id": campaign_id}, {"$set": {"status": new_status, "deliveries": deliveries}})
    return Campaign(**{**doc, "status": new_status, "deliveries": deliveries})
