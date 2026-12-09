# Proyek_akhir_sm1
## ddp1 kelompok 5 rai


## 1. Project Overview

### Latar Belakang
Kantin Universitas Indonesia menghadapi kendala antrean mahasiswa pada jam makan, kesulitan pengelolaan pesanan oleh penjual, serta belum tersedianya akses terpadu untuk melihat menu, harga, dan ketersediaan makanan dari berbagai tenant. **Smart Canteen UI** hadir sebagai platform digital yang menghubungkan mahasiswa dengan tenant kantin UI agar proses pemesanan, pembayaran, dan pengambilan makanan menjadi lebih praktis dan terorganisasi.

### Tujuan
- Mempermudah mahasiswa melihat menu dari berbagai tenant.
- Mengurangi antrean pemesanan makanan.
- Mempermudah merchant mengelola menu dan pesanan.
- Memungkinkan pemesanan langsung (*Instant Order*) dan terjadwal (*Pre-Order*).
- Memberikan informasi status pesanan secara *real-time*.
- Menyediakan sistem pembayaran tunai (*Cash*) dan simulasi QRIS.

### Ruang Lingkup MVP
Aplikasi web yang dapat digunakan oleh tiga jenis pengguna (**Student**, **Merchant**, dan **Admin**) dengan *backend* Python, database relasional, *frontend* web, serta alur pemesanan yang dapat diuji *end-to-end*.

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

> **Catatan Teknis:** SQLAlchemy dipertahankan untuk MVP (tidak menggunakan Prisma), dan integrasi *payment gateway* sungguhan berada di luar ruang lingkup MVP.

---

## 3. User Roles & Permissions

### Student
- Registrasi dan login.
- Melihat daftar tenant, kategori, menu, harga, dan stok.
- Mengelola keranjang belanja dan membuat pesanan (*Instant Order* atau *Pre-Order*).
- Memilih metode pembayaran, melacak status pesanan, melihat riwayat, dan menerima notifikasi.

### Merchant
- Login dan mengelola informasi profil tenant miliknya.
- Membuat, mengubah, menghapus menu, serta mengatur harga, stok, dan ketersediaan.
- Melihat pesanan masuk khusus tenant miliknya (tidak dapat mengakses data tenant lain).
- Menerima/menolak pesanan, memperbarui status pesanan, dan mengonfirmasi pembayaran tunai.

### Admin *(dalam validasi final)*
- Melihat dan mengelola daftar pengguna serta tenant.
- Mengelola kategori menu.
- Memantau seluruh pesanan dan aktivitas sistem.

---

## 4. Functional Requirements

- **Authentication:** Registrasi dan login dengan *password hashing*, JWT, serta otorisasi berbasis *role*.
- **Digital Menu:** Menampilkan tenant, kategori, detail menu (nama, deskripsi, harga, gambar, stok), dan status ketersediaan (menu habis tidak dapat dipesan).
- **Shopping Cart:** Tambah/ubah/hapus item dengan perhitungan subtotal dan total dari harga *backend*. **Aturan MVP:** Satu *checkout* hanya boleh berisi menu dari satu tenant (`tenant_id`).
- **Instant Order:** Pemesanan untuk diproses secepatnya hingga siap diambil.
- **Pre-Order:** Pemesanan dengan penentuan waktu pengambilan yang divalidasi sistem.
- **Merchant Dashboard:** Ringkasan pesanan, daftar & detail pesanan masuk, status pembayaran, serta manajemen menu dan stok.
- **Order Tracking & Notifications:** Pelacakan nomor pesanan, tenant, item, total, metode bayar, status terkini, waktu pengambilan, dan riwayat notifikasi.
- **Payment System:**
  - **Cash:** Status awal belum dibayar; mahasiswa membayar saat pengambilan dan merchant mengonfirmasi pembayaran.
  - **QRIS Simulation:** Menampilkan halaman/ilustrasi QRIS DEMO dan tombol konfirmasi simulasi untuk mengubah status menjadi `PAID` (tanpa transaksi uang asli).

---

## 5. Business Process & Order Lifecycle

