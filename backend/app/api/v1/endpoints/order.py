from typing import List

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.api.v1.endpoints.auth import get_current_user, require_any_role
from app.core.database import get_db
from app.models.models import (
    Order,
    OrderStatusEnum,
    OrderStatusHistory,
    Payment,
    PaymentStatusEnum,
    RoleEnum,
    Tenant,
    User,
)
from app.schemas.order import OrderCancelRequest, OrderResponse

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


def _get_tenant(db: Session, order: Order) -> Tenant | None:
    return db.query(Tenant).filter(Tenant.id == order.tenant_id).first()


def _assert_merchant_access(
    db: Session,
    order: Order,
    current_user: User,
) -> None:
    if current_user.role == RoleEnum.ADMIN:
        return

    tenant = _get_tenant(db, order)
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


def _assert_order_access(db: Session, order: Order, current_user: User) -> None:
    """Allow owner, tenant merchant, or admin to access an existing order."""

    if current_user.role == RoleEnum.ADMIN:
        return

    if current_user.role == RoleEnum.STUDENT:
        if order.user_id != current_user.id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Anda hanya dapat membatalkan order milik Anda.",
            )
        return

    if current_user.role == RoleEnum.MERCHANT:
        _assert_merchant_access(db, order, current_user)
        return

    raise HTTPException(
        status_code=status.HTTP_403_FORBIDDEN,
        detail="Role pengguna tidak dikenal.",
    )


def _assert_pending_cancel_access(order: Order, current_user: User) -> None:
    if current_user.role == RoleEnum.STUDENT and order.user_id == current_user.id:
        return

    raise HTTPException(
        status_code=status.HTTP_403_FORBIDDEN,
        detail=(
            "Hanya student pemilik order yang dapat membatalkan order "
            "menunggu pembayaran."
        ),
    )


def _assert_paid_cancel_access(
    db: Session,
    order: Order,
    current_user: User,
) -> None:
    if current_user.role == RoleEnum.ADMIN:
        return

    if current_user.role == RoleEnum.STUDENT:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=(
                "Order yang sudah dibayar hanya dapat dibatalkan oleh "
                "merchant/admin."
            ),
        )

    if current_user.role == RoleEnum.MERCHANT:
        _assert_merchant_access(db, order, current_user)
        return

    raise HTTPException(
        status_code=status.HTTP_403_FORBIDDEN,
        detail="Role pengguna tidak dikenal.",
    )


def _transition_order(
    db: Session,
    order: Order,
    new_status: OrderStatusEnum,
    notes: str,
) -> Order:
    order.status = new_status
    db.add(
        OrderStatusHistory(
            order_id=order.id,
            status=new_status,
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


def _change_status_as_merchant(
    db: Session,
    order_id: int,
    current_user: User,
    new_status: OrderStatusEnum,
    allowed_from: set[OrderStatusEnum],
    label: str,
) -> Order:
    try:
        order = _get_order_for_update(db, order_id)
        if not order:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Order tidak ditemukan.",
            )

        _assert_merchant_access(db, order, current_user)

        if order.status not in allowed_from:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=(
                    "Order tidak dapat diubah pada status "
                    f"{order.status.value}."
                ),
            )

        payment = _get_payment_for_update(db, order_id)
        if not payment:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Payment tidak ditemukan.",
            )

        if payment.status != PaymentStatusEnum.SUCCESS:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Order belum memiliki pembayaran berhasil.",
            )

        actor = "admin" if current_user.role == RoleEnum.ADMIN else "merchant"
        return _transition_order(
            db,
            order,
            new_status,
            f"Order {label} oleh {actor} {current_user.email}.",
        )
    except HTTPException:
        db.rollback()
        raise
    except Exception:
        db.rollback()
        raise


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


@router.post(
    "/{order_id}/accept/",
    response_model=OrderResponse,
    summary="Terima order",
    description=(
        "Merchant/admin menerima order yang sudah PAID dan memiliki "
        "pembayaran SUCCESS."
    ),
)
def accept_order(
    order_id: int,
    current_user: User = Depends(
        require_any_role(RoleEnum.ADMIN, RoleEnum.MERCHANT)
    ),
    db: Session = Depends(get_db),
):
    """Merchant/admin accepts a PAID order."""

    try:
        order = _get_order_for_update(db, order_id)
        if not order:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Order tidak ditemukan.",
            )

        _assert_merchant_access(db, order, current_user)

        payment = _get_payment_for_update(db, order_id)
        if not payment:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Payment tidak ditemukan.",
            )

        if order.status == OrderStatusEnum.PENDING_PAYMENT:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=(
                    "Order belum dibayar. Konfirmasi pembayaran "
                    "terlebih dahulu."
                ),
            )

        if order.status != OrderStatusEnum.PAID:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=(
                    "Order tidak dapat diterima pada status "
                    f"{order.status.value}."
                ),
            )

        if payment.status != PaymentStatusEnum.SUCCESS:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Order belum memiliki pembayaran berhasil.",
            )

        actor = "admin" if current_user.role == RoleEnum.ADMIN else "merchant"
        return _transition_order(
            db,
            order,
            OrderStatusEnum.ACCEPTED,
            f"Order diterima oleh {actor} {current_user.email}.",
        )
    except HTTPException:
        db.rollback()
        raise
    except Exception:
        db.rollback()
        raise


