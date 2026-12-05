import { useCallback, useEffect, useState } from "react";
import api, { getErrorMessage } from "../../api/client";
import { OrderSummary } from "../../components/OrderSummary";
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
import {
  formatDateTime,
  formatRupiah,
  orderTypeLabels,
  paymentMethodLabels,
  paymentStatusLabels,
  paymentStatusTones,
} from "../../utils/format";

export function StudentOrders() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelLoading, setCancelLoading] = useState(false);
  const [cancelError, setCancelError] = useState("");

  const loadOrders = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const { data } = await api.get("/v1/orders/");
      setOrders(data);
    } catch (err) {
      setError(getErrorMessage(err, "Gagal memuat riwayat pesanan."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  useEffect(() => {
    if (loading) return undefined;

    const intervalId = setInterval(() => {
      if (document.visibilityState === "visible") {
        loadOrders();
      }
    }, 10000);

    return () => clearInterval(intervalId);
  }, [loading, loadOrders]);

  function canCancel(order) {
    return order.status === "PENDING_PAYMENT";
  }

  async function handleCancel() {
    if (!cancelTarget) return;

    setCancelLoading(true);
    setCancelError("");

    try {
      await api.post(`/v1/orders/${cancelTarget.id}/cancel/`, {});
      setSuccessMessage(
        `Pesanan ${cancelTarget.order_number} berhasil dibatalkan.`
      );
      setCancelTarget(null);
      await loadOrders();
    } catch (err) {
      setCancelError(getErrorMessage(err, "Gagal membatalkan pesanan."));
    } finally {
      setCancelLoading(false);
    }
  }

  return (
    <div className="page">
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

      {successMessage && (
        <Alert
          tone="success"
          title="Update berhasil"
          onClose={() => setSuccessMessage("")}
        >
          {successMessage}
        </Alert>
      )}

      {error && (
        <Alert
          tone="error"
          title="Tidak dapat memuat riwayat"
          onClose={() => setError("")}
        >
          {error}
        </Alert>
      )}

      {loading ? (
        <div className="panel">
          <FullScreenSpinner label="Memuat riwayat pesanan..." />
        </div>
      ) : orders.length === 0 ? (
        <div className="panel">
          <EmptyState
            icon={<Icon name="receipt" size={42} />}
            title="Belum ada pesanan"
          >
            Mulai pesanan Anda untuk melihat riwayat dan status order di sini.
          </EmptyState>
        </div>
      ) : (
        <div className="order-list">
          {orders.map((order) => (
            <article className="order-card" key={order.id}>
              <div className="order-head">
                <div>
                  <div className="order-id">{order.order_number}</div>
                  <div className="order-meta">
                    <span>
                      <Icon name="store" size={14} /> {order.tenant_name}
                    </span>
                    <span>
                      <Icon name="calendar" size={14} />{" "}
                      {formatDateTime(order.created_at)}
                    </span>
                    <span>{orderTypeLabels[order.order_type] || order.order_type}</span>
                  </div>
                </div>

                <div className="order-badges">
                  <StatusBadge status={order.status} />
                  <Badge tone="slate">
                    {paymentMethodLabels[order.payment?.method] ||
                      order.payment?.method}
                  </Badge>
                  <Badge
                    tone={paymentStatusTones[order.payment?.status] || "slate"}
                  >
                    {paymentStatusLabels[order.payment?.status] ||
                      order.payment?.status}
                  </Badge>
                </div>
              </div>

              <OrderSummary order={order} />

              <div className="order-footer">
                <span className="order-payment-note">
                  {order.status === "PENDING_PAYMENT"
                    ? "Menunggu pembayaran sebelum diproses."
                    : `Status order: ${
                        order.status === "CANCELLED"
                          ? "Pesanan dibatalkan."
                          : "Order aktif dan dapat dipantau."
                      }`}
                </span>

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

      <Modal
        open={Boolean(cancelTarget)}
        onClose={() => {
          if (!cancelLoading) setCancelTarget(null);
        }}
        title="Batalkan pesanan?"
        footer={
          <>
            <Button
              variant="ghost"
              onClick={() => setCancelTarget(null)}
              disabled={cancelLoading}
            >
              Batal
            </Button>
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
        {cancelTarget && (
          <div className="cancel-modal">
            <p>
              Pesanan <strong>{cancelTarget.order_number}</strong> akan
              dibatalkan dan pembayaran akan ditandai gagal. Tindakan ini tidak
              dapat dibatalkan.
            </p>

            <div className="cancel-order-meta">
              <span>
                Tenant <strong>{cancelTarget.tenant_name}</strong>
              </span>
              <span>
                Total <strong>{formatRupiah(cancelTarget.total_amount)}</strong>
              </span>
            </div>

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