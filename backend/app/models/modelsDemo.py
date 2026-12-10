
# Mengambil datetime untuk mencatat waktu pembuatan data.
from datetime import datetime

# Mengimpor tipe kolom dan ForeignKey dari SQLAlchemy.
from sqlalchemy import (
    Column,
    Integer,
    String,
    Boolean,
    DateTime,
    ForeignKey,
    Numeric,
    Text,
    Enum as SQLEnum,
)

# Relationship digunakan untuk menghubungkan model antartabel.
from sqlalchemy.orm import relationship

# Base merupakan class dasar untuk seluruh model database.
from app.core.database import Base

# Modul enum digunakan untuk membuat pilihan nilai yang tetap.
import enum


# ============================================================
# 1. ENUM: ROLE PENGGUNA
# ============================================================

# Menentukan jenis pengguna yang tersedia dalam sistem.
class RoleEnum(str, enum.Enum):
    STUDENT = "STUDENT"    # Pengguna yang melakukan pemesanan.
    MERCHANT = "MERCHANT"  # Pengelola kantin.
    ADMIN = "ADMIN"        # Administrator sistem.


# ============================================================
# 2. ENUM: JENIS PESANAN
# ============================================================

# Menentukan jenis pemesanan yang dapat dipilih mahasiswa.
class OrderTypeEnum(str, enum.Enum):
    INSTANT = "INSTANT"      # Pesanan dibuat untuk diproses segera.
    PRE_ORDER = "PRE_ORDER"  # Pesanan dibuat untuk waktu pengambilan terjadwal.


# ============================================================
# 3. ENUM: STATUS PESANAN
# ============================================================

# Menentukan tahapan status dalam siklus hidup pesanan.
class OrderStatusEnum(str, enum.Enum):
    PENDING_PAYMENT = "PENDING_PAYMENT"  # Menunggu pembayaran.
    PAID = "PAID"                        # Pembayaran berhasil.
    ACCEPTED = "ACCEPTED"                # Pesanan diterima merchant.
    PREPARING = "PREPARING"              # Pesanan sedang disiapkan.
    READY = "READY"                      # Pesanan siap diambil.
    COMPLETED = "COMPLETED"              # Pesanan selesai.
    CANCELLED = "CANCELLED"              # Pesanan dibatalkan.


# ============================================================
# 4. ENUM: METODE PEMBAYARAN
# ============================================================

# Menentukan metode pembayaran yang tersedia.
class PaymentMethodEnum(str, enum.Enum):
    CASH = "CASH"  # Pembayaran tunai.
    QRIS = "QRIS"  # Pembayaran melalui simulasi QRIS.


# ============================================================
# 5. ENUM: STATUS PEMBAYARAN
# ============================================================

# Menentukan status proses pembayaran.
class PaymentStatusEnum(str, enum.Enum):
    PENDING = "PENDING"  # Pembayaran belum diselesaikan.
    SUCCESS = "SUCCESS"  # Pembayaran berhasil.
    FAILED = "FAILED"    # Pembayaran gagal atau ditandai gagal.


# ============================================================
# 6. MODEL USER
# ============================================================

# Mendefinisikan tabel users untuk menyimpan akun pengguna.
class User(Base):
    __tablename__ = "users"

    # ID unik pengguna sebagai primary key.
    id = Column(Integer, primary_key=True, index=True)

    # Nama pengguna, wajib diisi, maksimal 100 karakter.
    name = Column(String(100), nullable=False)

    # Email harus unik dan wajib diisi.
    email = Column(String(100), unique=True, index=True, nullable=False)

    # Menyimpan password yang sudah di-hash, bukan password asli.
    hashed_password = Column(String(255), nullable=False)

    # Role pengguna, secara default adalah STUDENT.
    role = Column(SQLEnum(RoleEnum), default=RoleEnum.STUDENT, nullable=False)

    # Mencatat waktu akun dibuat.
    created_at = Column(DateTime, default=datetime.utcnow)

    # Relasi ke daftar pesanan milik pengguna.
    orders = relationship("Order", back_populates="user")

    # Relasi ke notifikasi milik pengguna.
    notifications = relationship("Notification", back_populates="user")

    # Relasi ke daftar tenant yang dimiliki pengguna.
    tenants = relationship("Tenant", back_populates="owner")


# ============================================================
# 7. MODEL TENANT
# ============================================================