Status pesanan dan status pembayaran dipisahkan agar alur transaksi tidak tercampur dengan proses pembuatan makanan.

### Alur Status Pesanan (*Order Status*)
- **QRIS Simulasi:** `PENDING_PAYMENT` → `PAID` → `ACCEPTED` → `PREPARING` → `READY` → `COMPLETED`
- **Cash:** `PENDING_PAYMENT` → `ACCEPTED` → `PREPARING` → `READY` → `COMPLETED` *(pembayaran dapat tetap `PENDING` selama diproses hingga dibayar saat pengambilan)*

### Status Pembayaran (*Payment Status*)
- `PENDING` | `PAID` | `FAILED` | `REFUNDED` *(opsional)*

---

## 6. Database Design

Menggunakan **PostgreSQL** dengan **9 tabel utama**, UUID sebagai *primary key*, tipe `decimal` untuk nominal harga, serta penyimpanan *snapshot* harga pada detail item pesanan.

| Tabel | Tanggung Jawab |
| :--- | :--- |
| `users` | Data pengguna dan *role* |
| `tenants` | Data tenant kantin (`owner_id` → `users`) |
| `categories` | Kategori menu |
| `menu_items` | Data menu (`tenant_id` → `tenants`, `category_id` → `categories`) |
| `orders` | Data utama pesanan (`user_id` → `users`, `tenant_id` → `tenants`) |
| `order_items` | Detail item pesanan dan *snapshot* harga (`order_id`, `menu_item_id`) |
| `payments` | Data pembayaran terpisah (`order_id` → `orders`) |
| `order_status_history` | Riwayat perubahan status pesanan (`order_id` → `orders`) |
| `notifications` | Data notifikasi pengguna (`user_id`, `order_id`) |

---

## 7. System Architecture

