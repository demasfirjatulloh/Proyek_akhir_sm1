from typing import List

# Komponen utama FastAPI untuk membuat endpoint, dependency,
# menangani error, dan menentukan HTTP status.
from fastapi import APIRouter, Depends, HTTPException, status

# Session digunakan untuk mengakses database melalui SQLAlchemy.
from sqlalchemy.orm import Session

# Mengambil identitas pengguna yang login dan memeriksa role pengguna.
from app.api.v1.endpoints.auth import get_current_user, require_any_role

# Dependency untuk mendapatkan koneksi database.
from app.core.database import get_db

# Mengimpor model database dan enum yang digunakan dalam pengelolaan order.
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

# Schema untuk validasi request pembatalan dan format response order.
from app.schemas.order import OrderCancelRequest, OrderResponse


# Membuat router khusus untuk seluruh endpoint order.
# Semua URL dalam router ini menggunakan awalan /orders.
router = APIRouter(prefix="/orders", tags=["Orders"])


# ============================================================
# 1. FUNGSI PENGAMBILAN DATA ORDER
# ============================================================

# Mengambil satu order berdasarkan ID dari database.
def get_order(db: Session, order_id: int):
    return db.query(Order).filter(Order.id == order_id).first()


# ============================================================
# 2. VALIDASI HAK AKSES ORDER
# ============================================================

# Memeriksa apakah pengguna memiliki izin untuk mengakses order.
def check_order_access(db: Session, order: Order, current_user: User):
    """Validate that current_user has access to this order."""

    # Admin memiliki akses ke seluruh order.
    if current_user.role == RoleEnum.ADMIN:
        return

    # Merchant hanya boleh mengakses order dari tenant miliknya.
    if current_user.role == RoleEnum.MERCHANT:
        tenant = db.query(Tenant).filter(
            Tenant.id == order.tenant_id
        ).first()

        # Tolak akses jika tenant tidak ditemukan atau bukan milik merchant.
        if not tenant or tenant.owner_id != current_user.id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Anda hanya dapat mengakses order untuk tenant milik Anda.",
            )
        return

    # Student hanya boleh mengakses order yang dibuat olehnya sendiri.
    if current_user.role == RoleEnum.STUDENT:
        if order.user_id == current_user.id:
            return

    # Jika tidak memenuhi aturan akses, kirim error 403.
    raise HTTPException(
        status_code=status.HTTP_403_FORBIDDEN,
        detail="Anda tidak memiliki akses ke order ini.",
    )


# Mengambil order sekaligus mengunci baris database selama transaksi.
# Tujuannya membantu mencegah perubahan bersamaan pada order yang sama.
def _get_order_for_update(db: Session, order_id: int) -> Order | None:
    return (
        db.query(Order)
        .filter(Order.id == order_id)
        .with_for_update()
        .first()
    )


# Mengambil dan mengunci data pembayaran berdasarkan ID order.
def _get_payment_for_update(db: Session, order_id: int) -> Payment | None:
    return (
        db.query(Payment)
        .filter(Payment.order_id == order_id)
        .with_for_update()
        .first()
    )


# Mengambil data tenant yang terkait dengan suatu order.
def _get_tenant(db: Session, order: Order) -> Tenant | None:
    return db.query(Tenant).filter(Tenant.id == order.tenant_id).first()


# Memastikan pengguna adalah admin atau merchant pemilik tenant.
def _assert_merchant_access(
    db: Session,
    order: Order,
    current_user: User,
) -> None:

    # Admin dapat mengakses semua tenant.
    if current_user.role == RoleEnum.ADMIN:
        return

    # Mengambil tenant yang memiliki order tersebut.
    tenant = _get_tenant(db, order)

    # Jika tenant tidak ditemukan, kirim error 404.
    if not tenant:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Tenant tidak ditemukan.",
        )

    # Merchant hanya dapat mengelola tenant miliknya sendiri.
    if tenant.owner_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Anda hanya dapat mengelola order untuk tenant milik Anda.",
        )


# Memeriksa hak akses pengguna berdasarkan role.
def _assert_order_access(db: Session, order: Order, current_user: User) -> None:
    """Allow owner, tenant merchant, or admin to access an existing order."""

    # Admin boleh mengakses semua order.
    if current_user.role == RoleEnum.ADMIN:
        return

    # Student hanya boleh mengakses order miliknya sendiri.
    if current_user.role == RoleEnum.STUDENT:
        if order.user_id != current_user.id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Anda hanya dapat membatalkan order milik Anda.",
            )
        return

    # Merchant harus merupakan pemilik tenant terkait.
    if current_user.role == RoleEnum.MERCHANT:
        _assert_merchant_access(db, order, current_user)
        return

    # Menolak role yang tidak dikenal.
    raise HTTPException(
        status_code=status.HTTP_403_FORBIDDEN,
        detail="Role pengguna tidak dikenal.",
    )


