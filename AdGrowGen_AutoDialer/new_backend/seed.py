"""Seed demo data: `cd /app/backend && python seed.py` (seeds only an empty DB).
`python seed.py --reset` is an explicit, local-only action that wipes the demo collections and re-seeds."""

import asyncio
import sys

from lib.db import db, ensure_indexes
from services.seed_data import seed_all, seed_if_empty

DEMO_COLLECTIONS = ["users", "leads", "automation_rules", "dispatch_logs", "calls", "ad_accounts",
                    "campaigns", "tickets", "settings", "agent_chats"]


async def main() -> None:
    await ensure_indexes()
    if "--reset" in sys.argv:
        for name in DEMO_COLLECTIONS:
            await db[name].delete_many({})
        await seed_all()
        print("Demo data reset.")
    else:
        await seed_if_empty()
        print("Seed check complete.")


if __name__ == "__main__":
    asyncio.run(main())