### High-Level Architecture
```text
React Frontend ──(HTTP REST API)──▶ FastAPI Backend ──▶ SQLAlchemy ORM ──▶ PostgreSQL
       ▲                                  │
       └──────────(WebSocket)─────────────┘ (Pembaruan status pesanan real-time)


## API Modules

Daftar berikut merupakan rancangan kontrak API, bukan klaim bahwa semua endpoint sudah tersedia.

| Modul | Fungsi |
| --- | --- |
| Authentication | Register, login, profile |
| Users | Manajemen pengguna |
| Tenants | Daftar dan detail tenant |
| Categories | Daftar dan pengelolaan kategori |
| Menu | CRUD menu dan ketersediaan |
| Checkout | Membuat pesanan |
| Orders | Daftar, detail, dan status pesanan |
| Payments | Konfirmasi pembayaran |
| Notifications | Daftar dan status notifikasi |
| WebSocket | Pembaruan status secara real-time |

> Endpoint aktual harus diperiksa dari kode backend sebelum frontend menggunakannya.

---

## Frontend Page Structure

### Public Pages

- Login
- Register

### Student Pages

- Student Dashboard
- Tenant List
- Tenant Detail
- Menu Detail
- Cart
- Checkout
- Payment
- Order Tracking
- Order History
- Notifications
- Profile

### Merchant Pages

- Merchant Dashboard
- Order Management
- Order Detail
- Menu Management
- Create Menu
- Edit Menu
- Tenant Profile

### Admin Pages

- Admin Dashboard
- User Management
- Tenant Management
- Category Management
- Order Monitoring

Desain UI harus responsif agar dapat digunakan melalui laptop maupun smartphone.

---

## Non-Functional Requirements

Persyaratan kualitas yang diusulkan:

1. **Security:** password harus di-hash dan endpoint dilindungi autentikasi.
2. **Authorization:** pengguna hanya dapat mengakses data sesuai role dan kepemilikannya.
3. **Data Integrity:** transaksi checkout harus menjaga konsistensi data.
4. **Usability:** antarmuka mudah digunakan.
5. **Maintainability:** kode modular dan mudah dikembangkan.
6. **Responsiveness:** halaman dapat menyesuaikan ukuran layar.
7. **Reliability:** error API ditangani dengan baik.
8. **Testing:** fitur utama harus dapat diuji secara terpisah.

---

## MVP Scope & Priorities

### P0 — Wajib untuk Demonstrasi

- Registrasi dan login
- Role Student, Merchant, Admin
- Digital menu
- Tenant management
- Menu management
- Cart dan checkout
- Instant Order
- Pre-Order
- Cash payment
- QRIS simulation
- Merchant order management
- Order status tracking
- Riwayat pesanan

### P1 — Setelah Fitur Utama Stabil

- WebSocket real-time
- Notification system yang lebih lengkap
- Dashboard statistik
- Penyempurnaan UI/UX
- Pengujian akses lintas tenant

### P2 — Pengembangan Lanjutan

- Integrasi payment gateway sungguhan
- QRIS sungguhan
- Fitur tambahan di luar kebutuhan MVP
- Pengembangan aplikasi mobile khusus

---

## Implementation Roadmap

| Fase | Fokus | Output |
| --- | --- | --- |
| 0 | Blueprint reconstruction | Dokumen acuan |
| 1 | Backend audit | Daftar kondisi aktual |
| 2 | Backend stabilization | API stabil dan teruji |
| 3 | Frontend foundation | React berjalan |
| 4 | Authentication UI | Login dan register |
| 5 | Student module | Menu, cart, checkout |
| 6 | Merchant module | Dashboard dan pesanan |
| 7 | Admin module | Manajemen sistem |
| 8 | Payment & tracking | Pembayaran dan status |
| 9 | Real-time & notification | WebSocket dan notifikasi |
| 10 | Integration testing | Aplikasi terintegrasi |
| 11 | Finalization | Dokumentasi dan demo |

> Fase dapat disesuaikan dengan hasil audit, kapasitas tim, dan deadline.

---

## Known Technical Issues & Audit Notes

Berdasarkan pemeriksaan kode sebelumnya:

1. Fungsi `check_order_access` pada order endpoint memiliki masalah akses merchant dan penggunaan variabel `db` yang belum tersedia dalam scope fungsi.
2. Alur status pembayaran dan pesanan perlu diselaraskan.
3. Validasi checkout perlu diperiksa lebih lanjut.
4. Schema checkout menggunakan mutable default list yang perlu diperbaiki.
5. Konfigurasi `SECRET_KEY` masih memiliki fallback yang lemah.
6. Pengujian fase 6 perlu dipisahkan dari database yang digunakan untuk pengembangan.
7. Belum ada frontend React.
8. WebSocket belum dipastikan implementasinya.

> Catatan ini harus diverifikasi kembali terhadap kode terbaru sebelum perubahan dilakukan.

---

## Definition of Done

MVP dinyatakan siap demonstrasi apabila:

- [ ] Student dapat mendaftar dan login.
- [ ] Merchant dapat login dan mengelola menu.
- [ ] Admin dapat mengakses fitur administrasi yang disepakati.
- [ ] Student dapat melihat tenant dan menu.
- [ ] Student dapat melakukan checkout.
- [ ] Instant Order berjalan.
- [ ] Pre-Order berjalan.
- [ ] Cash payment berjalan.
- [ ] QRIS simulation berjalan.
- [ ] Merchant dapat mengelola pesanan.
- [ ] Student dapat melihat perubahan status pesanan.
- [ ] Notifikasi utama dapat diterima.
- [ ] Hak akses antar-role berfungsi.
- [ ] Aplikasi frontend dan backend terintegrasi.
- [ ] Fitur utama telah diuji.
- [ ] Dokumentasi penggunaan tersedia.

---

## Project Principles

1. Jangan membangun ulang fitur yang sudah berfungsi tanpa alasan teknis.
2. Audit sebelum mengubah kode.
3. Backend menjadi sumber kebenaran untuk harga, stok, pembayaran, dan status pesanan.
4. Jangan mempercayai data harga dari frontend.
5. Setiap fitur harus memiliki tujuan dan kriteria selesai.
6. Prioritaskan MVP yang berfungsi sebelum fitur tambahan.
7. Perubahan database harus menggunakan Alembic migration.
8. Jangan memasukkan credential atau secret ke Git.
9. Semua perubahan harus memiliki Git history yang jelas.
10. Setiap fase harus menghasilkan handoff report.
