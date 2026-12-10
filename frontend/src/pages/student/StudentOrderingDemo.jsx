// Mengambil Hooks React untuk state, efek, optimasi fungsi, dan perhitungan data.
import { useCallback, useEffect, useMemo, useState } from "react";

// Link digunakan untuk navigasi antarhalaman dan useNavigate untuk navigasi melalui fungsi.
import { Link, useNavigate } from "react-router-dom";

// API client untuk mengambil menu dan mengirim data pesanan ke backend.
import api, { getErrorMessage } from "../../api/client";

// Komponen modal checkout untuk mengonfirmasi pesanan.
import { CheckoutModal } from "../../components/CheckoutModal";

// Komponen keranjang khusus tampilan mobile.
import { MobileCartBar } from "../../components/MobileCartBar";

// Komponen untuk menampilkan ringkasan pesanan.
import { OrderSummary } from "../../components/OrderSummary";

// Komponen simulasi pembayaran QRIS.
import { QRISSimulation } from "../../components/QRISSimulation";

// Komponen UI yang digunakan pada halaman pemesanan.
import {
  Alert,
  Badge,
  Button,
  EmptyState,
  Icon,
  Modal,
  PageHeader,
  Spinner,
} from "../../components/ui";

// Fungsi untuk memformat tanggal, harga, dan label status.
import {
  formatDateTime,
  formatRupiah,
  orderStatusLabels,
  paymentMethodLabels,
  paymentStatusLabels,
} from "../../utils/format";


