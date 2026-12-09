# Smart Canteen UI

**Kelompok:** RAI_Kelompok5  
**Jenis Proyek:** Aplikasi Pemesanan Makanan dan Minuman Berbasis Web  


---

## 1. Project Overview

### Latar Belakang
Kantin Universitas Indonesia menghadapi permasalahan antrean mahasiswa pada jam makan, kesulitan pengelolaan pesanan oleh penjual, serta belum tersedianya akses terpadu untuk melihat menu, harga, dan ketersediaan makanan dari berbagai tenant. **Smart Canteen UI** dikembangkan sebagai platform digital yang menghubungkan mahasiswa dengan tenant kantin UI agar proses pemesanan, pembayaran, dan pengambilan makanan menjadi lebih praktis dan terorganisasi.

### Tujuan
- Mempermudah mahasiswa melihat menu dari berbagai tenant.
- Mengurangi antrean pemesanan makanan.
- Mempermudah merchant mengelola menu dan pesanan.
- Memungkinkan pemesanan langsung (*Instant Order*) dan terjadwal (*Pre-Order*).
- Memberikan informasi status pesanan secara *real-time*.
- Menyediakan sistem pembayaran tunai (*Cash*) dan simulasi QRIS.

### Ruang Lingkup MVP
Versi MVP berfokus pada aplikasi web untuk tiga jenis pengguna (**Student**, **Merchant**, dan **Admin**) dengan *backend* Python, database relasional, *frontend* web, dan fitur pemesanan yang dapat diuji dari awal hingga selesai (*end-to-end*).

---

## 2. Technology Stack

| Komponen | Teknologi | Status |
| :--- | :--- | :--- |
| **Frontend** | React | Belum dibuat |
| **Backend** | Python + FastAPI | Sudah ada |
| **Database** | PostgreSQL | Sudah ada |
| **ORM** | SQLAlchemy 2.0 | Sudah digunakan |
| **Database Migration** | Alembic | Sudah ada |
| **Real-time** | WebSocket | Perlu implementasi/audit |
| **Authentication** | JWT | Fondasi sudah ada |
| **Payment** | Cash + QRIS Simulation | Perlu penyelesaian |
| **Version Control** | Git + GitHub | Sudah digunakan |

> **Keputusan Teknis:** SQLAlchemy dipertahankan untuk MVP karena *backend* yang sudah ada menggunakannya (Prisma tidak digunakan dalam implementasi saat ini). Integrasi *payment gateway* sungguhan tidak termasuk ruang lingkup MVP.

---

## 3. User Roles & Permissions

### 3.1 Student
Mahasiswa merupakan pengguna utama yang melakukan pemesanan:
- Registrasi dan login.
- Melihat daftar tenant, kategori, menu, harga, dan stok.
- Menambahkan menu ke keranjang dan membuat pesanan.
- Memilih *Instant Order* atau *Pre-Order*.
- Memilih metode pembayaran, memantau status pesanan, melihat riwayat pesanan, dan menerima notifikasi.

### 3.2 Merchant
Merchant merupakan penjual yang memiliki tenant kantin:
- Login, melihat *dashboard*, dan mengelola informasi profil tenant miliknya.
- Membuat, mengubah, menghapus menu, serta mengatur harga, stok, dan ketersediaan menu.
- Melihat pesanan masuk dari tenant miliknya, menerima/menolak pesanan, memperbarui status pesanan, dan mengonfirmasi pembayaran tunai.
- *Batasan:* Merchant tidak diperbolehkan mengakses data tenant lain.

### 3.3 Admin *(kewenangan dalam validasi sebelum implementasi final)*
Admin merupakan pengelola sistem:
- Melihat dan mengelola daftar pengguna serta tenant.
- Mengelola kategori menu.
- Memantau seluruh pesanan dan aktivitas sistem.

---

## 4. Functional Requirements

