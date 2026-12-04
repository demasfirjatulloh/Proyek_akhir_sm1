from datetime import datetime
from decimal import Decimal

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.models.models import (
    Order,
    OrderItem,
    MenuItem,
    Payment,
    Tenant,
    User,
    OrderStatusHistory,
    OrderStatusEnum,
    OrderTypeEnum,
    PaymentStatusEnum,
)
from app.schemas.order import CheckoutRequest, OrderResponse
from app.api.v1.endpoints.auth import get_current_user

router = APIRouter(prefix="/checkout", tags=["Checkout"])


@router.post(
    "/",
    response_model=OrderResponse,
    status_code=status.HTTP_201_CREATED,
)
def checkout(
    payload: CheckoutRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    # 1. Validate tenant
    tenant = db.query(Tenant).filter(
        Tenant.id == payload.tenant_id
    ).first()

    if not tenant:
        raise HTTPException(
            status_code=404,
            detail="Tenant tidak ditemukan.",
        )

    if not tenant.is_active:
        raise HTTPException(
            status_code=400,
            detail="Tenant tidak aktif.",
        )

    # 2. Validate scheduled pickup
    if payload.order_type == OrderTypeEnum.PRE_ORDER:
        if payload.scheduled_pickup_at is None:
            raise HTTPException(
                status_code=400,
                detail="Jadwal pickup wajib diisi untuk pre-order.",
            )

        now = (
            datetime.now(payload.scheduled_pickup_at.tzinfo)
            if payload.scheduled_pickup_at.tzinfo
            else datetime.now()
        )

        if payload.scheduled_pickup_at <= now:
            raise HTTPException(
                status_code=400,
                detail="Jadwal pickup harus berada di masa depan.",
            )

    elif payload.scheduled_pickup_at is not None:
        raise HTTPException(
            status_code=400,
            detail="Jadwal pickup tidak diperbolehkan untuk order instant.",
        )

    # 3. Fetch and lock menu items
    menu_ids = sorted({
        item.menu_item_id for item in payload.cart_items
    })

    menu_items = (
        db.query(MenuItem)
        .filter(MenuItem.id.in_(menu_ids))
        .order_by(MenuItem.id)
        .with_for_update()
        .all()
    )

    menu_by_id = {
        menu.id: menu for menu in menu_items
    }

    if len(menu_by_id) != len(menu_ids):
        raise HTTPException(
            status_code=400,
            detail="Satu atau lebih menu tidak ditemukan.",
        )

    subtotal = Decimal("0.00")

    for item in payload.cart_items:
        menu_item = menu_by_id[item.menu_item_id]

        if menu_item.tenant_id != payload.tenant_id:
            raise HTTPException(
                status_code=400,
                detail=f"Menu '{menu_item.name}' berasal dari tenant lain.",
            )

        if not menu_item.is_available:
            raise HTTPException(
                status_code=400,
                detail=f"Menu '{menu_item.name}' tidak tersedia.",
            )

        if menu_item.price <= 0:
            raise HTTPException(
                status_code=400,
                detail=f"Harga menu '{menu_item.name}' tidak valid.",
            )

        subtotal += menu_item.price * item.quantity

    if subtotal <= 0:
        raise HTTPException(
            status_code=400,
            detail="Total pesanan tidak valid.",
        )

    # 4. Create order and related records atomically
    try:
        order = Order(
            user_id=current_user.id,
            tenant_id=payload.tenant_id,
            order_type=payload.order_type,
            status=OrderStatusEnum.PENDING_PAYMENT,
            total_amount=subtotal.quantize(Decimal("0.01")),
            scheduled_pickup_at=payload.scheduled_pickup_at,
        )

        db.add(order)
        db.flush()

        # 5. Create order items using database prices
        for item in payload.cart_items:
            menu_item = menu_by_id[item.menu_item_id]

            db.add(
                OrderItem(
                    order_id=order.id,
                    menu_item_id=menu_item.id,
                    quantity=item.quantity,
                    price=menu_item.price,
                    notes=item.notes,
                )
            )

        # 6. Create pending payment
        db.add(
            Payment(
                order_id=order.id,
                method=payload.payment_method,
                status=PaymentStatusEnum.PENDING,
                qr_string=None,
            )
        )

        # 7. Record initial order history
        db.add(
            OrderStatusHistory(
                order_id=order.id,
                status=OrderStatusEnum.PENDING_PAYMENT,
                notes="Pesanan dibuat dan menunggu pembayaran.",
            )
        )

        db.commit()
        db.refresh(order)

        return order

    except Exception:
        db.rollback()
        raise