# Aturan akses untuk membatalkan order yang belum dibayar.
def _assert_pending_cancel_access(order: Order, current_user: User) -> None:

    # Hanya student pemilik order yang boleh membatalkannya.
    if current_user.role == RoleEnum.STUDENT and order.user_id == current_user.id:
        return

    raise HTTPException(
        status_code=status.HTTP_403_FORBIDDEN,
        detail=(
            "Hanya student pemilik order yang dapat membatalkan order "
            "menunggu pembayaran."
        ),
    )


# Aturan akses untuk membatalkan order yang sudah dibayar.
def _assert_paid_cancel_access(
    db: Session,
    order: Order,
    current_user: User,
) -> None:

    # Admin boleh membatalkan order yang sudah dibayar.
    if current_user.role == RoleEnum.ADMIN:
        return

    # Student tidak boleh membatalkan order yang sudah dibayar.
    if current_user.role == RoleEnum.STUDENT:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=(
                "Order yang sudah dibayar hanya dapat dibatalkan oleh "
                "merchant/admin."
            ),
        )

    # Merchant hanya boleh membatalkan order dari tenant miliknya.
    if current_user.role == RoleEnum.MERCHANT:
        _assert_merchant_access(db, order, current_user)
        return

    raise HTTPException(
        status_code=status.HTTP_403_FORBIDDEN,
        detail="Role pengguna tidak dikenal.",
    )


# ============================================================
# 3. PERUBAHAN STATUS ORDER DAN RIWAYATNYA
# ============================================================

# Mengubah status order sekaligus mencatat riwayat perubahan.
def _transition_order(
    db: Session,
    order: Order,
    new_status: OrderStatusEnum,
    notes: str,
) -> Order:

    # Memperbarui status order.
    order.status = new_status

    # Menambahkan catatan perubahan ke tabel OrderStatusHistory.
    db.add(
        OrderStatusHistory(
            order_id=order.id,
            status=new_status,
            notes=notes,
        )
    )

    try:
        # Menyimpan perubahan ke database.
        db.commit()
    except Exception:
        # Membatalkan transaksi jika terjadi kegagalan.
        db.rollback()
        raise

    # Memuat ulang order beserta data item, pembayaran, dan tenant.
    db.refresh(order, attribute_names=["items", "payment", "tenant"])

    return order


# Fungsi umum untuk mengubah status order oleh merchant/admin.
# Digunakan kembali oleh endpoint preparing, ready, dan complete.
def _change_status_as_merchant(
    db: Session,
    order_id: int,
    current_user: User,
    new_status: OrderStatusEnum,
    allowed_from: set[OrderStatusEnum],
    label: str,
) -> Order:

    try:
        # Mengambil dan mengunci order.
        order = _get_order_for_update(db, order_id)

        if not order:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Order tidak ditemukan.",
            )

        # Memastikan merchant memiliki akses ke tenant terkait.
        _assert_merchant_access(db, order, current_user)

        # Memastikan status order saat ini sesuai dengan aturan.
        if order.status not in allowed_from:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=(
                    "Order tidak dapat diubah pada status "
                    f"{order.status.value}."
                ),
            )

        # Mengambil dan mengunci data pembayaran.
        payment = _get_payment_for_update(db, order_id)

        if not payment:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Payment tidak ditemukan.",
            )

        # Order hanya dapat diproses jika pembayaran berhasil.
        if payment.status != PaymentStatusEnum.SUCCESS:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Order belum memiliki pembayaran berhasil.",
            )

        # Menentukan apakah perubahan dilakukan oleh admin atau merchant.
        actor = "admin" if current_user.role == RoleEnum.ADMIN else "merchant"

        # Mengubah status dan menyimpan riwayatnya.
        return _transition_order(
            db,
            order,
            new_status,
            f"Order {label} oleh {actor} {current_user.email}.",
        )

    except HTTPException:
        # Rollback jika terjadi error HTTP.
        db.rollback()
        raise

    except Exception:
        # Rollback jika terjadi error lainnya.
        db.rollback()
        raise


# ============================================================
# 4. ENDPOINT MENAMPILKAN DAFTAR ORDER
# ============================================================