- **Authentication:** Registrasi dan login pengguna menggunakan *password hashing*, autentikasi JWT, serta hak akses yang disesuaikan dengan *role*.
- **Digital Menu:** Menampilkan daftar tenant kantin, kategori makanan/minuman, menu berdasarkan tenant, detail menu (nama, deskripsi, harga, gambar, stok), dan status ketersediaan (menu tidak tersedia tidak dapat dipesan).
- **Shopping Cart:** Mahasiswa dapat menambah, mengubah jumlah, dan menghapus menu dengan perhitungan subtotal dan total berdasarkan harga final dari database *backend*. **Aturan MVP:** Satu *checkout* hanya boleh berisi menu dari satu tenant (`tenant_id`).
- **Instant Order:** Pemesanan makanan untuk diproses secepatnya (pilih menu → keranjang → pilih Instant Order → checkout → merchant menerima & memproses → siap diambil → diambil mahasiswa).
- **Pre-Order:** Pemesanan dengan penentuan waktu pengambilan oleh mahasiswa yang divalidasi oleh sistem (aturan waktu minimum dan maksimum Pre-Order ditentukan pada tahap implementasi).
- **Merchant Dashboard:** Menyediakan ringkasan pesanan, daftar & detail pesanan masuk, informasi pembayaran, serta manajemen menu, stok, dan pengubahan status pesanan.
- **Order Tracking:** Menampilkan nomor pesanan, nama tenant, daftar menu, total pembayaran, metode pembayaran, status pesanan, dan waktu pengambilan.
- **Notification System:** Menyimpan notifikasi untuk pengguna (pesanan berhasil dibuat, diterima merchant, sedang diproses, siap diambil, atau dibatalkan).
- **Payment System:**
  - **Cash:** Pembayaran berstatus belum dibayar; mahasiswa membayar ketika mengambil pesanan dan merchant mengonfirmasi pembayaran agar status diperbarui.
  - **QRIS Simulation:** Menampilkan halaman pembayaran simulasi dengan QR/ilustrasi QRIS DEMO (bukan kode pembayaran sungguhan) dan tombol konfirmasi simulasi untuk memperbarui status menjadi `PAID` tanpa transaksi uang sungguhan.

---

## 5. Business Process & Order Lifecycle

Status pembayaran dipisahkan dari status pesanan agar sistem tidak mencampuradukkan proses transaksi dengan proses pembuatan makanan.

### 5.1 Order Status
Status yang tercantum dalam rancangan *backend*: `PENDING_PAYMENT`, `PAID`, `ACCEPTED`, `PREPARING`, `READY`, `COMPLETED` *(status pembatalan ditetapkan dan diverifikasi terhadap model aktual)*.

### 5.2 Rekomendasi Alur Status Pesanan
- **QRIS Simulasi:** `PENDING_PAYMENT` → `PAID` → `ACCEPTED` → `PREPARING` → `READY` → `COMPLETED`
- **Cash:** `PENDING_PAYMENT` → `ACCEPTED` → `PREPARING` → `READY` → `COMPLETED` *(pembayaran tunai dapat tetap berstatus `PENDING` saat diproses, lalu berubah menjadi `PAID` setelah merchant menerima pembayaran)*

### 5.3 Payment Status
- `PENDING` | `PAID` | `FAILED` | `REFUNDED` *(opsional, jika pembatalan dan pengembalian dana masuk ruang lingkup)*

---

## 6. Database Design

Database menggunakan **PostgreSQL** dengan **9 tabel utama**, menggunakan UUID untuk *primary key*, *foreign key* untuk integritas data, *password* dalam bentuk hash, tipe `decimal` untuk harga/subtotal, serta menyimpan *snapshot* harga pada detail pesanan saat *checkout*.

