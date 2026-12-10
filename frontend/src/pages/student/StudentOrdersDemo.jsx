// Mengambil Hooks React untuk mengelola state, efek samping, dan fungsi yang stabil.
import { useCallback, useEffect, useState } from "react";

// Mengambil API client untuk berkomunikasi dengan backend.
import api, { getErrorMessage } from "../../api/client";

// Komponen untuk menampilkan ringkasan item dan total pesanan.
import { OrderSummary } from "../../components/OrderSummary";

// Mengambil komponen UI yang digunakan pada halaman riwayat pesanan.
import {
  Alert,
  Badge,
  Button,
  EmptyState,
  FullScreenSpinner,
  Icon,
  Modal,
  PageHeader,
  StatusBadge,
} from "../../components/ui";

// Mengambil fungsi dan label untuk memformat tanggal, harga, tipe order, dan status pembayaran.
import {
  formatDateTime,
  formatRupiah,
  orderStatusNote,
  orderTypeLabels,
  paymentMethodLabels,
  paymentStatusLabels,
  paymentStatusTones,
} from "../../utils/format";


export function StudentOrders() {

  // Menyimpan daftar pesanan milik mahasiswa yang sedang login.
  const [orders, setOrders] = useState([]);

  // Menandakan apakah data pesanan sedang dimuat.
  const [loading, setLoading] = useState(true);

  // Menyimpan pesan error ketika gagal mengambil data.
  const [error, setError] = useState("");

  // Menyimpan pesan keberhasilan setelah suatu tindakan dilakukan.
  const [successMessage, setSuccessMessage] = useState("");

  // Menyimpan pesanan yang dipilih untuk dibatalkan.
  const [cancelTarget, setCancelTarget] = useState(null);

  // Mengontrol kondisi loading ketika proses pembatalan berlangsung.
  const [cancelLoading, setCancelLoading] = useState(false);

  // Menyimpan pesan error khusus ketika pembatalan gagal.
  const [cancelError, setCancelError] = useState("");


  // Fungsi untuk mengambil ulang riwayat pesanan dari backend.
  // useCallback menjaga referensi fungsi agar tidak berubah setiap render.
  const loadOrders = useCallback(async () => {

    setLoading(true);
    setError("");

    try {

      // Mengirim GET request ke endpoint riwayat pesanan.
      const { data } = await api.get("/v1/orders/");

      // Menyimpan data pesanan yang diterima dari backend.
      setOrders(data);

    } catch (err) {

      // Menampilkan pesan kesalahan jika request gagal.
      setError(getErrorMessage(err, "Gagal memuat riwayat pesanan."));

    } finally {

      // Menghentikan indikator loading setelah proses selesai.
      setLoading(false);
    }

  }, []);


  // Mengambil riwayat pesanan pertama kali ketika halaman dibuka.
  useEffect(() => {
    loadOrders();
  }, [loadOrders]);


  // Memperbarui riwayat pesanan secara otomatis setiap 10 detik.
  useEffect(() => {

    // Tidak menjalankan polling selama data awal masih dimuat.
    if (loading) return undefined;

    const intervalId = setInterval(() => {

      // Hanya mengambil data ketika halaman sedang terlihat oleh pengguna.
      if (document.visibilityState === "visible") {
        loadOrders();
      }

    }, 10000);

    // Membersihkan interval ketika komponen tidak digunakan lagi.
    return () => clearInterval(intervalId);

  }, [loading, loadOrders]);


  // Memeriksa apakah pesanan masih boleh dibatalkan.
  // Pembatalan hanya tersedia ketika statusnya PENDING_PAYMENT.
  function canCancel(order) {
    return order.status === "PENDING_PAYMENT";
  }


  // Menjalankan proses pembatalan pesanan.
  async function handleCancel() {

    // Menghentikan proses jika belum ada pesanan yang dipilih.
    if (!cancelTarget) return;

    setCancelLoading(true);
    setCancelError("");

    try {

      // Mengirim POST request untuk membatalkan pesanan berdasarkan ID.
      await api.post(`/v1/orders/${cancelTarget.id}/cancel/`, {});

      // Menampilkan notifikasi bahwa pesanan berhasil dibatalkan.
      setSuccessMessage(
        `Pesanan ${cancelTarget.order_number} berhasil dibatalkan.`
      );

      // Menutup modal pembatalan.
      setCancelTarget(null);

      // Memuat ulang data agar status pesanan terbaru ditampilkan.
      await loadOrders();

    } catch (err) {

      // Menampilkan pesan jika pembatalan gagal.
      setCancelError(getErrorMessage(err, "Gagal membatalkan pesanan."));

    } finally {

      // Menghentikan indikator loading pembatalan.
      setCancelLoading(false);
    }
  }


  return (
    <div className="page">

      {/* Header halaman yang menampilkan judul dan tombol refresh. */}
      <PageHeader
        title="Riwayat Pesanan"
        subtitle="Pantau status pesanan Anda. Data diperbarui otomatis setiap 10 detik."
        actions={
          <Button variant="secondary" onClick={loadOrders}>
            <Icon name="refresh" size={17} />
            Perbarui
          </Button>
        }
      />

      {/* Menampilkan notifikasi jika suatu tindakan berhasil. */}
      {successMessage && (
        <Alert
          tone="success"
          title="Update berhasil"
          onClose={() => setSuccessMessage("")}
        >
          {successMessage}
        </Alert>
      )}

      {/* Menampilkan notifikasi jika pengambilan riwayat gagal. */}
      {error && (
        <Alert
          tone="error"
          title="Tidak dapat memuat riwayat"
          onClose={() => setError("")}
        >
          {error}
        </Alert>
      )}

      {/* Menentukan tampilan berdasarkan kondisi data. */}
      {loading ? (

        // Tampilan loading ketika data sedang dimuat.
        <div className="panel">
          <FullScreenSpinner label="Memuat riwayat pesanan..." />
        </div>

      ) : orders.length === 0 ? (

        // Tampilan ketika mahasiswa belum memiliki pesanan.
        <div className="panel">
          <EmptyState
            icon={<Icon name="receipt" size={42} />}
            title="Belum ada pesanan"
          >
            Mulai pesanan Anda untuk melihat riwayat dan status order di sini.
          </EmptyState>
        </div>

      ) : (

        // Menampilkan seluruh pesanan dalam bentuk daftar kartu.
        <div className="order-list">
          {orders.map((order) => (

            // Setiap kartu mewakili satu pesanan.
            <article className="order-card" key={order.id}>

              <div className="order-head">
                <div>

                  {/* Menampilkan nomor pesanan. */}
                  <div className="order-id">{order.order_number}</div>

                  <div className="order-meta">

                    {/* Menampilkan nama tenant atau kantin. */}
                    <span>
                      <Icon name="store" size={14} /> {order.tenant_name}
                    </span>

                    {/* Menampilkan waktu pembuatan pesanan. */}
                    <span>
                      <Icon name="calendar" size={14} />{" "}
                      {formatDateTime(order.created_at)}
                    </span>

                    {/* Menampilkan tipe pesanan, seperti Instant atau Pre-Order. */}
                    <span>
                      {orderTypeLabels[order.order_type] || order.order_type}
                    </span>

                  </div>
                </div>

                {/* Menampilkan status pesanan dan informasi pembayaran. */}
                <div className="order-badges">

                  {/* Status proses pesanan. */}
                  <StatusBadge status={order.status} />

                  {/* Metode pembayaran yang digunakan. */}
                  <Badge tone="slate">
                    {paymentMethodLabels[order.payment?.method] ||
                      order.payment?.method}
                  </Badge>

                  {/* Status pembayaran dengan warna sesuai kondisinya. */}
                  <Badge
                    tone={paymentStatusTones[order.payment?.status] || "slate"}
                  >
                    {paymentStatusLabels[order.payment?.status] ||
                      order.payment?.status}
                  </Badge>

                </div>
              </div>

              {/* Menampilkan daftar item, jumlah, dan total pesanan. */}
              <OrderSummary order={order} />

              <div className="order-footer">

                {/* Menampilkan keterangan berdasarkan status pesanan. */}
                <span className="order-payment-note">
                  {orderStatusNote(order.status)}
                </span>

                {/* Tombol pembatalan hanya muncul jika pesanan masih bisa dibatalkan. */}
                {canCancel(order) && (
                  <Button
                    size="sm"
                    variant="danger"
                    onClick={() => setCancelTarget(order)}
                  >
                    <Icon name="x" size={15} />
                    Batalkan
                  </Button>
                )}

              </div>
            </article>
          ))}
        </div>
      )}

      {/* Modal konfirmasi pembatalan pesanan. */}
      <Modal
        open={Boolean(cancelTarget)}
        onClose={() => {
          // Modal tidak boleh ditutup ketika pembatalan masih diproses.
          if (!cancelLoading) setCancelTarget(null);
        }}
        title="Batalkan pesanan?"
        footer={
          <>
            {/* Tombol untuk membatalkan tindakan dan menutup modal. */}
            <Button
              variant="ghost"
              onClick={() => setCancelTarget(null)}
              disabled={cancelLoading}
            >
              Batal
            </Button>

            {/* Tombol untuk mengonfirmasi pembatalan. */}
            <Button
              variant="danger"
              onClick={handleCancel}
              loading={cancelLoading}
            >
              Ya, batalkan pesanan
            </Button>
          </>
        }
      >

        {/* Detail pesanan yang akan dibatalkan. */}
        {cancelTarget && (
          <div className="cancel-modal">

            <p>
              Pesanan <strong>{cancelTarget.order_number}</strong> akan
              dibatalkan dan pembayaran akan ditandai gagal. Tindakan ini tidak
              dapat dibatalkan.
            </p>

            {/* Menampilkan informasi tenant dan total pesanan. */}
            <div className="cancel-order-meta">
              <span>
                Tenant <strong>{cancelTarget.tenant_name}</strong>
              </span>
              <span>
                Total <strong>{formatRupiah(cancelTarget.total_amount)}</strong>
              </span>
            </div>

            {/* Menampilkan error jika proses pembatalan gagal. */}
            {cancelError && (
              <div className="alert alert-error" role="alert">
                {cancelError}
              </div>
            )}

          </div>
        )}
      </Modal>

    </div>
  );
}
