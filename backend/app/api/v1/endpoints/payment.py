from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.api.v1.endpoints.auth import get_current_user, require_role
from app.core.database import get_db
from app.models.models import (
    Order,
    OrderStatusEnum,
    OrderStatusHistory,
    Payment,
    PaymentMethodEnum,
    PaymentStatusEnum,
    RoleEnum,
    Tenant,
    User,
)
from app.schemas.order import OrderResponse

router = APIRouter(prefix="/orders", tags=["Payments"])


def _get_order_for_update(db: Session, order_id: int) -> Order | None:
    return (
        db.query(Order)
        .filter(Order.id == order_id)
        .with_for_update()
        .first()
    )


def _get_payment_for_update(db: Session, order_id: int) -> Payment | None:
    return (
        db.query(Payment)
        .filter(Payment.order_id == order_id)
        .with_for_update()
        .first()
    )


def _get_tenant_for_update(db: Session, order: Order) -> Tenant | None:
    return (
        db.query(Tenant)
        .filter(Tenant.id == order.tenant_id)
        .with_for_update()
        .first()
    )


def _assert_tenant_owner(
    db: Session,
    order: Order,
    current_user: User,
) -> Tenant:
    tenant = _get_tenant_for_update(db, order)
    if not tenant:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Tenant tidak ditemukan.",
        )

    if tenant.owner_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Anda hanya dapat mengelola order untuk tenant milik Anda.",
        )

    return tenant


def _validate_confirmable(
    order: Order,
    payment: Payment,
    expected_method: PaymentMethodEnum,
) -> None:
    if payment.method != expected_method:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Metode pembayaran harus {expected_method.value}.",
        )

    if payment.status == PaymentStatusEnum.SUCCESS:
        if order.status == OrderStatusEnum.PAID:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Pembayaran sudah berhasil dikonfirmasi.",
            )
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Status pembayaran dan order tidak konsisten.",
        )

    if payment.status != PaymentStatusEnum.PENDING:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Pembayaran tidak dapat dikonfirmasi.",
        )

    if order.status != OrderStatusEnum.PENDING_PAYMENT:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=(
                "Order tidak dapat dibayar pada status "
                f"{order.status.value}."
            ),
        )


def _commit_payment_confirmation(
    db: Session,
    order: Order,
    payment: Payment,
    notes: str,
) -> Order:
    payment.status = PaymentStatusEnum.SUCCESS
    order.status = OrderStatusEnum.PAID

    db.add(
        OrderStatusHistory(
            order_id=order.id,
            status=OrderStatusEnum.PAID,
            notes=notes,
        )
    )

    try:
        db.commit()
    except Exception:
        db.rollback()
        raise

    db.refresh(order, attribute_names=["items", "payment", "tenant"])
    return order


@router.post(
    "/{order_id}/payments/qris/confirm/",
    response_model=OrderResponse,
    summary="Konfirmasi simulasi pembayaran QRIS",
    description=(
        "Memvalidasi dan menyelesaikan pembayaran QRIS simulasi milik "
        "pemesan order. QRIS pada MVP hanya simulasi dan tidak memotong "
        "saldo asli."
    ),
)
def confirm_qris_payment(
    order_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Owner order memvalidasi konfirmasi simulasi QRIS."""

    if current_user.role != RoleEnum.STUDENT:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Hanya pemesan yang dapat memvalidasi pembayaran QRIS simulasi.",
        )

    try:
        order = _get_order_for_update(db, order_id)
        if not order:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Order tidak ditemukan.",
            )

        if order.user_id != current_user.id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Anda hanya dapat memvalidasi order milik Anda.",
            )

        payment = _get_payment_for_update(db, order_id)
        if not payment:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Payment tidak ditemukan.",
            )

        _validate_confirmable(order, payment, PaymentMethodEnum.QRIS)

        return _commit_payment_confirmation(
            db,
            order,
            payment,
            (
                "Pembayaran QRIS simulasi dikonfirmasi oleh pemesan "
                f"{current_user.email}."
            ),
        )
    except HTTPException:
        db.rollback()
        raise
    except Exception:
        db.rollback()
        raise


@router.post(
    "/{order_id}/payments/cash/confirm/",
    response_model=OrderResponse,
    summary="Konfirmasi pembayaran CASH",
    description=(
        "Merchant pemilik tenant mengonfirmasi bahwa pembayaran CASH "
        "sudah diterima. Order menjadi PAID dan payment menjadi SUCCESS."
    ),
)
def confirm_cash_payment(
    order_id: int,
    current_user: User = Depends(require_role(RoleEnum.MERCHANT)),
    db: Session = Depends(get_db),
):
    """Merchant pemilik tenant mengonfirmasi penerimaan CASH."""

    try:
        order = _get_order_for_update(db, order_id)
        if not order:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Order tidak ditemukan.",
            )

        _assert_tenant_owner(db, order, current_user)

        payment = _get_payment_for_update(db, order_id)
        if not payment:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Payment tidak ditemukan.",
            )

        _validate_confirmable(order, payment, PaymentMethodEnum.CASH)

        return _commit_payment_confirmation(
            db,
            order,
            payment,
            (
                "Pembayaran CASH dikonfirmasi oleh merchant "
                f"{current_user.email}."
            ),
        )
    except HTTPException:
        db.rollback()
        raise
    except Exception:
        db.rollback()
        raise