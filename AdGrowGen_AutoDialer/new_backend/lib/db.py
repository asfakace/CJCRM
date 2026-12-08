"""Shared Mongo handle — import `client`/`db` from here (server.py, routers, seed.py)."""

import logging
import os
from pathlib import Path

from dotenv import load_dotenv
from motor.motor_asyncio import AsyncIOMotorClient
from pymongo import ASCENDING, DESCENDING, IndexModel

load_dotenv(Path(__file__).parent.parent / ".env")

mongo_url = os.environ["MONGO_URL"]
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ["DB_NAME"]]

logger = logging.getLogger(__name__)

# One entry per collection: every field a route filters, sorts, or dedupes on. Applied by ensure_indexes() at startup.
INDEXES: dict[str, list[IndexModel]] = {
    "users": [IndexModel([("id", ASCENDING)], name="id", unique=True),
              IndexModel([("email", ASCENDING)], name="email", unique=True)],
    "leads": [IndexModel([("id", ASCENDING)], name="id", unique=True),
              IndexModel([("created_at", DESCENDING)], name="created_desc"),
              IndexModel([("status", ASCENDING), ("next_follow_up", ASCENDING)], name="status_followup"),
              IndexModel([("source", ASCENDING), ("created_at", DESCENDING)], name="source_created")],
    "calls": [IndexModel([("id", ASCENDING)], name="id", unique=True),
              IndexModel([("created_at", DESCENDING)], name="created_desc")],
    "ad_accounts": [IndexModel([("id", ASCENDING)], name="id", unique=True)],
    "campaigns": [IndexModel([("id", ASCENDING)], name="id", unique=True),
                  IndexModel([("status", ASCENDING), ("created_at", DESCENDING)], name="status_created")],
    "automation_rules": [IndexModel([("id", ASCENDING)], name="id", unique=True)],
    "dispatch_logs": [IndexModel([("created_at", DESCENDING)], name="created_desc")],
    "tickets": [IndexModel([("id", ASCENDING)], name="id", unique=True),
                IndexModel([("status", ASCENDING), ("created_at", DESCENDING)], name="status_created")],
    "settings": [IndexModel([("key", ASCENDING)], name="key", unique=True)],
    "agent_chats": [IndexModel([("session_id", ASCENDING), ("created_at", ASCENDING)], name="session_created")],
}


async def ping_database() -> dict:
    """Verify MongoDB Atlas connectivity via admin ping."""
    await client.admin.command("ping")
    return {"status": "ok", "database": "connected", "db_name": db.name}


async def ensure_indexes() -> None:
    for collection, models in INDEXES.items():
        for model in models:  # one at a time so a bad spec skips only itself
            try:
                await db[collection].create_indexes([model])
            except Exception as exc:  # never block boot on an index; the log line names what to fix
                logger.error("ensure_indexes(%s.%s): %s", collection, model.document["name"], exc)
