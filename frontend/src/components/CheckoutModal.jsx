import { useEffect, useMemo, useState } from "react";
import api, { getErrorMessage } from "../api/client";
import { Button, Field, Icon, Modal } from "./ui";
import { formatRupiah } from "../utils/format";

export function CheckoutModal({ open, tenant, cart, onClose, onSuccess }) {
  const [paymentMethod, setPaymentMethod] = useState("QRIS");
  const [orderType, setOrderType] = useState("INSTANT");
  const [scheduledPickup, setScheduledPickup] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const subtotal = useMemo(
    () => cart.reduce((sum, item) => sum + item.price * item.quantity, 0),
    [cart]
  );

  useEffect(() => {
    if (!open) return;
    setPaymentMethod("QRIS");
    setOrderType("INSTANT");
    setScheduledPickup("");
    setError("");
    setLoading(false);
  }, [open]);

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");

    if (cart.length === 0) {
      setError("Keranjang masih kosong.");
      return;
    }

    if (orderType === "PRE_ORDER" && !scheduledPickup) {
      setError("Waktu pickup wajib diisi untuk pre-order.");
      return;
    }

    setLoading(true);
    try {
      const body = {
        tenant_id: tenant.id,
        order_type: orderType,
        payment_method: paymentMethod,
        cart_items: cart.map((item) => ({
          menu_item_id: item.menu_item_id,
          quantity: item.quantity,
        })),
      };

      if (orderType === "PRE_ORDER") {
        body.scheduled_pickup_at = new Date(scheduledPickup).toISOString();
      }

      const { data } = await api.post("/v1/checkout/", body);
      onSuccess(data);
    } catch (err) {
      setError(getErrorMessage(err, "Gagal membuat pesanan. Coba lagi."));
    } finally {
      setLoading(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={() => {
        if (!loading) onClose();
      }}
      title="Buat pesanan"
      size="wide"
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={loading}>
            Batal
          </Button>
          <Button
            type="submit"
            form="checkout-form"
            loading={loading}
            disabled={cart.length === 0}
          >
            Buat Pesanan
          </Button>
        </>
      }
    >
      <form id="checkout-form" onSubmit={handleSubmit} className="checkout-form">
        <div className="checkout-tenant">
          <span>Tenant</span>
          <strong>{tenant?.name || "Tenant"}</strong>
          {tenant?.description && <p>{tenant.description}</p>}
        </div>

        <div className="form-grid">
          <div className="full">
            <span className="form-label">Metode pembayaran</span>
            <div className="choice-grid">
              <button
                type="button"
                key="QRIS"
                className={`choice ${paymentMethod === "QRIS" ? "selected" : ""}`}
                onClick={() => setPaymentMethod("QRIS")}
              >
                <Icon name="qr" size={22} />
                <strong>QRIS</strong>
                <span>Simulasi scan</span>
              </button>
              <button
                type="button"
                key="CASH"
                className={`choice ${paymentMethod === "CASH" ? "selected" : ""}`}
                onClick={() => setPaymentMethod("CASH")}
              >
                <Icon name="store" size={22} />
                <strong>Tunai</strong>
                <span>Konfirmasi merchant</span>
              </button>
            </div>
          </div>

          <div className="full">
            <span className="form-label">Jenis order</span>
            <div className="segmented">
              <button
                type="button"
                className={orderType === "INSTANT" ? "active" : ""}
                onClick={() => setOrderType("INSTANT")}
              >
                Sekarang
              </button>
              <button
                type="button"
                className={orderType === "PRE_ORDER" ? "active" : ""}
                onClick={() => setOrderType("PRE_ORDER")}
              >
                Pre-order
              </button>
            </div>
          </div>

          {orderType === "PRE_ORDER" && (
            <div className="full">
              <Field
                label="Waktu pickup"
                htmlFor="scheduled-pickup"
                hint="Pilih waktu di masa depan."
              >
                <input
                  id="scheduled-pickup"
                  type="datetime-local"
                  value={scheduledPickup}
                  onChange={(event) => setScheduledPickup(event.target.value)}
                  required={orderType === "PRE_ORDER"}
                />
              </Field>
            </div>
          )}
        </div>

        <div className="checkout-summary">
          <div className="checkout-summary-head">
            <span>Ringkasan menu</span>
            <span>{cart.length} jenis item</span>
          </div>
          <ul className="checkout-items">
            {cart.map((item) => (
              <li key={item.menu_item_id}>
                <span>
                  {item.name} <em>x{item.quantity}</em>
                </span>
                <span>{formatRupiah(item.price * item.quantity)}</span>
              </li>
            ))}
          </ul>
          <div className="checkout-total">
            <span>Total</span>
            <strong>{formatRupiah(subtotal)}</strong>
          </div>
        </div>

        {error && (
          <div className="alert alert-error" role="alert">
            {error}
          </div>
        )}
      </form>
    </Modal>
  );
}