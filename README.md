# Proyek_akhir_sm1
## ddp1 kelompok 5 rai


# 8 - 15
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
