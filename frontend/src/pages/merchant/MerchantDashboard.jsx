import { useCallback, useEffect, useMemo, useState } from "react";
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
  StatCard,
  StatusBadge,
} from "../../components/ui";
import {
  formatDateTime,
  orderStatusLabels,
  orderTypeLabels,
  paymentMethodLabels,
  paymentStatusLabels,
  paymentStatusTones,
} from "../../utils/format";

const PAID_STATUSES = ["PAID", "ACCEPTED", "PREPARING"];

export function MerchantDashboard() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [actionError, setActionError] = useState("");
  const [busyOrderId, setBusyOrderId] = useState(null);
  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelConfirmed, setCancelConfirmed] = useState(false);
  const [cancelLoading, setCancelLoading] = useState(false);
  const [cancelError, setCancelError] = useState("");

  const loadOrders = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const { data } = await api.get("/v1/orders/");
      setOrders(data);
    } catch (err) {
      setError(getErrorMessage(err, "Gagal memuat order."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  useEffect(() => {
    if (loading || busyOrderId) return undefined;

    const intervalId = setInterval(() => {
      if (document.visibilityState === "visible") {
        loadOrders();
      }
    }, 10000);

    return () => clearInterval(intervalId);
  }, [loading, busyOrderId, loadOrders]);

  const counts = useMemo(() => {
    const result = {
      total: orders.length,
      pending: 0,
      paid: 0,
      processing: 0,
      ready: 0,
      completed: 0,
      cancelled: 0,
    };

    for (const order of orders) {
      if (order.status === "PENDING_PAYMENT") result.pending += 1;
      if (order.status === "PAID") result.paid += 1;
      if (order.status === "ACCEPTED" || order.status === "PREPARING") {
        result.processing += 1;
      }
      if (order.status === "READY") result.ready += 1;
      if (order.status === "COMPLETED") result.completed += 1;
      if (order.status === "CANCELLED") result.cancelled += 1;
    }

    return result;
  }, [orders]);

  function isBusy(orderId) {
    return busyOrderId === orderId;
  }

  function clearMessages() {
    setActionError("");
    setSuccessMessage("");
  }

  async function runAction(order, action, path) {
    clearMessages();
    setBusyOrderId(order.id);

    try {
      const { data } = await api.post(path);
      setOrders((current) =>
        current.map((item) => (item.id === data.id ? data : item))
      );
      setSuccessMessage(
        `Order ${data.order_number} diperbarui: ${
          orderStatusLabels[data.status] || data.status
        }.`
      );
    } catch (err) {
      setActionError(
        getErrorMessage(err, "Gagal memproses order. Coba lagi.")
      );
    } finally {
      setBusyOrderId(null);
    }
  }

  function handleAction(order, action) {
    const path = `/v1/orders/${order.id}/${action}/`;
    return runAction(order, action, path);
  }

  function handleCashConfirm(order) {
    return runAction(
      order,
      "cash",
      `/v1/orders/${order.id}/payments/cash/confirm/`
    );
  }

  function openCancel(order) {
    setCancelTarget(order);
    setCancelConfirmed(false);
    setCancelError("");
  }

  async function handleCancelConfirm() {
    if (!cancelTarget || !cancelConfirmed) return;

    setCancelLoading(true);
    setCancelError("");

    try {
      const { data } = await api.post(`/v1/orders/${cancelTarget.id}/cancel/`, {
        confirm: true,
      });
      setOrders((current) =>
        current.map((item) => (item.id === data.id ? data : item))
      );
      setSuccessMessage(
        `Order ${data.order_number} dibatalkan. Refund belum tersedia dan payment tetap SUCCESS.`
      );
      setCancelTarget(null);
      setCancelConfirmed(false);
    } catch (err) {
      setCancelError(getErrorMessage(err, "Gagal membatalkan order."));
    } finally {
      setCancelLoading(false);
    }
  }

  function canCancel(order) {
    return PAID_STATUSES.includes(order.status);
  }

  return (
    <div className="page">
      <PageHeader
        title="Kelola Order"
        subtitle="Pantau pesanan masuk, konfirmasi pembayaran tunai, dan kelola status pesanan."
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

      {actionError && (
        <Alert
          tone="error"
          title="Tidak dapat memproses"
          onClose={() => setActionError("")}
        >
          {actionError}
        </Alert>
      )}

      {error && (
        <Alert
          tone="error"
          title="Tidak dapat memuat order"
          onClose={() => setError("")}
        >
          {error}
        </Alert>
      )}

      {loading ? (
        <div className="panel">
          <FullScreenSpinner label="Memuat order..." />
        </div>
      ) : (
        <>
          <div className="stats-grid">
            <StatCard
              label="Total order"
              value={counts.total}
              hint="Semua order tenant"
              icon="receipt"
              tone="slate"
            />
            <StatCard
              label="Menunggu bayar"
              value={counts.pending}
              hint="Perlu konfirmasi pembayaran"
              icon="clock"
              tone="amber"
            />
            <StatCard
              label="Perlu ditindaklanjuti"
              value={counts.pending + counts.paid}
              hint="Belum siap diproses"
              icon="alert"
              tone="blue"
            />
            <StatCard
              label="Selesai"
              value={counts.completed}
              hint={`Dibatalkan: ${counts.cancelled}`}
              icon="check"
              tone="green"
            />
          </div>

          {orders.length === 0 ? (
            <div className="panel">
              <EmptyState
                icon={<Icon name="receipt" size={42} />}
                title="Belum ada order"
              >
                Pesanan dari siswa akan muncul di sini setelah checkout.
              </EmptyState>
            </div>
          ) : (
            <div className="order-list">
              {orders.map((order) => {
                const busy = isBusy(order.id);
                const canCashConfirm =
                  order.status === "PENDING_PAYMENT" &&
                  order.payment?.method === "CASH";
                const waitingQris =
                  order.status === "PENDING_PAYMENT" &&
                  order.payment?.method === "QRIS";

                return (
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
                          tone={
                            paymentStatusTones[order.payment?.status] ||
                            "slate"
                          }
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
                          ? canCashConfirm
                            ? "Menunggu konfirmasi pembayaran tunai."
                            : waitingQris
                            ? "Menunggu konfirmasi QRIS dari siswa."
                            : "Menunggu pembayaran."
                          : order.status === "READY"
                          ? "Pesanan siap diambil di tenant. Klik Selesaikan Order setelah siswa mengambil."
                          : order.status === "COMPLETED"
                          ? "Pesanan selesai. Sudah tidak dapat diubah."
                          : order.status === "CANCELLED"
                          ? "Pesanan dibatalkan. Sudah tidak dapat diubah."
                          : "Order dibayar. Kelola status pesanan di bawah."}
                      </span>

                      <div className="action-row">
                        {canCashConfirm && (
                          <Button
                            size="sm"
                            variant="warning"
                            loading={busy}
                            disabled={busy}
                            onClick={() => handleCashConfirm(order)}
                          >
                            Konfirmasi Cash
                          </Button>
                        )}

                        {waitingQris && (
                          <span className="action-note">
                            Menunggu konfirmasi QRIS dari siswa.
                          </span>
                        )}

                        {order.status === "PAID" && (
                          <Button
                            size="sm"
                            loading={busy}
                            disabled={busy}
                            onClick={() => handleAction(order, "accept")}
                          >
                            Terima Order
                          </Button>
                        )}

                        {order.status === "ACCEPTED" && (
                          <Button
                            size="sm"
                            loading={busy}
                            disabled={busy}
                            onClick={() => handleAction(order, "preparing")}
                          >
                            Mulai Persiapan
                          </Button>
                        )}

                        {order.status === "PREPARING" && (
                          <Button
                            size="sm"
                            loading={busy}
                            disabled={busy}
                            onClick={() => handleAction(order, "ready")}
                          >
                            Tandai Siap
                          </Button>
                        )}

                        {order.status === "READY" && (
                          <Button
                            size="sm"
                            loading={busy}
                            disabled={busy}
                            onClick={() => handleAction(order, "complete")}
                          >
                            Selesaikan Order
                          </Button>
                        )}

                        {canCancel(order) && (
                          <Button
                            size="sm"
                            variant="ghost"
                            loading={busy}
                            disabled={busy}
                            onClick={() => openCancel(order)}
                          >
                            Batalkan Order
                          </Button>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </>
      )}

      <Modal
        open={Boolean(cancelTarget)}
        onClose={() => {
          if (!cancelLoading) setCancelTarget(null);
        }}
        title="Batalkan order?"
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
              onClick={handleCancelConfirm}
              loading={cancelLoading}
              disabled={!cancelConfirmed}
            >
              Konfirmasi Pembatalan
            </Button>
          </>
        }
      >
        {cancelTarget && (
          <div className="cancel-modal">
            <p>
              Anda akan membatalkan order <strong>{cancelTarget.order_number}</strong>{" "}
              yang sudah dibayar.
            </p>

            <Alert
              tone="warning"
              title="Refund belum tersedia"
            >
              Pembayaran tetap SUCCESS dan tidak akan dikembalikan secara
              otomatis. Pastikan Anda memahami konsekuensi ini.
            </Alert>

            <label className="checkbox-row">
              <input
                type="checkbox"
                checked={cancelConfirmed}
                onChange={(event) => setCancelConfirmed(event.target.checked)}
              />
              <span>
                Saya memahami refund tidak tersedia dan tetap ingin membatalkan
                order ini.
              </span>
            </label>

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