# GET /orders/
# Mengambil daftar order berdasarkan role pengguna.
@router.get("/", response_model=List[OrderResponse])
def list_orders(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):

    # Admin dapat melihat seluruh order.
    if current_user.role == RoleEnum.ADMIN:
        orders = db.query(Order).order_by(Order.id.desc()).all()

    # Merchant hanya melihat order dari tenant yang dimilikinya.
    elif current_user.role == RoleEnum.MERCHANT:
        tenant_ids = [t.id for t in current_user.tenants]

        orders = (
            db.query(Order)
            .filter(Order.tenant_id.in_(tenant_ids))
            .order_by(Order.id.desc())
            .all()
        )

    # Student hanya melihat order miliknya sendiri.
    else:
        orders = (
            db.query(Order)
            .filter(Order.user_id == current_user.id)
            .order_by(Order.id.desc())
            .all()
        )

    # Mengembalikan daftar order dalam format OrderResponse.
    return orders


# ============================================================
# 5. ENDPOINT MENAMPILKAN DETAIL ORDER
# ============================================================

# GET /orders/{order_id}/
# Mengambil detail satu order berdasarkan ID.
@router.get("/{order_id}/", response_model=OrderResponse)
def get_order_detail(
    order_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):

    # Mencari order berdasarkan ID.
    order = get_order(db, order_id)

    # Jika tidak ditemukan, kirim error 404.
    if not order:
        raise HTTPException(status_code=404, detail="Order tidak ditemukan.")

    # Memastikan pengguna memiliki izin untuk mengakses order.
    check_order_access(db, order, current_user)

    # Mengembalikan detail order.
    return order


# ============================================================
# 6. ENDPOINT MENERIMA ORDER
# ============================================================

# POST /orders/{order_id}/accept/
# Merchant/admin menerima order yang sudah dibayar.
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

    # Hanya admin dan merchant yang boleh menjalankan endpoint ini.
    current_user: User = Depends(
        require_any_role(RoleEnum.ADMIN, RoleEnum.MERCHANT)
    ),

    db: Session = Depends(get_db),
):
    """Merchant/admin accepts a PAID order."""

    try:
        # Mengambil dan mengunci order.
        order = _get_order_for_update(db, order_id)

        if not order:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Order tidak ditemukan.",
            )

        # Memastikan merchant memiliki akses ke tenant.
        _assert_merchant_access(db, order, current_user)

        # Mengambil dan mengunci data pembayaran.
        payment = _get_payment_for_update(db, order_id)

        if not payment:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Payment tidak ditemukan.",
            )

        # Order yang masih menunggu pembayaran tidak boleh diterima.
        if order.status == OrderStatusEnum.PENDING_PAYMENT:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=(
                    "Order belum dibayar. Konfirmasi pembayaran "
                    "terlebih dahulu."
                ),
            )

        # Memastikan status order adalah PAID.
        if order.status != OrderStatusEnum.PAID:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=(
                    "Order tidak dapat diterima pada status "
                    f"{order.status.value}."
                ),
            )

        # Memastikan pembayaran berstatus SUCCESS.
        if payment.status != PaymentStatusEnum.SUCCESS:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Order belum memiliki pembayaran berhasil.",
            )

        # Menentukan aktor yang melakukan perubahan.
        actor = "admin" if current_user.role == RoleEnum.ADMIN else "merchant"

        # Mengubah status order menjadi ACCEPTED dan mencatat riwayatnya.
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


# ============================================================
# 7. ENDPOINT MEMULAI PERSIAPAN ORDER
# ============================================================

# POST /orders/{order_id}/preparing/
# Mengubah status ACCEPTED menjadi PREPARING.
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

    # Memanggil fungsi umum perubahan status.
    return _change_status_as_merchant(
        db,
        order_id,
        current_user,
        OrderStatusEnum.PREPARING,  # Status tujuan.
        {OrderStatusEnum.ACCEPTED},  # Status awal yang diizinkan.
        "mempersiapkan",
    )


# ============================================================
# 8. ENDPOINT MENANDAI ORDER SIAP DIAMBIL
# ============================================================

# POST /orders/{order_id}/ready/
# Mengubah status PREPARING menjadi READY.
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
        OrderStatusEnum.READY,  # Status tujuan.
        {OrderStatusEnum.PREPARING},  # Status awal yang diizinkan.
        "menandai siap ambil",
    )


# ============================================================
# 9. ENDPOINT MENYELESAIKAN ORDER
# ============================================================

# POST /orders/{order_id}/complete/
# Mengubah status READY menjadi COMPLETED.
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
        OrderStatusEnum.COMPLETED,  # Status tujuan.
        {OrderStatusEnum.READY},  # Status awal yang diizinkan.
        "menyelesaikan",
    )


# ============================================================
# 10. ENDPOINT MEMBATALKAN ORDER
# ============================================================

