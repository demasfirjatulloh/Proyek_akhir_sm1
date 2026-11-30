from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List

from app.core.database import get_db
from app.models.models import Tenant, MenuItem, User, RoleEnum
from app.schemas.tenant import TenantCreate, TenantResponse, MenuItemCreate, MenuItemResponse
from app.api.v1.endpoints.auth import get_current_user, require_role

router = APIRouter(prefix="/tenants", tags=["Tenants & Menu"])

@router.post("/", response_model=TenantResponse, status_code=status.HTTP_201_CREATED)
def create_tenant(tenant_in: TenantCreate, current_user: User = Depends(require_role(RoleEnum.MERCHANT)), db: Session = Depends(get_db)):
    # Cek apakah merchant sudah punya tenant
    existing = db.query(Tenant).filter(Tenant.name == tenant_in.name).first()
    if existing:
        raise HTTPException(status_code=400, detail="Tenant dengan nama tersebut sudah terdaftar.")
    
    new_tenant = Tenant(
        name=tenant_in.name,
        description=tenant_in.description
    )
    db.add(new_tenant)
    db.commit()
    db.refresh(new_tenant)
    return new_tenant

@router.get("/", response_model=List[TenantResponse])
def list_tenants(db: Session = Depends(get_db)):
    return db.query(Tenant).filter(Tenant.is_active == True).all()

@router.post("/{tenant_id}/menu", response_model=MenuItemResponse, status_code=status.HTTP_201_CREATED)
def add_menu_item(tenant_id: int, menu_in: MenuItemCreate, current_user: User = Depends(require_role(RoleEnum.MERCHANT)), db: Session = Depends(get_db)):
    tenant = db.query(Tenant).filter(Tenant.id == tenant_id).first()
    if not tenant:
        raise HTTPException(status_code=404, detail="Tenant tidak ditemukan.")
    
    new_item = MenuItem(
        tenant_id=tenant_id,
        category_id=menu_in.category_id,
        name=menu_in.name,
        price=menu_in.price,
        image_url=menu_in.image_url
    )
    db.add(new_item)
    db.commit()
    db.refresh(new_item)
    return new_item

@router.get("/{tenant_id}/menu", response_model=List[MenuItemResponse])
def get_tenant_menu(tenant_id: int, db: Session = Depends(get_db)):
    return db.query(MenuItem).filter(MenuItem.tenant_id == tenant_id, MenuItem.is_available == True).all()