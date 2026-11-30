from pydantic import BaseModel
from typing import Optional, List
from decimal import Decimal

class TenantCreate(BaseModel):
    name: str
    description: Optional[str] = None

class TenantUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    is_active: Optional[bool] = None

class TenantResponse(BaseModel):
    id: int
    name: str
    description: Optional[str] = None
    is_active: bool
    owner_id: Optional[int] = None

    class Config:
        from_attributes = True

class MenuItemCreate(BaseModel):
    name: str
    category_id: int
    price: Decimal
    image_url: Optional[str] = None

class MenuItemResponse(BaseModel):
    id: int
    tenant_id: int
    category_id: int
    name: str
    price: Decimal
    is_available: bool
    image_url: Optional[str] = None

    class Config:
        from_attributes = True