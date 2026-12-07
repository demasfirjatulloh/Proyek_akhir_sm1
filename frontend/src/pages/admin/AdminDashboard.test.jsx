import { render, screen, waitFor, within, cleanup } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AdminDashboard } from "./AdminDashboard";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const state = vi.hoisted(() => ({
  categories: [
    { id: 2, name: "Minuman" },
    { id: 1, name: "Makanan" },
  ],
  deleted: [],
}));

vi.mock("../../api/client", () => {
  const api = {
    get: vi.fn((url) => {
      if (url === "/v1/tenants/") return Promise.resolve({ data: [] });
      if (url === "/v1/categories/") {
        return Promise.resolve({ data: state.categories });
      }
      if (url === "/v1/orders/") return Promise.resolve({ data: [] });
      return Promise.resolve({ data: [] });
    }),
    delete: vi.fn((url) => {
      state.deleted.push(url);
      state.categories = state.categories.filter((category) => String(category.id) !== url.split("/")[3]);
      return Promise.resolve({ data: {} });
    }),
    patch: vi.fn(),
    post: vi.fn(),
  };

  return { default: api, getErrorMessage: (_error, fallback) => fallback };
});

async function openCategoriesTab() {
  render(<AdminDashboard />);
  await userEvent.click(await screen.findByRole("tab", { name: /Kategori \(2\)/ }));
  return screen.findByRole("table", { name: /daftar kategori/i });
}

describe("Admin category table semantics", () => {
  beforeEach(() => {
    state.categories = [
      { id: 2, name: "Minuman" },
      { id: 1, name: "Makanan" },
    ];
    state.deleted = [];
  });

  it("names the table and scopes every column header", async () => {
    const table = await openCategoriesTab();

    expect(table).toHaveAccessibleName(/daftar kategori/i);

    const headers = within(table).getAllByRole("columnheader");
    expect(headers.map((header) => header.textContent)).toEqual(["ID", "Nama", "Aksi"]);
    for (const header of headers) {
      expect(header).toHaveAttribute("scope", "col");
    }
  });

  it("gives each row's actions a unique accessible name", async () => {
    const table = await openCategoriesTab();

    expect(within(table).getByRole("button", { name: "Edit kategori Minuman" })).toBeInTheDocument();
    expect(within(table).getByRole("button", { name: "Hapus kategori Minuman" })).toBeInTheDocument();
    expect(within(table).getByRole("button", { name: "Edit kategori Makanan" })).toBeInTheDocument();
    expect(within(table).getAllByRole("button", { name: /^(Edit|Hapus) kategori/ })).toHaveLength(4);
  });

  it("renders responsive category cards on mobile", async () => {
    vi.stubGlobal(
      "matchMedia",
      vi.fn().mockImplementation((query) => ({
        matches: query.includes("max-width: 900px"),
        media: query,
        onchange: null,
        addListener: vi.fn(),
        removeListener: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(),
      }))
    );

    render(<AdminDashboard />);
    await userEvent.click(await screen.findByRole("tab", { name: /Kategori \(2\)/ }));

    const cards = await screen.findByRole("list", { name: /daftar kategori/i });
    expect(cards).toBeInTheDocument();
    expect(
      screen.queryByRole("table", { name: /daftar kategori/i })
    ).not.toBeInTheDocument();
    expect(
      within(cards).getByRole("button", { name: "Edit kategori Minuman" })
    ).toBeInTheDocument();
    expect(
      within(cards).getByRole("button", { name: "Hapus kategori Minuman" })
    ).toBeInTheDocument();
  });

  it("removes the row after a confirmed delete", async () => {
    const user = userEvent.setup();
    const table = await openCategoriesTab();

    await user.click(within(table).getByRole("button", { name: "Hapus kategori Minuman" }));

    const dialog = await screen.findByRole("dialog");
    expect(
      within(dialog).getByText((_, element) =>
        element === dialog.querySelector("p") &&
        element.textContent?.includes("Kategori Minuman akan dihapus")
      )
    ).toBeInTheDocument();

    await user.click(within(dialog).getByRole("button", { name: "Hapus Kategori" }));

    await waitFor(() => {
      expect(screen.queryByRole("button", { name: "Hapus kategori Minuman" })).not.toBeInTheDocument();
    });
    expect(state.deleted).toEqual(["/v1/categories/2/"]);
  });
});