# Mendefinisikan tabel tenants untuk menyimpan data kantin.
class Tenant(Base):
    __tablename__ = "tenants"

    # ID unik tenant.
    id = Column(Integer, primary_key=True, index=True)

    # Nama kantin.
    name = Column(String(100), nullable=False)

    # Deskripsi kantin, boleh kosong.
    description = Column(Text, nullable=True)

    # Menentukan apakah kantin sedang aktif.
    is_active = Column(Boolean, default=True)

    # Menghubungkan tenant dengan pemiliknya di tabel users.
    owner_id = Column(Integer, ForeignKey("users.id"), nullable=True)

    # Relasi ke akun pemilik tenant.
    owner = relationship("User", back_populates="tenants")

    # Waktu pembuatan tenant.
    created_at = Column(DateTime, default=datetime.utcnow)

    # Relasi ke daftar menu yang dimiliki tenant.
    menu_items = relationship("MenuItem", back_populates="tenant")

    # Relasi ke daftar pesanan yang masuk ke tenant.
    orders = relationship("Order", back_populates="tenant")


# ============================================================
# 8. MODEL CATEGORY
# ============================================================

# Mendefinisikan tabel categories untuk kategori menu.
class Category(Base):
    __tablename__ = "categories"

    # ID unik kategori.
    id = Column(Integer, primary_key=True, index=True)

    # Nama kategori, misalnya makanan, minuman, atau snack.
    name = Column(String(50), nullable=False)

    # Relasi ke seluruh menu yang menggunakan kategori ini.
    menu_items = relationship("MenuItem", back_populates="category")


# ============================================================
# 9. MODEL MENU ITEM
# ============================================================

# Mendefinisikan tabel menu_items untuk menyimpan produk kantin.
class MenuItem(Base):
    __tablename__ = "menu_items"

    # ID unik menu.
    id = Column(Integer, primary_key=True, index=True)

    # Menghubungkan menu dengan tenant pemiliknya.
    tenant_id = Column(Integer, ForeignKey("tenants.id"), nullable=False)

    # Menghubungkan menu dengan kategorinya.
    category_id = Column(Integer, ForeignKey("categories.id"), nullable=False)

    # Nama makanan atau minuman.
    name = Column(String(100), nullable=False)

    # Harga menu dengan maksimal 10 digit dan 2 angka desimal.
    price = Column(Numeric(10, 2), nullable=False)

    # Menentukan apakah menu tersedia untuk dipesan.
    is_available = Column(Boolean, default=True)

    # URL gambar menu, boleh kosong.
    image_url = Column(String(255), nullable=True)

    # Relasi ke tenant pemilik menu.
    tenant = relationship("Tenant", back_populates="menu_items")

    # Relasi ke kategori menu.
    category = relationship("Category", back_populates="menu_items")

    # Relasi ke daftar item pesanan yang menggunakan menu ini.
    order_items = relationship("OrderItem", back_populates="menu_item")


# ============================================================
# 10. MODEL ORDER
# ============================================================

# Mendefinisikan tabel orders sebagai data utama pemesanan.
class Order(Base):
    __tablename__ = "orders"

    # ID unik pesanan.
    id = Column(Integer, primary_key=True, index=True)

    # Menghubungkan pesanan dengan pengguna yang membuatnya.
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)

    # Menghubungkan pesanan dengan kantin tujuan.
    tenant_id = Column(Integer, ForeignKey("tenants.id"), nullable=False)

    # Menyimpan jenis pesanan: INSTANT atau PRE_ORDER.
    # Default-nya adalah INSTANT.
    order_type = Column(
        SQLEnum(OrderTypeEnum),
        default=OrderTypeEnum.INSTANT,
        nullable=False,
    )

    # Menyimpan status pesanan.
    # Status awal secara default adalah PENDING_PAYMENT.
    status = Column(
        SQLEnum(OrderStatusEnum),
        default=OrderStatusEnum.PENDING_PAYMENT,
        nullable=False,
    )

    # Menyimpan jadwal pengambilan untuk pesanan terjadwal.
    # Bernilai kosong jika tidak ada jadwal khusus.
    scheduled_pickup_at = Column(DateTime, nullable=True)

    # Menyimpan total harga seluruh item pesanan.
    total_amount = Column(Numeric(10, 2), nullable=False)

    # Mencatat waktu pesanan dibuat.
    created_at = Column(DateTime, default=datetime.utcnow)

    # Membuat nomor pesanan otomatis berdasarkan ID.
    # Contoh: ORD-10.
    @property
    def order_number(self) -> str:
        return f"ORD-{self.id}" if self.id else ""

    # Mengambil nama tenant melalui relasi tenant.
    @property
    def tenant_name(self) -> str:
        return self.tenant.name if self.tenant else ""

    # Relasi ke pengguna yang membuat pesanan.
    user = relationship("User", back_populates="orders")

    # Relasi ke tenant tujuan pesanan.
    tenant = relationship("Tenant", back_populates="orders")

    # Relasi ke daftar item dalam pesanan.
    # Jika order dihapus, item-item terkait ikut dihapus.
    items = relationship(
        "OrderItem",
        back_populates="order",
        cascade="all, delete-orphan",
    )

    # Relasi ke data pembayaran.
    # uselist=False menunjukkan satu order memiliki satu payment.
    payment = relationship(
        "Payment",
        back_populates="order",
        uselist=False,
        cascade="all, delete-orphan",
    )

    # Relasi ke riwayat perubahan status pesanan.
    status_history = relationship(
        "OrderStatusHistory",
        back_populates="order",
        cascade="all, delete-orphan",
    )


