import asyncio
from contextlib import asynccontextmanager, suppress
from fastapi import FastAPI, APIRouter, HTTPException
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
import os
import logging
from pathlib import Path


ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
from lib.db import client, ensure_indexes, ping_database  # noqa: E402
from routes import router as app_routes  # noqa: E402
from services.seed_data import seed_if_empty  # noqa: E402


async def _boot() -> None:
    await ensure_indexes()
    await seed_if_empty()  # demo data so every module works on first run


@asynccontextmanager
async def lifespan(app: FastAPI):
    app.state.boot_task = asyncio.create_task(_boot())  # background: never block boot
    yield
    app.state.boot_task.cancel()
    with suppress(asyncio.CancelledError):
        await app.state.boot_task
    client.close()


app = FastAPI(title="AdGrowGen API", lifespan=lifespan)

# Every route lives under /api
api_router = APIRouter(prefix="/api")


@api_router.get("/")
async def root():
    return {"message": "AdGrowGen API", "ok": True}


@app.get("/health", tags=["health"])
@api_router.get("/health", tags=["health"])
@api_router.get("/v1/health", tags=["health"])
async def health():
    try:
        return await ping_database()
    except Exception as exc:
        logger.error("Health check ping failed: %s", exc)
        raise HTTPException(status_code=503, detail="Database unavailable")


api_router.include_router(app_routes)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=[o.strip() for o in os.environ.get('CORS_ORIGINS', 'http://localhost:3000,http://localhost:5173').split(',')],
    allow_methods=["*"],
    allow_headers=["*"],
)

logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)

# Include the router in the main app — keep this the last statement
app.include_router(api_router)
