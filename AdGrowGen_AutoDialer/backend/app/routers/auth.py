from fastapi import APIRouter
from app.controllers.auth_controller import register, login
from app.models.schemas import UserCreate, UserLogin

router = APIRouter(prefix="/api/auth", tags=["Authentication"])
router.post("/register")(register)
router.post("/login")(login)
