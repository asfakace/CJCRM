from fastapi import APIRouter, Depends

from controllers import automation_controller
from models.automation import AutomationRule, DispatchLog
from models.user import User
from schemas.automation import RuleIn, RuleTestIn, RuleToggleIn
from services.security import ADMIN_ONLY, require_roles

router = APIRouter(prefix="/automation", tags=["automation"])
admin = require_roles(*ADMIN_ONLY)


@router.get("/rules", response_model=list[AutomationRule])
async def rules(_: User = Depends(admin)):
    return await automation_controller.list_rules()


@router.post("/rules", response_model=AutomationRule, status_code=201)
async def create(data: RuleIn, _: User = Depends(admin)):
    return await automation_controller.create_rule(data)


@router.put("/rules/{rule_id}", response_model=AutomationRule)
async def update(rule_id: str, data: RuleIn, _: User = Depends(admin)):
    return await automation_controller.update_rule(rule_id, data)


@router.patch("/rules/{rule_id}/toggle", response_model=AutomationRule)
async def toggle(rule_id: str, data: RuleToggleIn, _: User = Depends(admin)):
    return await automation_controller.toggle_rule(rule_id, data.enabled)


@router.delete("/rules/{rule_id}")
async def archive(rule_id: str, _: User = Depends(admin)):
    return await automation_controller.archive_rule(rule_id)


@router.post("/rules/{rule_id}/test", response_model=DispatchLog)
async def test(rule_id: str, data: RuleTestIn, _: User = Depends(admin)):
    return await automation_controller.test_rule(rule_id, data.lead_id)


@router.get("/logs", response_model=list[DispatchLog])
async def logs(_: User = Depends(admin)):
    return await automation_controller.list_logs()