| Tabel | Tanggung Jawab | Relasi Utama |
| :--- | :--- | :--- |
| `users` | Data pengguna dan *role* | — |
| `tenants` | Data tenant kantin | `owner_id` → `users` |
| `categories` | Kategori menu | — |
| `menu_items` | Data menu | `tenant_id` → `tenants`, `category_id` → `categories` |
| `orders` | Data utama pesanan | `user_id` → `users`, `tenant_id` → `tenants` |
| `order_items` | Detail item pesanan & *snapshot* harga | `order_id` → `orders`, `menu_item_id` → `menu_items` |
| `payments` | Data pembayaran terpisah | `order_id` → `orders` |
| `order_status_history` | Riwayat perubahan status pesanan | `order_id` → `orders` |
| `notifications` | Data notifikasi pengguna | `user_id` → `users`, `order_id` → `orders` |

---

## 7. System Architecture

### 7.1 High-Level Architecture
```text
React Frontend ──(HTTP REST API)──▶ FastAPI Backend ──▶ SQLAlchemy ORM ──▶ PostgreSQL Database
       ▲                                  │
       └──────────(WebSocket)─────────────┘ (Pembaruan status pesanan secara real-time)
```

### 7.2 Struktur Direktori

**Backend Structure (Modular):**
```text
app/
├── core/               # Konfigurasi, database, security
├── models/             # SQLAlchemy models
├── schemas/            # Pydantic schemas
└── api/
    └── v1/
        ├── endpoints/  # Endpoint API
        └── router.py   # Penggabungan router
```

**Frontend Structure (Rencana):**
```text
src/
├── components/         # Komponen UI reusable
├── pages/              # Halaman aplikasi
├── layouts/            # Layout berdasarkan role
├── services/           # Komunikasi dengan backend
├── hooks/              # Custom React hooks
├── context/            # State global
└── routes/             # Routing dan proteksi halaman
```

---

## 8. API Modules

Rancangan kontrak API (endpoint aktual diverifikasi dari kode *backend* sebelum digunakan *frontend*):

| Modul | Fungsi |
| :--- | :--- |
| **Authentication** | Register, login, profile |
| **Users** | Manajemen pengguna |
| **Tenants** | Daftar dan detail tenant |
| **Categories** | Daftar dan pengelolaan kategori |
| **Menu** | CRUD menu dan ketersediaan |
| **Checkout** | Membuat pesanan |
| **Orders** | Daftar, detail, dan status pesanan |
| **Payments** | Konfirmasi pembayaran |
| **Notifications** | Daftar dan status notifikasi |
| **WebSocket** | Pembaruan status secara *real-time* |

---

## 9. Frontend Page Structure

Desain UI responsif agar dapat digunakan melalui laptop maupun *smartphone*:

- **9.1 Public Pages:** Login, Register.
- **9.2 Student Pages:** Student Dashboard, Tenant List, Tenant Detail, Menu Detail, Cart, Checkout, Payment, Order Tracking, Order History, Notifications, Profile.
- **9.3 Merchant Pages:** Merchant Dashboard, Order Management, Order Detail, Menu Management, Create Menu, Edit Menu, Tenant Profile.
- **9.4 Admin Pages:** Admin Dashboard, User Management, Tenant Management, Category Management, Order Monitoring.

---

## 10. Non-Functional Requirements

- **Security:** Password harus di-hash dan endpoint dilindungi autentikasi.
- **Authorization:** Pengguna hanya dapat mengakses data sesuai *role* dan kepemilikannya.
- **Data Integrity:** Transaksi *checkout* harus menjaga konsistensi data.
- **Usability:** Antarmuka mudah digunakan.
- **Maintainability:** Kode modular dan mudah dikembangkan.
- **Responsiveness:** Halaman dapat menyesuaikan ukuran layar.
- **Reliability:** Error API ditangani dengan baik.
- **Testing:** Fitur utama harus dapat diuji secara terpisah.

---

## 11. MVP Scope & Priorities

