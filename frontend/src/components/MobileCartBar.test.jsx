import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { MobileCartBar } from "./MobileCartBar";

describe("MobileCartBar", () => {
  it("shows the cart count and total and reports the view-cart action", async () => {
    const onViewCart = vi.fn();
    const onCheckout = vi.fn();

    render(
      <MobileCartBar
        items={3}
        subtotal={60000}
        onViewCart={onViewCart}
        onCheckout={onCheckout}
      />
    );

    expect(
      screen.getByRole("button", { name: /lihat keranjang/i })
    ).toBeInTheDocument();
    expect(screen.getByText(/3 item/)).toBeInTheDocument();
    expect(screen.getByText(/60\.000/)).toBeInTheDocument();

    await userEvent.click(
      screen.getByRole("button", { name: /lihat keranjang/i })
    );
    expect(onViewCart).toHaveBeenCalledTimes(1);
    expect(onCheckout).not.toHaveBeenCalled();
  });

  it("reports checkout from the sticky bar", async () => {
    const onCheckout = vi.fn();

    render(
      <MobileCartBar
        items={1}
        subtotal={25000}
        onViewCart={vi.fn()}
        onCheckout={onCheckout}
      />
    );

    await userEvent.click(
      screen.getByRole("button", { name: /Checkout dari keranjang/ })
    );
    expect(onCheckout).toHaveBeenCalledTimes(1);
  });
});
