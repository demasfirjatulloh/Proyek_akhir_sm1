from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List

from app.core.database import get_db
from app.models.models import (
    Order, MenuItem, Payment, Tenant, User, OrderStatusEnum, OrderTypeEnum,
    OrderItem, RoleEnum, PaymentStatusEnum,
)
from app.schemas.order import OrderResponse
from app.api.v1.endpoints.auth import get_current_user, require_any_role

router = APIRouter(prefix="/orders", tags=["Orders"])


def get_order(db: Session, order_id: int):
    return db.query(Order).filter(Order.id == order_id).first()


def check_order_access(db: Session, order: Order, current_user: User):
    """Validate that current_user has access to this order."""

    if current_user.role == RoleEnum.ADMIN:
        return

    if current_user.role == RoleEnum.MERCHANT:
        tenant = db.query(Tenant).filter(
            Tenant.id == order.tenant_id
        ).first()

        if not tenant or tenant.owner_id != current_user.id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Anda hanya dapat mengakses order untuk tenant milik Anda.",
            )
        return

    if current_user.role == RoleEnum.STUDENT:
        if order.user_id == current_user.id:
            return

    raise HTTPException(
        status_code=status.HTTP_403_FORBIDDEN,
        detail="Anda tidak memiliki akses ke order ini.",
    )

@router.get("/", response_model=List[OrderResponse])
def list_orders(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if current_user.role == RoleEnum.ADMIN:
        orders = db.query(Order).order_by(Order.id.desc()).all()
    elif current_user.role == RoleEnum.MERCHANT:
        # Merchant sees orders for their tenants
        tenant_ids = [t.id for t in current_user.tenants]
        orders = (
            db.query(Order)
            .filter(Order.tenant_id.in_(tenant_ids))
            .order_by(Order.id.desc())
            .all()
        )
    else:
        orders = db.query(Order).filter(Order.user_id == current_user.id).order_by(Order.id.desc()).all()
    return orders


@router.get("/{order_id}/", response_model=OrderResponse)
def get_order_detail(
    order_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    order = get_order(db, order_id)
    if not order:
        raise HTTPException(status_code=404, detail="Order tidak ditemukan.")
    check_order_access(db, order, current_user)
    return order


@router.post("/{order_id}/accept/", status_code=status.HTTP_200_OK)
def accept_order(
    order_id: int,
    current_user: User = Depends(require_any_role(RoleEnum.ADMIN, RoleEnum.MERCHANT)),
    db: Session = Depends(get_db),
):
    """Merchant accepts an order (PENDING_PAYMENT → ACCEPTED)."""
    order = get_order(db, order_id)
    if not order:
        raise HTTPException(status_code=404, detail="Order tidak ditemukan.")

    tenant = db.query(Tenant).filter(Tenant.id == order.tenant_id).first()
    if not tenant:
        raise HTTPException(status_code=404, detail="Tenant tidak ditemukan.")

    # Only tenant owner (or admin) can accept
    if tenant.owner_id != current_user.id and current_user.role != RoleEnum.ADMIN:
        raise HTTPException(
            status_code=403,
            detail="Anda hanya dapat menerima order untuk tenant milik Anda.",
        )

    if order.status != OrderStatusEnum.PENDING_PAYMENT:
        raise HTTPException(
            status_code=400,
            detail=f"Order tidak dapat diterima pada status {order.status}",
        )

    from app.models.models import OrderStatusHistory
    history = OrderStatusHistory(
        order_id=order.id,
        status=OrderStatusEnum.ACCEPTED,
        notes=f"Order diterima oleh merchant {current_user.email}",
    )
    db.add(history)
    order.status = OrderStatusEnum.ACCEPTED
    db.commit()
    db.refresh(order)
    return order
