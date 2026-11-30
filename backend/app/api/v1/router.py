from fastapi import APIRouter # type: ignore
from app.api.v1.endpoints import auth, tenant

api_router = APIRouter()
api_router.include_router(auth.router)
api_router.include_router(tenant.router)