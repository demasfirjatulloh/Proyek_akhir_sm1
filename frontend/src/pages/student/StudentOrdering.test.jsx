import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { StudentOrdering } from "./StudentOrdering";

const state = vi.hoisted(() => ({
  tenants: [{ id: 1, name: "Canteen A", description: "Kantin utama", is_active: true }],
  categories: [{ id: 1, name: "Makanan" }],
  menu: [{ id: 10, name: "Nasi Goreng", price: 15000, category_id: 1 }],
  failReference: false,
  failMenu: false,
  referenceCalls: 0,
  tenantCalls: 0,
  menuCalls: 0,
}));

vi.mock("../../api/client", () => {
  const api = {
    get: vi.fn((url) => {
      if (url === "/v1/tenants/") {
        state.referenceCalls += 1;
        state.tenantCalls += 1;
        if (state.failReference) {
          state.failReference = false;
          return Promise.reject(new Error("tenants down"));
        }
        return Promise.resolve({ data: state.tenants });
      }
      if (url === "/v1/categories/") {
        state.referenceCalls += 1;
        if (state.failReference) {
          state.failReference = false;
          return Promise.reject(new Error("categories down"));
        }
        return Promise.resolve({ data: state.categories });
      }
      if (url.includes("/menu")) {
        state.menuCalls += 1;
        if (state.failMenu) return Promise.reject(new Error("menu down"));
        return Promise.resolve({ data: state.menu });
      }
      return Promise.resolve({ data: [] });
    }),
    post: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
  };

  return { default: api, getErrorMessage: (_error, fallback) => fallback };
});

function renderOrdering() {
  return render(
    <MemoryRouter initialEntries={["/student"]}>
      <StudentOrdering />
    </MemoryRouter>
  );
}

describe("StudentOrdering error and empty states", () => {
  beforeEach(() => {
    state.tenants = [{ id: 1, name: "Canteen A", description: "Kantin utama", is_active: true }];
    state.categories = [{ id: 1, name: "Makanan" }];
    state.menu = [{ id: 10, name: "Nasi Goreng", price: 15000, category_id: 1 }];
    state.failReference = false;
    state.failMenu = false;
    state.referenceCalls = 0;
    state.tenantCalls = 0;
    state.menuCalls = 0;
  });

  it("shows a retryable error instead of the empty tenant state when the reference load fails", async () => {
    state.failReference = true;
    renderOrdering();

    expect(await screen.findByText("Tidak dapat memuat data")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /coba lagi/i })).toBeInTheDocument();
    expect(screen.queryByText("Belum ada tenant tersedia")).not.toBeInTheDocument();
  });

  it("recovers the tenant list when the retry succeeds", async () => {
    state.failReference = true;
    const user = userEvent.setup();
    renderOrdering();

    await user.click(await screen.findByRole("button", { name: /coba lagi/i }));

    expect(await screen.findByText("Canteen A")).toBeInTheDocument();
    expect(screen.queryByText("Tidak dapat memuat data")).not.toBeInTheDocument();
    expect(state.tenantCalls).toBe(2);
  });

  it("shows a retryable menu error instead of the empty menu state", async () => {
    state.failMenu = true;
    renderOrdering();

    expect(await screen.findByText("Gagal memuat menu")).toBeInTheDocument();
    expect(screen.queryByText("Menu belum tersedia")).not.toBeInTheDocument();
  });

  it("shows the empty tenant state only when there are genuinely no tenants", async () => {
    state.tenants = [];
    renderOrdering();

    expect(await screen.findByText("Belum ada tenant tersedia")).toBeInTheDocument();
    expect(screen.queryByText("Tidak dapat memuat data")).not.toBeInTheDocument();
  });
});