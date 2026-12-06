from motor.motor_asyncio import AsyncIOMotorClient
from app.core.config import settings

client: AsyncIOMotorClient | None = None
db = None

async def connect_to_mongo():
    global client, db
    client = AsyncIOMotorClient(settings.mongodb_url)
    db = client[settings.mongodb_db]
    await client.admin.command("ping")
    await db.users.create_index("email", unique=True)
    await db.contacts.create_index([("user_id", 1), ("phone", 1)])

async def close_mongo_connection():
    global client
    if client:
        client.close()

def get_db():
    if db is None:
        raise RuntimeError("Database is not connected")
    return db
