from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List

from app.core.database import get_db
from app.models.models import Tenant, MenuItem, Category, User, RoleEnum
from app.schemas.tenant import TenantCreate, TenantUpdate, TenantResponse, MenuItemCreate, MenuItemResponse
from app.api.v1.endpoints.auth import get_current_user, require_role, require_any_role

router = APIRouter(prefix="/tenants", tags=["Tenants & Menu"])


def get_tenant(db: Session, tenant_id: int):
    return db.query(Tenant).filter(Tenant.id == tenant_id).first()


def check_tenant_owner(tenant: Tenant, current_user: User):
    if current_user.role == RoleEnum.ADMIN:
        return
    if tenant.owner_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Akses ditolak. Anda bukan pemilik tenant ini.",
        )


@router.post("/", response_model=TenantResponse, status_code=status.HTTP_201_CREATED)
def create_tenant(
    tenant_in: TenantCreate,
    current_user: User = Depends(require_any_role(RoleEnum.ADMIN, RoleEnum.MERCHANT)),
    db: Session = Depends(get_db),
):
    existing = (
        db.query(Tenant)
        .filter(Tenant.owner_id == current_user.id, Tenant.name == tenant_in.name)
        .first()
    )
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Tenant dengan nama demikian sudah terdaftar untuk pemilik ini.",
        )

    new_tenant = Tenant(
        name=tenant_in.name,
        description=tenant_in.description,
        owner_id=current_user.id,
    )
    db.add(new_tenant)
    db.commit()
    db.refresh(new_tenant)
    return new_tenant


@router.get("/", response_model=List[TenantResponse])
def list_tenants(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return (
        db.query(Tenant)
        .filter(Tenant.is_active == True)
        .order_by(Tenant.id)
        .all()
    )


@router.get("/{tenant_id}/", response_model=TenantResponse)
def get_tenant_detail(
    tenant_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    tenant = get_tenant(db, tenant_id)
    if not tenant:
        raise HTTPException(status_code=404, detail="Tenant tidak ditemukan.")
    return tenant


@router.patch("/{tenant_id}/", response_model=TenantResponse)
def update_tenant(
    tenant_id: int,
    tenant_in: TenantUpdate,
    current_user: User = Depends(require_any_role(RoleEnum.ADMIN, RoleEnum.MERCHANT)),
    db: Session = Depends(get_db),
):
    tenant = get_tenant(db, tenant_id)
    if not tenant:
        raise HTTPException(status_code=404, detail="Tenant tidak ditemukan.")
    check_tenant_owner(tenant, current_user)

    if tenant_in.name is not None:
        existing = (
            db.query(Tenant)
            .filter(
                Tenant.owner_id == current_user.id,
                Tenant.name == tenant_in.name,
                Tenant.id != tenant_id,
            )
            .first()
        )
        if existing:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Tenant dengan nama demikian sudah terdaftar untuk pemilik ini.",
            )
        tenant.name = tenant_in.name
    if tenant_in.description is not None:
        tenant.description = tenant_in.description
    if tenant_in.is_active is not None:
        tenant.is_active = tenant_in.is_active
    db.commit()
    db.refresh(tenant)
    return tenant


@router.post("/{tenant_id}/menu", response_model=MenuItemResponse, status_code=status.HTTP_201_CREATED)
def add_menu_item(
    tenant_id: int,
    menu_in: MenuItemCreate,
    current_user: User = Depends(require_any_role(RoleEnum.ADMIN, RoleEnum.MERCHANT)),
    db: Session = Depends(get_db),
):
    tenant = get_tenant(db, tenant_id)
    if not tenant:
        raise HTTPException(status_code=404, detail="Tenant tidak ditemukan.")
    check_tenant_owner(tenant, current_user)

    category = db.query(Category).filter(Category.id == menu_in.category_id).first()
    if not category:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Kategori menu tidak ditemukan.",
        )

    new_item = MenuItem(
        tenant_id=tenant_id,
        category_id=menu_in.category_id,
        name=menu_in.name,
        price=menu_in.price,
        image_url=menu_in.image_url,
        is_available=True,
    )
    db.add(new_item)
    db.commit()
    db.refresh(new_item)
    return new_item


@router.get("/{tenant_id}/menu", response_model=List[MenuItemResponse])
def get_tenant_menu(
    tenant_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    tenant = get_tenant(db, tenant_id)
    if not tenant:
        raise HTTPException(status_code=404, detail="Tenant tidak ditemukan.")
    return (
        db.query(MenuItem)
        .filter(MenuItem.tenant_id == tenant_id, MenuItem.is_available == True)
        .order_by(MenuItem.id)
        .all()
    )


@router.patch("/{tenant_id}/menu/{menu_id}/", response_model=MenuItemResponse)
def update_menu_item(
    tenant_id: int,
    menu_id: int,
    menu_in: MenuItemCreate,
    current_user: User = Depends(require_any_role(RoleEnum.ADMIN, RoleEnum.MERCHANT)),
    db: Session = Depends(get_db),
):
    tenant = get_tenant(db, tenant_id)
    if not tenant:
        raise HTTPException(status_code=404, detail="Tenant tidak ditemukan.")
    check_tenant_owner(tenant, current_user)

    menu_item = (
        db.query(MenuItem)
        .filter(MenuItem.id == menu_id, MenuItem.tenant_id == tenant_id)
        .first()
    )
    if not menu_item:
        raise HTTPException(status_code=404, detail="Menu tidak ditemukan.")

    category = db.query(Category).filter(Category.id == menu_in.category_id).first()
    if not category:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Kategori menu tidak ditemukan.",
        )

    menu_item.category_id = menu_in.category_id
    menu_item.name = menu_in.name
    menu_item.price = menu_in.price
    menu_item.image_url = menu_in.image_url
    menu_item.is_available = True
    db.commit()
    db.refresh(menu_item)
    return menu_item


@router.delete("/{tenant_id}/menu/{menu_id}/", status_code=status.HTTP_204_NO_CONTENT)
def delete_menu_item(
    tenant_id: int,
    menu_id: int,
    current_user: User = Depends(require_any_role(RoleEnum.ADMIN, RoleEnum.MERCHANT)),
    db: Session = Depends(get_db),
):
    tenant = get_tenant(db, tenant_id)
    if not tenant:
        raise HTTPException(status_code=404, detail="Tenant tidak ditemukan.")
    check_tenant_owner(tenant, current_user)

    menu_item = (
        db.query(MenuItem)
        .filter(MenuItem.id == menu_id, MenuItem.tenant_id == tenant_id)
        .first()
    )
    if not menu_item:
        raise HTTPException(status_code=404, detail="Menu tidak ditemukan.")
    db.delete(menu_item)
    db.commit()
    return None
