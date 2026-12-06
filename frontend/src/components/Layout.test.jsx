import { render, screen, within, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi, afterEach } from "vitest";
import { DashboardLayout } from "./Layout";

const auth = vi.hoisted(() => ({
  user: { email: "student@smartcanteen.com", role: "STUDENT" },
}));

vi.mock("../auth/AuthContext", () => ({
  useAuth: () => ({ user: auth.user, logout: vi.fn() }),
}));

function renderLayout(path) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route element={<DashboardLayout />}>
          <Route path="/student" element={<div>student page</div>} />
          <Route path="/student/orders" element={<div>orders page</div>} />
          <Route path="/merchant" element={<div>merchant page</div>} />
          <Route path="/admin" element={<div>admin page</div>} />
        </Route>
      </Routes>
    </MemoryRouter>
  );
}

describe("DashboardLayout role navigation", () => {
  beforeEach(() => {
    auth.user = { email: "student@smartcanteen.com", role: "STUDENT" };
  });

  it("shows only student navigation for a student", () => {
    renderLayout("/student");

    expect(
      screen.getByRole("link", { name: /buat pesanan/i })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /riwayat pesanan/i })
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: /kelola order/i })
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: /dashboard admin/i })
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("complementary", { name: "Navigasi utama" })
    ).toBeInTheDocument();
  });

  it("shows only admin navigation for an admin", () => {
    auth.user = { email: "admin@smartcanteen.com", role: "ADMIN" };
    renderLayout("/admin");

    expect(
      screen.getByRole("link", { name: /dashboard admin/i })
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: /buat pesanan/i })
    ).not.toBeInTheDocument();
    expect(screen.getAllByText("Administrator").length).toBeGreaterThan(0);
  });

  it("exposes the mobile menu state and target", () => {
    renderLayout("/student");

    const menu = screen.getByRole("button", { name: "Buka menu" });
    expect(menu).toHaveAttribute("aria-controls", "app-sidebar");
    expect(menu).toHaveAttribute("aria-expanded", "false");
  });

  it("marks only the current route as active, not the parent student route", () => {
    renderLayout("/student/orders");

    const createOrder = screen.getByRole("link", { name: /buat pesanan/i });
    const history = screen.getByRole("link", { name: /riwayat pesanan/i });

    expect(createOrder).not.toHaveAttribute("aria-current");
    expect(history).toHaveAttribute("aria-current", "page");
  });
});

describe("DashboardLayout drawer keyboard", () => {
  const originalWidth = window.innerWidth;

  const setViewportWidth = (width) => {
    Object.defineProperty(window, "innerWidth", {
      configurable: true,
      writable: true,
      value: width,
    });
  };

  beforeEach(() => {
    setViewportWidth(390);
  });

  afterEach(() => {
    setViewportWidth(originalWidth);
  });

  it("traps focus, closes on Escape, and restores focus to the trigger", async () => {
    const user = userEvent.setup();
    renderLayout("/student");

    const menu = screen.getByRole("button", { name: "Buka menu" });
    await user.click(menu);
    await waitFor(() => expect(menu).toHaveAttribute("aria-expanded", "true"));

    const sidebar = document.getElementById("app-sidebar");
    expect(sidebar).toContainElement(document.activeElement);

    const close = within(sidebar).getByRole("button", { name: "Tutup menu" });
    const logout = within(sidebar).getByRole("button", { name: /keluar/i });
    const firstLink = within(sidebar).getByRole("link", { name: /buat pesanan/i });

    logout.focus();
    await user.tab();
    expect(close).toHaveFocus();

    close.focus();
    await user.tab();
    expect(firstLink).toHaveFocus();

    await user.keyboard("{Escape}");
    await waitFor(() => expect(menu).toHaveAttribute("aria-expanded", "false"));
    expect(menu).toHaveFocus();
  });

  it("closes and removes the trap when the viewport becomes desktop", async () => {
    const user = userEvent.setup();
    renderLayout("/student");

    const menu = screen.getByRole("button", { name: "Buka menu" });
    await user.click(menu);
    await waitFor(() => expect(menu).toHaveAttribute("aria-expanded", "true"));

    setViewportWidth(1024);
    window.dispatchEvent(new Event("resize"));
    await waitFor(() => expect(menu).toHaveAttribute("aria-expanded", "false"));

    const sidebar = document.getElementById("app-sidebar");
    const links = within(sidebar).getAllByRole("link");
    links[links.length - 1].focus();
    await user.tab();
    expect(document.activeElement).not.toBe(links[0]);
  });
});