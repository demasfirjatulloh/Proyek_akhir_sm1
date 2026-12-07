import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import api, { getErrorMessage } from "../../api/client";
import { CheckoutModal } from "../../components/CheckoutModal";
import { MobileCartBar } from "../../components/MobileCartBar";
import { OrderSummary } from "../../components/OrderSummary";
import { QRISSimulation } from "../../components/QRISSimulation";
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
import {
  formatDateTime,
  formatRupiah,
  orderStatusLabels,
  paymentMethodLabels,
  paymentStatusLabels,
} from "../../utils/format";

export function StudentOrdering() {
  const navigate = useNavigate();
  const [tenants, setTenants] = useState([]);
  const [categories, setCategories] = useState([]);
  const [tenantId, setTenantId] = useState("");
  const [menu, setMenu] = useState([]);
  const [cart, setCart] = useState([]);
  const [loadingReference, setLoadingReference] = useState(true);
  const [loadingMenu, setLoadingMenu] = useState(false);
  const [referenceError, setReferenceError] = useState("");
  const [menuError, setMenuError] = useState("");
  const [menuReloadKey, setMenuReloadKey] = useState(0);
  const [successMessage, setSuccessMessage] = useState("");
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [placedOrder, setPlacedOrder] = useState(null);
  const [paymentConfirming, setPaymentConfirming] = useState(false);
  const [paymentError, setPaymentError] = useState("");
  const [paymentDone, setPaymentDone] = useState(false);

  const selectedTenant = useMemo(
    () => tenants.find((tenant) => String(tenant.id) === tenantId) || null,
    [tenants, tenantId]
  );
  const selectedTenantId = tenantId ? Number(tenantId) : null;

  const loadReference = useCallback(async () => {
    setLoadingReference(true);
    setReferenceError("");

    try {
      const [tenantsResponse, categoriesResponse] = await Promise.all([
        api.get("/v1/tenants/"),
        api.get("/v1/categories/"),
      ]);

      setTenants(tenantsResponse.data);
      setCategories(categoriesResponse.data);

      if (tenantsResponse.data.length > 0) {
        setTenantId((current) => current || String(tenantsResponse.data[0].id));
      } else {
        setTenantId("");
      }
    } catch (err) {
      setReferenceError(getErrorMessage(err, "Gagal memuat data tenant dan kategori."));
    } finally {
      setLoadingReference(false);
    }
  }, []);

  useEffect(() => {
    loadReference();
  }, [loadReference]);

  useEffect(() => {
    if (!selectedTenantId) {
      setMenu([]);
      setMenuError("");
      setLoadingMenu(false);
      return undefined;
    }

    let active = true;
    setLoadingMenu(true);
    setMenuError("");

    api
      .get(`/v1/tenants/${selectedTenantId}/menu`)
      .then((response) => {
        if (active) setMenu(response.data);
      })
      .catch((err) => {
        if (active) {
          setMenuError(getErrorMessage(err, "Gagal memuat menu tenant."));
        }
      })
      .finally(() => {
        if (active) setLoadingMenu(false);
      });

    return () => {
      active = false;
    };
  }, [selectedTenantId, menuReloadKey]);

  const categoryName = useCallback(
    (categoryId) => {
      const category = categories.find(
        (item) => Number(item.id) === Number(categoryId)
      );
      return category?.name || "Lainnya";
    },
    [categories]
  );

  const cartCount = useMemo(
    () => cart.reduce((sum, item) => sum + item.quantity, 0),
    [cart]
  );

  const cartTotal = useMemo(
    () => cart.reduce((sum, item) => sum + item.price * item.quantity, 0),
    [cart]
  );

  function handleTenantChange(nextTenantId) {
    setTenantId(nextTenantId);
    setCart([]);
    setSuccessMessage("");
  }

  function addToCart(item) {
    setCart((current) => {
      const existing = current.find(
        (entry) => entry.menu_item_id === item.id
      );

      if (existing) {
        return current.map((entry) =>
          entry.menu_item_id === item.id
            ? { ...entry, quantity: entry.quantity + 1 }
            : entry
        );
      }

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
    setSuccessMessage("");
  }

  function changeQuantity(menuItemId, delta) {
    setCart((current) =>
      current.flatMap((entry) => {
        if (entry.menu_item_id !== menuItemId) return [entry];

        const nextQuantity = entry.quantity + delta;
        return nextQuantity > 0 ? [{ ...entry, quantity: nextQuantity }] : [];
      })
    );
  }

  function removeItem(menuItemId) {
    setCart((current) =>
      current.filter((entry) => entry.menu_item_id !== menuItemId)
    );
  }

  function handleCheckoutSuccess(order) {
    setPlacedOrder(order);
    setCheckoutOpen(false);
    setCart([]);
    setPaymentError("");
    setPaymentDone(false);
    setSuccessMessage(`Pesanan ${order.order_number} berhasil dibuat.`);
  }

  async function handleConfirmQris() {
    if (!placedOrder) return;

    setPaymentConfirming(true);
    setPaymentError("");

    try {
      const { data } = await api.post(
        `/v1/orders/${placedOrder.id}/payments/qris/confirm/`
      );
      setPlacedOrder(data);
      setPaymentDone(true);
    } catch (err) {
      setPaymentError(
        getErrorMessage(err, "Gagal mengonfirmasi pembayaran QRIS.")
      );
    } finally {
      setPaymentConfirming(false);
    }
  }

  function handleViewHistory() {
    setPlacedOrder(null);
    navigate("/student/orders");
  }

  return (
    <div className="page student-ordering">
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

      <MobileCartBar
        items={cartCount}
        subtotal={cartTotal}
        hidden={checkoutOpen || Boolean(placedOrder)}
        onViewCart={() => {
          const reducedMotion = window
            .matchMedia("(prefers-reduced-motion: reduce)")
            .matches;
          document
            .querySelector(".cart-panel")
            ?.scrollIntoView({
              behavior: reducedMotion ? "auto" : "smooth",
              block: "start",
            });
        }}
        onCheckout={() => setCheckoutOpen(true)}
      />

      {successMessage && (
        <Alert
          tone="success"
          title="Pesanan berhasil dibuat"
          onClose={() => setSuccessMessage("")}
        >
          {successMessage}
        </Alert>
      )}

      {loadingReference ? (
        <div className="panel loading-panel">
          <Spinner label="Memuat data..." />
        </div>
      ) : referenceError ? (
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
        <div className="ordering-layout">
          <div className="ordering-main">
            <section className="panel">
              <div className="section-heading">
                <div>
                  <h2>Tenant</h2>
                  <p>Pilih canteen untuk melihat menu.</p>
                </div>
                <Badge tone="slate">{tenants.length} tersedia</Badge>
              </div>

              <div className="tenants-grid">
                {tenants.map((tenant) => (
                  <button
                    key={tenant.id}
                    type="button"
                    className={`tenant-card ${
                      String(tenant.id) === tenantId ? "selected" : ""
                    }`}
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

            <section className="panel">
              <div className="section-heading">
                <div>
                  <h2>Menu</h2>
                  <p>
                    {selectedTenant?.name || "Tenant"} · pilih menu untuk
                    ditambahkan ke keranjang.
                  </p>
                </div>
                {loadingMenu ? (
                  <Spinner label="Memuat..." />
                ) : (
                  <Badge tone="slate">{menu.length} item</Badge>
                )}
              </div>

              {loadingMenu ? (
                <div className="loading-panel">
                  <Spinner label="Memuat menu..." />
                </div>
              ) : menuError ? (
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
                <EmptyState
                  icon={<Icon name="store" size={42} />}
                  title="Menu belum tersedia"
                >
                  Belum ada menu aktif untuk tenant ini.
                </EmptyState>
              ) : (
                <div className="menu-grid">
                  {menu.map((item) => (
                    <article className="menu-card" key={item.id}>
                      <div className="menu-card-top">
                        <span className="menu-icon">
                          <Icon name="qr" size={22} />
                        </span>
                        <Badge tone="slate">
                          {categoryName(item.category_id)}
                        </Badge>
                      </div>
                      <h3>{item.name}</h3>
                      <div className="menu-card-bottom">
                        <span className="price">{formatRupiah(item.price)}</span>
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

          <aside className="cart-panel">
            <div className="cart-header">
              <div>
                <h2>Keranjang</h2>
                <span>{cartCount} item</span>
              </div>
              <Icon name="cart" size={24} />
            </div>

            {cart.length === 0 ? (
              <EmptyState
                icon={<Icon name="cart" size={36} />}
                title="Keranjang kosong"
              >
                Pilih menu di sisi untuk memulai pesanan.
              </EmptyState>
            ) : (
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
                      <div className="qty">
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
                        <span>{formatRupiah(item.price * item.quantity)}</span>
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

            <div className="cart-total">
              <span>Total</span>
              <strong>{formatRupiah(cartTotal)}</strong>
            </div>

            <Button
              className="btn-block"
              onClick={() => setCheckoutOpen(true)}
              disabled={cart.length === 0}
            >
              <Icon name="arrowRight" size={17} />
              Lanjut ke Checkout
            </Button>

            <p className="cart-note">
              Total dihitung dari harga menu. Backend akan memvalidasi ulang
              saat checkout.
            </p>
          </aside>
        </div>
      )}

      <CheckoutModal
        open={checkoutOpen}
        tenant={selectedTenant}
        cart={cart}
        onClose={() => setCheckoutOpen(false)}
        onSuccess={handleCheckoutSuccess}
      />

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
            <Button variant="ghost" onClick={() => setPlacedOrder(null)}>
              Tutup
            </Button>
            <Button onClick={handleViewHistory}>
              Lihat riwayat pesanan
            </Button>
          </>
        }
      >
        {placedOrder && (
          <div className="checkout-result">
            <div className="result-head">
              <div>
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

            <OrderSummary order={placedOrder} />

            {placedOrder.payment?.method === "QRIS" ? (
              paymentDone ? (
                <Alert tone="success" title="Pembayaran QRIS simulasi berhasil">
                  Status order sekarang{" "}
                  <strong>{orderStatusLabels[placedOrder.status]}</strong>.
                  Anda dapat melihat detailnya di riwayat pesanan.
                </Alert>
              ) : (
                <QRISSimulation
                  order={placedOrder}
                  onConfirm={handleConfirmQris}
                  confirming={paymentConfirming}
                  error={paymentError}
                />
              )
            ) : (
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