export function StudentOrdering() {

  // Digunakan untuk berpindah ke halaman lain.
  const navigate = useNavigate();

  // Menyimpan daftar tenant atau kantin yang tersedia.
  const [tenants, setTenants] = useState([]);

  // Menyimpan daftar kategori menu.
  const [categories, setCategories] = useState([]);

  // Menyimpan ID tenant yang sedang dipilih.
  const [tenantId, setTenantId] = useState("");

  // Menyimpan daftar menu dari tenant yang dipilih.
  const [menu, setMenu] = useState([]);

  // Menyimpan daftar item yang dimasukkan ke keranjang.
  const [cart, setCart] = useState([]);

  // Mengatur loading ketika data tenant dan kategori dimuat.
  const [loadingReference, setLoadingReference] = useState(true);

  // Mengatur loading ketika menu tenant dimuat.
  const [loadingMenu, setLoadingMenu] = useState(false);

  // Menyimpan error saat mengambil data tenant dan kategori.
  const [referenceError, setReferenceError] = useState("");

  // Menyimpan error saat mengambil menu.
  const [menuError, setMenuError] = useState("");

  // Digunakan untuk memicu pemuatan ulang menu.
  const [menuReloadKey, setMenuReloadKey] = useState(0);

  // Menyimpan pesan keberhasilan pembuatan pesanan.
  const [successMessage, setSuccessMessage] = useState("");

  // Mengontrol apakah modal checkout sedang terbuka.
  const [checkoutOpen, setCheckoutOpen] = useState(false);

  // Menyimpan data pesanan yang baru saja berhasil dibuat.
  const [placedOrder, setPlacedOrder] = useState(null);

  // Mengontrol proses konfirmasi pembayaran QRIS.
  const [paymentConfirming, setPaymentConfirming] = useState(false);

  // Menyimpan pesan error pembayaran QRIS.
  const [paymentError, setPaymentError] = useState("");

  // Menandakan apakah pembayaran QRIS sudah berhasil dikonfirmasi.
  const [paymentDone, setPaymentDone] = useState(false);


  // Mencari data tenant berdasarkan ID yang sedang dipilih.
  // useMemo mencegah pencarian diulang jika dependensinya tidak berubah.
  const selectedTenant = useMemo(
    () => tenants.find((tenant) => String(tenant.id) === tenantId) || null,
    [tenants, tenantId]
  );

  // Mengubah ID tenant dari string menjadi angka untuk kebutuhan API.
  const selectedTenantId = tenantId ? Number(tenantId) : null;


  // Mengambil data tenant dan kategori dari backend.
  const loadReference = useCallback(async () => {

    setLoadingReference(true);
    setReferenceError("");

    try {

      // Mengambil data tenant dan kategori secara bersamaan.
      // Promise.all membuat kedua request berjalan paralel.
      const [tenantsResponse, categoriesResponse] = await Promise.all([
        api.get("/v1/tenants/"),
        api.get("/v1/categories/"),
      ]);

      // Menyimpan data tenant dan kategori ke state.
      setTenants(tenantsResponse.data);
      setCategories(categoriesResponse.data);

      // Secara otomatis memilih tenant pertama jika belum ada pilihan.
      if (tenantsResponse.data.length > 0) {
        setTenantId((current) => current || String(tenantsResponse.data[0].id));
      } else {
        setTenantId("");
      }

    } catch (err) {

      // Menampilkan pesan error jika pengambilan data gagal.
      setReferenceError(
        getErrorMessage(err, "Gagal memuat data tenant dan kategori.")
      );

    } finally {

      // Menghentikan indikator loading.
      setLoadingReference(false);
    }

  }, []);


  // Memanggil loadReference ketika halaman pertama kali dibuka.
  useEffect(() => {
    loadReference();
  }, [loadReference]);


  // Mengambil menu sesuai tenant yang dipilih pengguna.
  useEffect(() => {

    // Jika belum ada tenant yang dipilih, kosongkan daftar menu.
    if (!selectedTenantId) {
      setMenu([]);
      setMenuError("");
      setLoadingMenu(false);
      return undefined;
    }

    // Penanda untuk mencegah respons request lama memperbarui state.
    let active = true;

    setLoadingMenu(true);
    setMenuError("");

    // Mengambil daftar menu berdasarkan ID tenant.
    api
      .get(`/v1/tenants/${selectedTenantId}/menu`)
      .then((response) => {

        // Menyimpan menu hanya jika efek masih aktif.
        if (active) setMenu(response.data);

      })
      .catch((err) => {

        // Menampilkan error hanya jika efek masih aktif.
        if (active) {
          setMenuError(getErrorMessage(err, "Gagal memuat menu tenant."));
        }

      })
      .finally(() => {

        // Menghentikan loading jika efek masih aktif.
        if (active) setLoadingMenu(false);
      });

    // Membersihkan efek agar respons request lama tidak mengubah state.
    return () => {
      active = false;
    };

  // Efek dijalankan ulang ketika tenant atau kunci reload berubah.
  }, [selectedTenantId, menuReloadKey]);


  // Mencari nama kategori berdasarkan ID kategori menu.
  const categoryName = useCallback(
    (categoryId) => {

      const category = categories.find(
        (item) => Number(item.id) === Number(categoryId)
      );

      // Jika kategori tidak ditemukan, tampilkan "Lainnya".
      return category?.name || "Lainnya";
    },
    [categories]
  );


  // Menghitung jumlah seluruh barang di keranjang.
  // Contoh: 2 nasi goreng + 1 es teh = 3 item.
  const cartCount = useMemo(
    () => cart.reduce((sum, item) => sum + item.quantity, 0),
    [cart]
  );

  // Menghitung total harga seluruh barang di keranjang.
  const cartTotal = useMemo(
    () => cart.reduce((sum, item) => sum + item.price * item.quantity, 0),
    [cart]
  );


  // Mengubah tenant yang dipilih.
  function handleTenantChange(nextTenantId) {

    setTenantId(nextTenantId);

    // Mengosongkan keranjang agar item dari tenant berbeda tidak tercampur.
    setCart([]);

    setSuccessMessage("");
  }


  // Menambahkan menu ke keranjang.
  function addToCart(item) {

    setCart((current) => {

      // Memeriksa apakah menu sudah ada di keranjang.
      const existing = current.find(
        (entry) => entry.menu_item_id === item.id
      );

      // Jika sudah ada, jumlahnya ditambah satu.
      if (existing) {
        return current.map((entry) =>
          entry.menu_item_id === item.id
            ? { ...entry, quantity: entry.quantity + 1 }
            : entry
        );
      }

      // Jika belum ada, tambahkan sebagai item baru.
      return [
        ...current,
        {
          menu_item_id: item.id,
          name: item.name,
          price: Number(item.price),
          quantity: 1,
        },
      ];
    });

    // Menghapus notifikasi lama setelah keranjang berubah.
    setSuccessMessage("");
  }


  // Mengubah jumlah barang di keranjang.
  // delta -1 berarti mengurangi, sedangkan +1 berarti menambah.
  function changeQuantity(menuItemId, delta) {

    setCart((current) =>
      current.flatMap((entry) => {

        // Item lain yang tidak dipilih tetap dipertahankan.
        if (entry.menu_item_id !== menuItemId) return [entry];

        const nextQuantity = entry.quantity + delta;

        // Jika jumlah masih lebih dari nol, perbarui jumlahnya.
        // Jika menjadi nol, item dihapus dari keranjang.
        return nextQuantity > 0 ? [{ ...entry, quantity: nextQuantity }] : [];
      })
    );
  }


  // Menghapus satu menu dari keranjang.
  function removeItem(menuItemId) {

    setCart((current) =>
      current.filter((entry) => entry.menu_item_id !== menuItemId)
    );
  }


  // Dipanggil ketika CheckoutModal berhasil membuat pesanan.
  function handleCheckoutSuccess(order) {

    // Menyimpan data pesanan yang dikembalikan backend.
    setPlacedOrder(order);

    // Menutup modal checkout.
    setCheckoutOpen(false);

    // Mengosongkan keranjang setelah pesanan berhasil dibuat.
    setCart([]);

    // Mereset informasi pembayaran.
    setPaymentError("");
    setPaymentDone(false);

    // Menampilkan nomor pesanan sebagai notifikasi.
    setSuccessMessage(`Pesanan ${order.order_number} berhasil dibuat.`);
  }


  // Mengirim konfirmasi pembayaran QRIS simulasi ke backend.
  async function handleConfirmQris() {

    // Menghentikan proses jika belum ada pesanan.
    if (!placedOrder) return;

    setPaymentConfirming(true);
    setPaymentError("");

    try {

      // Mengirim POST request untuk mengonfirmasi pembayaran QRIS.
      const { data } = await api.post(
        `/v1/orders/${placedOrder.id}/payments/qris/confirm/`
      );

      // Memperbarui data pesanan berdasarkan respons backend.
      setPlacedOrder(data);

      // Menandai bahwa konfirmasi pembayaran berhasil.
      setPaymentDone(true);

    } catch (err) {

      // Menampilkan error jika konfirmasi pembayaran gagal.
      setPaymentError(
        getErrorMessage(err, "Gagal mengonfirmasi pembayaran QRIS.")
      );

    } finally {

      // Menghentikan indikator proses pembayaran.
      setPaymentConfirming(false);
    }
  }


  // Menutup tampilan hasil pesanan dan membuka halaman riwayat.
  function handleViewHistory() {

    setPlacedOrder(null);

    navigate("/student/orders");
  }


  return (
    <div className="page student-ordering">

      {/* Header halaman pemesanan. */}
      <PageHeader
        title="Buat Pesanan"
        subtitle="Pilih tenant, jelajahi menu, kelola keranjang, lalu buat pesanan Anda."
        actions={
          <Link className="btn btn-secondary" to="/student/orders">
            <Icon name="receipt" size={17} />
            Riwayat Pesanan
          </Link>
        }
      />


      {/* Keranjang versi mobile agar mudah diakses pada layar kecil. */}
      <MobileCartBar
        items={cartCount}
        subtotal={cartTotal}

        // Disembunyikan ketika checkout atau hasil pesanan sedang ditampilkan.
        hidden={checkoutOpen || Boolean(placedOrder)}

        // Mengarahkan tampilan ke bagian keranjang.
        onViewCart={() => {

          // Memeriksa preferensi pengguna terhadap animasi.
          const reducedMotion = window
            .matchMedia("(prefers-reduced-motion: reduce)")
            .matches;

          // Menggulir halaman menuju keranjang.
          document
            .querySelector(".cart-panel")
            ?.scrollIntoView({
              behavior: reducedMotion ? "auto" : "smooth",
              block: "start",
            });
        }}

        // Membuka modal checkout.
        onCheckout={() => setCheckoutOpen(true)}
      />


      {/* Menampilkan notifikasi ketika pesanan berhasil dibuat. */}
      {successMessage && (
        <Alert
          tone="success"
          title="Pesanan berhasil dibuat"
          onClose={() => setSuccessMessage("")}
        >
          {successMessage}
        </Alert>
      )}


      {/* Menentukan tampilan berdasarkan kondisi pemuatan data. */}
      {loadingReference ? (

        // Tampilan loading saat mengambil data awal.
        <div className="panel loading-panel">
          <Spinner label="Memuat data..." />
        </div>

      ) : referenceError ? (

        // Tampilan error jika tenant atau kategori gagal dimuat.
        <div className="panel">
          <EmptyState
            icon={<Icon name="alert" size={42} />}
            title="Tidak dapat memuat data"
            action={
              <Button onClick={loadReference}>
                <Icon name="refresh" size={16} />
                Coba lagi
              </Button>
            }
          >
            {referenceError}
          </EmptyState>
        </div>

      ) : tenants.length === 0 ? (

        // Tampilan ketika tidak ada tenant yang tersedia.
        <div className="panel">
          <EmptyState
            icon={<Icon name="store" size={42} />}
            title="Belum ada tenant tersedia"
          >
            Saat ini tidak ada tenant aktif. Hubungi administrator untuk
            menambahkan canteen.
          </EmptyState>
        </div>

      ) : (

        // Tampilan utama halaman pemesanan.
        <div className="ordering-layout">

          <div className="ordering-main">

            {/* BAGIAN 1: Pemilihan tenant atau kantin. */}
            <section className="panel">

              <div className="section-heading">
                <div>
                  <h2>Tenant</h2>
                  <p>Pilih canteen untuk melihat menu.</p>
                </div>

                <Badge tone="slate">{tenants.length} tersedia</Badge>
              </div>

              {/* Menampilkan semua tenant yang tersedia. */}
              <div className="tenants-grid">
                {tenants.map((tenant) => (
                  <button
                    key={tenant.id}
                    type="button"

                    // Memberi tampilan khusus pada tenant yang dipilih.
                    className={`tenant-card ${
                      String(tenant.id) === tenantId ? "selected" : ""
                    }`}

                    // Mengubah tenant yang sedang dipilih.
                    onClick={() => handleTenantChange(String(tenant.id))}
                  >
                    <span className="tenant-icon">
                      <Icon name="building" size={22} />
                    </span>

                    <strong>{tenant.name}</strong>

                    <p>{tenant.description || "Tanpa deskripsi"}</p>

                    <span className="tenant-status">
                      {tenant.is_active ? "Aktif" : "Nonaktif"}
                    </span>
                  </button>
                ))}
              </div>
            </section>


            {/* BAGIAN 2: Menampilkan menu berdasarkan tenant terpilih. */}
            <section className="panel">

              <div className="section-heading">
                <div>
                  <h2>Menu</h2>
                  <p>
                    {selectedTenant?.name || "Tenant"} · pilih menu untuk
                    ditambahkan ke keranjang.
                  </p>
                </div>

                {/* Menampilkan jumlah menu atau indikator loading. */}
                {loadingMenu ? (
                  <Spinner label="Memuat..." />
                ) : (
                  <Badge tone="slate">{menu.length} item</Badge>
                )}
              </div>


              {/* Menentukan kondisi tampilan daftar menu. */}
              {loadingMenu ? (

                <div className="loading-panel">
                  <Spinner label="Memuat menu..." />
                </div>

              ) : menuError ? (

                // Tombol untuk mencoba mengambil menu kembali.
                <EmptyState
                  icon={<Icon name="alert" size={42} />}
                  title="Gagal memuat menu"
                  action={
                    <Button
                      size="sm"
                      onClick={() => setMenuReloadKey((key) => key + 1)}
                    >
                      <Icon name="refresh" size={16} />
                      Coba lagi
                    </Button>
                  }
                >
                  {menuError}
                </EmptyState>

              ) : menu.length === 0 ? (

                // Tampilan ketika tenant belum memiliki menu aktif.
                <EmptyState
                  icon={<Icon name="store" size={42} />}
                  title="Menu belum tersedia"
                >
                  Belum ada menu aktif untuk tenant ini.
                </EmptyState>

              ) : (

                // Menampilkan daftar menu dalam bentuk kartu.
                <div className="menu-grid">
                  {menu.map((item) => (
                    <article className="menu-card" key={item.id}>

                      <div className="menu-card-top">
                        <span className="menu-icon">
                          <Icon name="qr" size={22} />
                        </span>

                        {/* Menampilkan kategori setiap menu. */}
                        <Badge tone="slate">
                          {categoryName(item.category_id)}
                        </Badge>
                      </div>

                      <h3>{item.name}</h3>

                      <div className="menu-card-bottom">

                        {/* Menampilkan harga menu dalam format Rupiah. */}
                        <span className="price">
                          {formatRupiah(item.price)}
                        </span>

                        {/* Menambahkan menu ke keranjang. */}
                        <Button size="sm" onClick={() => addToCart(item)}>
                          <Icon name="plus" size={16} />
                          Tambah
                        </Button>
                      </div>

                    </article>
                  ))}
                </div>
              )}

            </section>
          </div>


          {/* BAGIAN 3: Keranjang pesanan. */}
          <aside className="cart-panel">

            <div className="cart-header">
              <div>
                <h2>Keranjang</h2>
                <span>{cartCount} item</span>
              </div>

              <Icon name="cart" size={24} />
            </div>


            {/* Jika keranjang kosong, tampilkan pesan. */}
            {cart.length === 0 ? (

              <EmptyState
                icon={<Icon name="cart" size={36} />}
                title="Keranjang kosong"
              >
                Pilih menu di sisi untuk memulai pesanan.
              </EmptyState>

            ) : (

              // Menampilkan seluruh menu yang telah dipilih.
              <div className="cart-items">
                {cart.map((item) => (
                  <div className="cart-item" key={item.menu_item_id}>

                    <div className="cart-item-info">

                      <span className="cart-item-name">{item.name}</span>

                      <span className="cart-item-price">
                        {formatRupiah(item.price)} / pcs
                      </span>

                    </div>


                    <div className="cart-item-right">

                      {/* Kontrol untuk mengubah jumlah barang. */}
                      <div className="qty">

                        {/* Mengurangi jumlah barang. */}
                        <button
                          type="button"
                          onClick={() =>
                            changeQuantity(item.menu_item_id, -1)
                          }
                          aria-label="Kurangi jumlah"
                        >
                          <Icon name="minus" size={14} />
                        </button>

                        <span>{item.quantity}</span>

                        {/* Menambah jumlah barang. */}
                        <button
                          type="button"
                          onClick={() =>
                            changeQuantity(item.menu_item_id, 1)
                          }
                          aria-label="Tambah jumlah"
                        >
                          <Icon name="plus" size={14} />
                        </button>

                      </div>


                      <div className="cart-item-bottom">

                        {/* Menampilkan subtotal per menu. */}
                        <span>
                          {formatRupiah(item.price * item.quantity)}
                        </span>

                        {/* Menghapus menu dari keranjang. */}
                        <button
                          type="button"
                          className="text-button"
                          onClick={() => removeItem(item.menu_item_id)}
                        >
                          Hapus
                        </button>

                      </div>
                    </div>

                  </div>
                ))}
              </div>
            )}


            {/* Menampilkan total seluruh pesanan. */}
            <div className="cart-total">
              <span>Total</span>
              <strong>{formatRupiah(cartTotal)}</strong>
            </div>


            {/* Membuka proses checkout. */}
            <Button
              className="btn-block"
              onClick={() => setCheckoutOpen(true)}
              disabled={cart.length === 0}
            >
              <Icon name="arrowRight" size={17} />
              Lanjut ke Checkout
            </Button>


            {/* Menjelaskan bahwa backend melakukan validasi ulang harga. */}
            <p className="cart-note">
              Total dihitung dari harga menu. Backend akan memvalidasi ulang
              saat checkout.
            </p>

          </aside>
        </div>
      )}


      {/* BAGIAN 4: Modal checkout untuk membuat pesanan. */}
      <CheckoutModal
        open={checkoutOpen}
        tenant={selectedTenant}
        cart={cart}
        onClose={() => setCheckoutOpen(false)}
        onSuccess={handleCheckoutSuccess}
      />


      {/* BAGIAN 5: Modal hasil pembuatan pesanan dan pembayaran. */}
      <Modal
        open={Boolean(placedOrder)}
        onClose={() => setPlacedOrder(null)}
        title={
          paymentDone
            ? "Pembayaran berhasil"
            : "Pesanan berhasil dibuat"
        }
        size="wide"
        footer={
          <>
            {/* Menutup modal hasil pesanan. */}
            <Button variant="ghost" onClick={() => setPlacedOrder(null)}>
              Tutup
            </Button>

            {/* Membuka halaman riwayat pesanan. */}
            <Button onClick={handleViewHistory}>
              Lihat riwayat pesanan
            </Button>
          </>
        }
      >

        {/* Menampilkan informasi pesanan yang berhasil dibuat. */}
        {placedOrder && (
          <div className="checkout-result">

            <div className="result-head">
              <div>

                {/* Status pembayaran ditampilkan berdasarkan kondisinya. */}
                <Badge tone={paymentDone ? "green" : "blue"}>
                  {paymentDone ? "Lunas" : "Menunggu pembayaran"}
                </Badge>

                <h3>{placedOrder.order_number}</h3>

                <p>
                  {placedOrder.tenant_name} ·{" "}
                  {formatDateTime(placedOrder.created_at)}
                </p>

              </div>

              <span className="result-total">
                {formatRupiah(placedOrder.total_amount)}
              </span>
            </div>


            {/* Ringkasan item yang sudah dipesan. */}
            <OrderSummary order={placedOrder} />


            {/* Menampilkan tampilan berdasarkan metode pembayaran. */}
            {placedOrder.payment?.method === "QRIS" ? (

              paymentDone ? (

                // Tampilan jika konfirmasi pembayaran QRIS berhasil.
                <Alert tone="success" title="Pembayaran QRIS simulasi berhasil">
                  Status order sekarang{" "}
                  <strong>{orderStatusLabels[placedOrder.status]}</strong>.
                  Anda dapat melihat detailnya di riwayat pesanan.
                </Alert>

              ) : (

                // Menampilkan komponen simulasi pembayaran QRIS.
                <QRISSimulation
                  order={placedOrder}
                  onConfirm={handleConfirmQris}
                  confirming={paymentConfirming}
                  error={paymentError}
                />

              )

            ) : (

              // Tampilan untuk pembayaran tunai atau CASH.
              <div className="cash-result">

                <Badge tone="amber">Menunggu konfirmasi merchant</Badge>

                <h3>Pesanan {placedOrder.order_number} berhasil dibuat</h3>

                <p>
                  Pembayaran tunai akan dikonfirmasi oleh merchant setelah
                  Anda menyelesaikan pembayaran di canteen.
                </p>

                <Alert tone="info">
                  Anda dapat membatalkan pesanan ini dari halaman riwayat
                  selama statusnya masih menunggu pembayaran.
                </Alert>

              </div>
            )}


            {/* Menampilkan status pesanan dan status pembayaran. */}
            <div className="result-meta">

              <span>
                Status order:{" "}
                <strong>
                  {orderStatusLabels[placedOrder.status] || placedOrder.status}
                </strong>
              </span>

              <span>
                Pembayaran:{" "}
                <strong>
                  {paymentMethodLabels[placedOrder.payment?.method] ||
                    placedOrder.payment?.method}
                  {" · "}
                  {paymentStatusLabels[placedOrder.payment?.status] ||
                    placedOrder.payment?.status}
                </strong>
              </span>

            </div>

          </div>
        )}
      </Modal>

    </div>
  );
}
