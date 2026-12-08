"""All resource routers, folded into server.py's api_router (prefix /api)."""

from fastapi import APIRouter

from routes.ads_routes import router as ads_router
from routes.auth_routes import router as auth_router
from routes.automation_routes import router as automation_router
from routes.calling_routes import router as calling_router
from routes.lead_routes import router as lead_router
from routes.misc_routes import dashboard_router, webhook_router
from routes.support_routes import router as support_router
from routes.team_routes import router as team_router

router = APIRouter()
for r in (auth_router, dashboard_router, lead_router, calling_router, ads_router,
          automation_router, support_router, team_router, webhook_router):
    router.include_router(r)