# ============================================================
# 11. MODEL ORDER ITEM
# ============================================================

# Mendefinisikan tabel order_items untuk rincian setiap pesanan.
class OrderItem(Base):
    __tablename__ = "order_items"

    # ID unik item pesanan.
    id = Column(Integer, primary_key=True, index=True)

    # Menghubungkan item dengan pesanan utama.
    order_id = Column(Integer, ForeignKey("orders.id"), nullable=False)

    # Menghubungkan item dengan menu yang dipesan.
    menu_item_id = Column(Integer, ForeignKey("menu_items.id"), nullable=False)

    # Jumlah menu yang dipesan.
    quantity = Column(Integer, nullable=False)

    # Harga menu saat pesanan dibuat.
    # Disimpan agar rincian harga pesanan tetap tercatat.
    price = Column(Numeric(10, 2), nullable=False)

    # Catatan khusus untuk item, misalnya permintaan tanpa sambal.
    notes = Column(Text, nullable=True)

    # Relasi ke pesanan utama.
    order = relationship("Order", back_populates="items")

    # Relasi ke data menu.
    menu_item = relationship("MenuItem", back_populates="order_items")

    # Mengambil nama menu melalui relasi menu_item.
    @property
    def menu_item_name(self) -> str:
        return self.menu_item.name if self.menu_item else ""


# ============================================================
# 12. MODEL PAYMENT
# ============================================================

# Mendefinisikan tabel payments untuk data pembayaran pesanan.
class Payment(Base):
    __tablename__ = "payments"

    # ID unik pembayaran.
    id = Column(Integer, primary_key=True, index=True)

    # Menghubungkan pembayaran dengan order.
    # unique=True memastikan satu order hanya memiliki satu payment.
    order_id = Column(
        Integer,
        ForeignKey("orders.id"),
        unique=True,
        nullable=False,
    )

    # Menyimpan metode pembayaran: CASH atau QRIS.
    method = Column(SQLEnum(PaymentMethodEnum), nullable=False)

    # Menyimpan status pembayaran.
    # Default-nya adalah PENDING.
    status = Column(
        SQLEnum(PaymentStatusEnum),
        default=PaymentStatusEnum.PENDING,
        nullable=False,
    )

    # Menyimpan data teks QRIS jika diperlukan.
    qr_string = Column(Text, nullable=True)

    # Mencatat waktu pembayaran dibuat.
    created_at = Column(DateTime, default=datetime.utcnow)

    # Relasi kembali ke order yang dibayar.
    order = relationship("Order", back_populates="payment")


# ============================================================
# 13. MODEL ORDER STATUS HISTORY
# ============================================================

# Mendefinisikan tabel untuk mencatat riwayat perubahan status order.
class OrderStatusHistory(Base):
    __tablename__ = "order_status_history"

    # ID unik riwayat.
    id = Column(Integer, primary_key=True, index=True)

    # Menghubungkan riwayat dengan order terkait.
    order_id = Column(Integer, ForeignKey("orders.id"), nullable=False)

    # Menyimpan status order pada saat perubahan terjadi.
    status = Column(SQLEnum(OrderStatusEnum), nullable=False)

    # Menyimpan keterangan tambahan mengenai perubahan status.
    notes = Column(Text, nullable=True)

    # Mencatat waktu perubahan status.
    created_at = Column(DateTime, default=datetime.utcnow)

    # Relasi kembali ke order utama.
    order = relationship("Order", back_populates="status_history")


# ============================================================
# 14. MODEL NOTIFICATION
# ============================================================

# Mendefinisikan tabel notifications untuk menyimpan notifikasi pengguna.
class Notification(Base):
    __tablename__ = "notifications"

    # ID unik notifikasi.
    id = Column(Integer, primary_key=True, index=True)

    # Menghubungkan notifikasi dengan pengguna penerima.
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)

    # Judul notifikasi.
    title = Column(String(100), nullable=False)

    # Isi pesan notifikasi.
    message = Column(Text, nullable=False)

    # Menandakan apakah notifikasi sudah dibaca.
    is_read = Column(Boolean, default=False)

    # Mencatat waktu notifikasi dibuat.
    created_at = Column(DateTime, default=datetime.utcnow)

    # Relasi kembali ke pengguna penerima.
    user = relationship("User", back_populates="notifications")
