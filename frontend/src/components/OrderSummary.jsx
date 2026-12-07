import { formatRupiah } from "../utils/format";

export function OrderSummary({ order }) {
  if (!order) return null;

  return (
    <div className="order-detail">
      <h2>Detail pesanan</h2>
      <ul className="order-items">
        {order.items.map((item) => (
          <li key={item.id} className="order-item">
            <span>
              <span className="name">{item.menu_item_name}</span>
              <span className="meta">x{item.quantity}</span>
            </span>
            <span>{formatRupiah(Number(item.price) * item.quantity)}</span>
          </li>
        ))}
      </ul>
      <div className="order-total">
        <span>Total</span>
        <strong>{formatRupiah(order.total_amount)}</strong>
      </div>
    </div>
  );
}