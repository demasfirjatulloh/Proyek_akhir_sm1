import { render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { MerchantDashboard } from "./MerchantDashboard";

const state = vi.hoisted(() => ({
  orders: [],
}));

vi.mock("../../api/client", () => {
  const api = {
    get: vi.fn((url) => {
      if (url === "/v1/orders/") {
        return Promise.resolve({ data: state.orders });
      }
      return Promise.resolve({ data: [] });
    }),
    post: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
  };

  return { default: api, getErrorMessage: (_error, fallback) => fallback };
});

describe("MerchantDashboard status copy and stats", () => {
  beforeEach(() => {
    state.orders = [
      {
        id: 105,
        order_number: "ORD-105",
        tenant_name: "Rasa Lima",
        created_at: "2026-12-07T08:05:00+07:00",
        order_type: "INSTANT",
        status: "READY",
        payment: { method: "QRIS", status: "SUCCESS" },
        total_amount: 40000,
        items: [
          { id: 1, menu_item_name: "Mie Ayam", price: 20000, quantity: 2 },
        ],
      },
      {
        id: 106,
        order_number: "ORD-106",
        tenant_name: "Kantin Nusantara",
        created_at: "2026-12-07T08:20:00+07:00",
        order_type: "INSTANT",
        status: "COMPLETED",
        payment: { method: "CASH", status: "SUCCESS" },
        total_amount: 20000,
        items: [
          { id: 2, menu_item_name: "Nasi Bakar Ayam", price: 25000, quantity: 1 },
        ],
      },
      {
        id: 113,
        order_number: "ORD-113",
        tenant_name: "Kantin Nusantara",
        created_at: "2026-12-07T09:35:00+07:00",
        order_type: "INSTANT",
        status: "CANCELLED",
        payment: { method: "CASH", status: "FAILED" },
        total_amount: 10000,
        items: [
          { id: 3, menu_item_name: "Es Teh Manis", price: 5000, quantity: 2 },
        ],
      },
    ];
  });

  it("uses the shared READY note and separates completed from cancelled", async () => {
    render(<MerchantDashboard />);

    expect(await screen.findByText("ORD-105")).toBeInTheDocument();
    expect(
      screen.getByText(/Pesanan siap diambil di tenant\./)
    ).toBeInTheDocument();
    expect(
      screen.queryByText(/Order selesai atau dibatalkan\./)
    ).not.toBeInTheDocument();

    const stats = document.querySelector(".stats-grid");
    expect(stats).not.toBeNull();

    const completedCard = within(stats).getByText("Selesai").closest(".stat-card");
    expect(completedCard).not.toBeNull();
    expect(within(completedCard).getByText("1")).toBeInTheDocument();
    expect(within(completedCard).getByText(/Dibatalkan: 1/)).toBeInTheDocument();

    const completedOrder = screen.getByText("ORD-106").closest(".order-card");
    expect(completedOrder?.textContent).toContain(
      "Pesanan selesai. Sudah tidak dapat diubah."
    );
    const cancelledOrder = screen.getByText("ORD-113").closest(".order-card");
    expect(cancelledOrder?.textContent).toContain(
      "Pesanan dibatalkan. Sudah tidak dapat diubah."
    );
  });
});
