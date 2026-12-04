from fastapi import APIRouter # type: ignore
from app.api.v1.endpoints import auth, tenant, category, checkout, order, payment

api_router = APIRouter()
api_router.include_router(auth.router)
api_router.include_router(tenant.router)
api_router.include_router(category.router)
api_router.include_router(checkout.router)
api_router.include_router(order.router)
api_router.include_router(payment.router)