@router.post(
    "/{order_id}/preparing/",
    response_model=OrderResponse,
    summary="Mulai persiapan order",
    description="Merchant/admin memindahkan order dari ACCEPTED ke PREPARING.",
)
def prepare_order(
    order_id: int,
    current_user: User = Depends(
        require_any_role(RoleEnum.ADMIN, RoleEnum.MERCHANT)
    ),
    db: Session = Depends(get_db),
):
    return _change_status_as_merchant(
        db,
        order_id,
        current_user,
        OrderStatusEnum.PREPARING,
        {OrderStatusEnum.ACCEPTED},
        "mempersiapkan",
    )


@router.post(
    "/{order_id}/ready/",
    response_model=OrderResponse,
    summary="Tandai order siap ambil",
    description="Merchant/admin memindahkan order dari PREPARING ke READY.",
)
def mark_order_ready(
    order_id: int,
    current_user: User = Depends(
        require_any_role(RoleEnum.ADMIN, RoleEnum.MERCHANT)
    ),
    db: Session = Depends(get_db),
):
    return _change_status_as_merchant(
        db,
        order_id,
        current_user,
        OrderStatusEnum.READY,
        {OrderStatusEnum.PREPARING},
        "menandai siap ambil",
    )


@router.post(
    "/{order_id}/complete/",
    response_model=OrderResponse,
    summary="Selesaikan order",
    description="Merchant/admin memindahkan order dari READY ke COMPLETED.",
)
def complete_order(
    order_id: int,
    current_user: User = Depends(
        require_any_role(RoleEnum.ADMIN, RoleEnum.MERCHANT)
    ),
    db: Session = Depends(get_db),
):
    return _change_status_as_merchant(
        db,
        order_id,
        current_user,
        OrderStatusEnum.COMPLETED,
        {OrderStatusEnum.READY},
        "menyelesaikan",
    )


@router.post(
    "/{order_id}/cancel/",
    response_model=OrderResponse,
    summary="Batalkan order",
    description=(
        "PENDING_PAYMENT: hanya student pemilik order dengan payment PENDING. "
        "PAID/ACCEPTED/PREPARING: hanya merchant pemilik tenant atau ADMIN, "
        "payment harus SUCCESS, dan konfirmasi eksplisit "
        "({'confirm': true}) diperlukan. Konfirmasi berarti pengguna "
        "menyetujui pembatalan meskipun refund belum tersedia. "
        "READY/COMPLETED tidak dapat dibatalkan."
    ),
)
def cancel_order(
    order_id: int,
    payload: OrderCancelRequest | None = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    try:
        order = _get_order_for_update(db, order_id)
        if not order:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Order tidak ditemukan.",
            )

        if order.status == OrderStatusEnum.CANCELLED:
            _assert_order_access(db, order, current_user)
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Order sudah dibatalkan.",
            )

        if order.status in (
            OrderStatusEnum.READY,
            OrderStatusEnum.COMPLETED,
        ):
            if current_user.role == RoleEnum.STUDENT:
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail=(
                        "Order yang sudah dibayar hanya dapat dibatalkan "
                        "oleh merchant/admin."
                    ),
                )
            _assert_order_access(db, order, current_user)
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Order READY atau COMPLETED tidak dapat dibatalkan.",
            )

        if order.status == OrderStatusEnum.PENDING_PAYMENT:
            _assert_pending_cancel_access(order, current_user)
        elif order.status in (
            OrderStatusEnum.PAID,
            OrderStatusEnum.ACCEPTED,
            OrderStatusEnum.PREPARING,
        ):
            _assert_paid_cancel_access(db, order, current_user)
        else:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=(
                    "Order tidak dapat dibatalkan pada status "
                    f"{order.status.value}."
                ),
            )

        payment = _get_payment_for_update(db, order_id)
        if not payment:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=(
                    "Status order/payment tidak konsisten: payment tidak "
                    "ditemukan."
                ),
            )

        if order.status == OrderStatusEnum.PENDING_PAYMENT:
            if payment.status != PaymentStatusEnum.PENDING:
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail=(
                        "Payment harus berstatus PENDING sebelum pembatalan "
                        "order menunggu pembayaran."
                    ),
                )

            payment.status = PaymentStatusEnum.FAILED
            return _transition_order(
                db,
                order,
                OrderStatusEnum.CANCELLED,
                "Order dibatalkan sebelum pembayaran; payment ditandai FAILED.",
            )

        # PAID, ACCEPTED, PREPARING
        if payment.status != PaymentStatusEnum.SUCCESS:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=(
                    "Order belum memiliki pembayaran SUCCESS; pembatalan "
                    "tidak dapat dilakukan."
                ),
            )

        confirmed = bool(payload is not None and payload.confirm)
        if not confirmed:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=(
                    "Pembatalan order yang sudah dibayar memerlukan konfirmasi "
                    "eksplisit. Refund belum tersedia; pastikan Anda menerima "
                    "konsekuensi ini. Kirim {\"confirm\": true} untuk "
                    "melanjutkan."
                ),
            )

        return _transition_order(
            db,
            order,
            OrderStatusEnum.CANCELLED,
            "Order dibatalkan setelah pembayaran; refund belum diimplementasikan "
            "dan perlu ditindaklanjuti secara manual.",
        )
    except HTTPException:
        db.rollback()
        raise
    except Exception:
        db.rollback()
        raise