# POST /orders/{order_id}/cancel/
# Membatalkan order dengan memeriksa status pembayaran dan hak akses.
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

    # Data konfirmasi pembatalan dari pengguna.
    payload: OrderCancelRequest | None = None,

    # Mengambil identitas pengguna yang sedang login.
    current_user: User = Depends(get_current_user),

    # Mengambil koneksi database.
    db: Session = Depends(get_db),
):
    try:
        # Mengambil dan mengunci order.
        order = _get_order_for_update(db, order_id)

        if not order:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Order tidak ditemukan.",
            )

        # Order yang sudah dibatalkan tidak bisa dibatalkan kembali.
        if order.status == OrderStatusEnum.CANCELLED:
            _assert_order_access(db, order, current_user)
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Order sudah dibatalkan.",
            )

        # Order READY dan COMPLETED tidak dapat dibatalkan.
        if order.status in (
            OrderStatusEnum.READY,
            OrderStatusEnum.COMPLETED,
        ):

            # Student tidak boleh membatalkan order yang sudah dibayar.
            if current_user.role == RoleEnum.STUDENT:
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail=(
                        "Order yang sudah dibayar hanya dapat dibatalkan "
                        "oleh merchant/admin."
                    ),
                )

            # Memastikan pengguna memiliki hak akses.
            _assert_order_access(db, order, current_user)

            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Order READY atau COMPLETED tidak dapat dibatalkan.",
            )

        # Jika order belum dibayar, hanya student pemiliknya yang boleh
        # membatalkan pesanan.
        if order.status == OrderStatusEnum.PENDING_PAYMENT:
            _assert_pending_cancel_access(order, current_user)

        # Jika order sudah dibayar atau sedang diproses,
        # hanya merchant pemilik tenant atau admin yang boleh membatalkan.
        elif order.status in (
            OrderStatusEnum.PAID,
            OrderStatusEnum.ACCEPTED,
            OrderStatusEnum.PREPARING,
        ):
            _assert_paid_cancel_access(db, order, current_user)

        else:
            # Menolak status yang tidak termasuk kondisi pembatalan.
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=(
                    "Order tidak dapat dibatalkan pada status "
                    f"{order.status.value}."
                ),
            )

        # Mengambil dan mengunci data pembayaran.
        payment = _get_payment_for_update(db, order_id)

        if not payment:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=(
                    "Status order/payment tidak konsisten: payment tidak "
                    "ditemukan."
                ),
            )

        # ----------------------------------------------------
        # KONDISI 1: ORDER BELUM DIBAYAR
        # ----------------------------------------------------
        if order.status == OrderStatusEnum.PENDING_PAYMENT:

            # Memastikan pembayaran masih berstatus PENDING.
            if payment.status != PaymentStatusEnum.PENDING:
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail=(
                        "Payment harus berstatus PENDING sebelum pembatalan "
                        "order menunggu pembayaran."
                    ),
                )

            # Menandai pembayaran sebagai FAILED karena order dibatalkan.
            payment.status = PaymentStatusEnum.FAILED

            # Mengubah status order menjadi CANCELLED dan mencatat riwayat.
            return _transition_order(
                db,
                order,
                OrderStatusEnum.CANCELLED,
                "Order dibatalkan sebelum pembayaran; payment ditandai FAILED.",
            )

        # ----------------------------------------------------
        # KONDISI 2: ORDER SUDAH DIBAYAR
        # Status yang mungkin: PAID, ACCEPTED, PREPARING.
        # ----------------------------------------------------

        # Memastikan pembayaran benar-benar berhasil.
        if payment.status != PaymentStatusEnum.SUCCESS:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=(
                    "Order belum memiliki pembayaran SUCCESS; pembatalan "
                    "tidak dapat dilakukan."
                ),
            )

        # Memeriksa apakah pengguna memberikan konfirmasi eksplisit.
        confirmed = bool(payload is not None and payload.confirm)

        # Jika belum ada konfirmasi, proses pembatalan ditolak.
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

        # Jika seluruh syarat terpenuhi, ubah status order menjadi CANCELLED.
        # Pembayaran tetap SUCCESS karena fitur refund belum tersedia.
        return _transition_order(
            db,
            order,
            OrderStatusEnum.CANCELLED,
            "Order dibatalkan setelah pembayaran; refund belum diimplementasikan "
            "dan perlu ditindaklanjuti secara manual.",
        )

    except HTTPException:
        # Membatalkan transaksi jika terjadi error HTTP.
        db.rollback()
        raise

    except Exception:
        # Membatalkan transaksi jika terjadi error lainnya.
        db.rollback()
        raise
