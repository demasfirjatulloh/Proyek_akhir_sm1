import { formatRupiah } from "../utils/format";

const barStyle = {
  position: "fixed",
  left: 12,
  right: 12,
  bottom: 12,
  zIndex: 900,
  alignItems: "center",
  gap: 10,
  padding: "10px 12px",
  maxWidth: 520,
  margin: "0 auto",
  boxSizing: "border-box",
  background: "var(--surface)",
  border: "1px solid var(--border)",
  borderRadius: 16,
  boxShadow: "var(--shadow)",
  paddingBottom: "calc(10px + env(safe-area-inset-bottom))",
};

const summaryButtonStyle = {
  flex: 1,
  minWidth: 0,
  display: "flex",
  flexDirection: "column",
  alignItems: "flex-start",
  gap: 1,
  padding: "6px 4px 6px 8px",
  margin: 0,
  border: 0,
  borderRadius: 10,
  background: "transparent",
  color: "var(--text)",
  font: "inherit",
  textAlign: "left",
  cursor: "pointer",
};

const countStyle = {
  fontSize: 11,
  fontWeight: 700,
  letterSpacing: "0.04em",
  textTransform: "uppercase",
  color: "var(--muted)",
  lineHeight: 1.1,
};

const cartNameStyle = {
  fontSize: 13,
  fontWeight: 600,
  lineHeight: 1.15,
  color: "var(--text)",
  whiteSpace: "nowrap",
  overflow: "hidden",
  textOverflow: "ellipsis",
  maxWidth: "100%",
};

const totalStyle = {
  fontSize: 15,
  fontWeight: 800,
  lineHeight: 1.1,
  color: "var(--text)",
  whiteSpace: "nowrap",
};

const checkoutStyle = {
  flex: "0 0 auto",
  minHeight: 44,
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  padding: "0 14px",
  border: "0",
  borderRadius: 12,
  background: "var(--text)",
  color: "var(--text-inverse)",
  font: "inherit",
  fontSize: 12.5,
  fontWeight: 700,
  whiteSpace: "nowrap",
  cursor: "pointer",
};

export function MobileCartBar({
  items = 0,
  subtotal = 0,
  onViewCart,
  onCheckout,
  hidden = false,
}) {
  if (hidden || items <= 0) return null;

  return (
    <div
      className="mobile-cart-bar"
      role="region"
      aria-label="Ringkasan keranjang"
      style={barStyle}
    >
      <button
        type="button"
        style={summaryButtonStyle}
        onClick={onViewCart}
        aria-label={`Keranjang Anda, ${items} item, total ${formatRupiah(subtotal)}. Lihat keranjang.`}
      >
        <span style={countStyle}>{items} item</span>
        <span style={cartNameStyle}>Keranjang</span>
        <span style={totalStyle}>{formatRupiah(subtotal)}</span>
      </button>
      <button
        type="button"
        style={checkoutStyle}
        onClick={onCheckout}
        aria-label={`Checkout dari keranjang, ${items} item, total ${formatRupiah(subtotal)}`}
      >
        Checkout
      </button>
    </div>
  );
}

export default MobileCartBar;