- **Prioritas P0 — Wajib untuk Demonstrasi:** Registrasi dan login, *role* (Student, Merchant, Admin), digital menu, tenant management, menu management, cart & checkout, *Instant Order*, *Pre-Order*, cash payment, QRIS simulation, merchant order management, *order status tracking*, dan riwayat pesanan.
- **Prioritas P1 — Setelah Fitur Utama Stabil:** WebSocket *real-time*, notification system yang lebih lengkap, dashboard statistik, penyempurnaan UI/UX, dan pengujian akses lintas tenant.
- **Prioritas P2 — Pengembangan Lanjutan:** Integrasi *payment gateway* sungguhan, QRIS sungguhan, fitur tambahan di luar kebutuhan MVP, dan pengembangan aplikasi *mobile* khusus.

---

## 12. Implementation Roadmap

| Fase | Fokus | Output |
| :--- | :--- | :--- |
| **0** | Blueprint reconstruction | Dokumen acuan |
| **1** | Backend audit | Daftar kondisi aktual |
| **2** | Backend stabilization | API stabil dan teruji |
| **3** | Frontend foundation | React berjalan |
| **4** | Authentication UI | Login dan register |
| **5** | Student module | Menu, cart, checkout |
| **6** | Merchant module | Dashboard dan pesanan |
| **7** | Admin module | Manajemen sistem |
| **8** | Payment & tracking | Pembayaran dan status |
| **9** | Real-time & notification | WebSocket dan notifikasi |
| **10** | Integration testing | Aplikasi terintegrasi |
| **11** | Finalization | Dokumentasi dan demo |

*(Fase dapat disesuaikan dengan hasil audit, kapasitas tim, dan deadline).*

---

## 13. Known Technical Issues & Audit Notes

Catatan pemeriksaan kode awal yang harus diverifikasi kembali terhadap kode terbaru sebelum perubahan dilakukan:
- Fungsi `check_order_access` pada order endpoint memiliki masalah akses merchant dan penggunaan variabel `db` yang belum tersedia dalam *scope* fungsi.
- Alur status pembayaran dan pesanan perlu diselaraskan.
- Validasi *checkout* perlu diperiksa lebih lanjut serta perbaikan *mutable default list* pada schema checkout.
- Konfigurasi `SECRET_KEY` masih memiliki *fallback* yang lemah.
- Pengujian fase 6 perlu dipisahkan dari database yang digunakan untuk pengembangan.
- Belum ada frontend React dan implementasi WebSocket belum dipastikan.

---

## 14. Definition of Done

MVP dinyatakan siap demonstrasi apabila:
- [ ] Student dapat mendaftar dan login.
- [ ] Merchant dapat login dan mengelola menu.
- [ ] Admin dapat mengakses fitur administrasi yang disepakati.
- [ ] Student dapat melihat tenant dan menu.
- [ ] Student dapat melakukan *checkout*.
- [ ] *Instant Order* berjalan.
- [ ] *Pre-Order* berjalan.
- [ ] *Cash payment* berjalan.
- [ ] *QRIS simulation* berjalan.
- [ ] Merchant dapat mengelola pesanan.
- [ ] Student dapat melihat perubahan status pesanan.
- [ ] Notifikasi utama dapat diterima.
- [ ] Hak akses antar-*role* berfungsi.
- [ ] Aplikasi *frontend* dan *backend* terintegrasi.
- [ ] Fitur utama telah diuji.
- [ ] Dokumentasi penggunaan tersedia.

---

## 15. Project Principles

1. Jangan membangun ulang fitur yang sudah berfungsi tanpa alasan teknis; lakukan audit sebelum mengubah kode.
2. *Backend* menjadi sumber kebenaran (*single source of truth*) untuk harga, stok, pembayaran, dan status pesanan — jangan mempercayai data harga dari *frontend*.
3. Setiap fitur harus memiliki tujuan dan kriteria selesai; prioritaskan MVP yang berfungsi sebelum fitur tambahan.
4. Perubahan database harus menggunakan **Alembic migration**.
5. Jangan memasukkan *credential* atau *secret* ke Git.
6. Semua perubahan harus memiliki *Git history* yang jelas dan setiap fase harus menghasilkan *handoff report*.

---

