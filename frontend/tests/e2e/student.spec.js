import { test, expect } from "./fixtures.js";
import {
  addMenuItem,
  loginAs,
  orderCard,
} from "./helpers.js";

test("student: catalog, cart, checkout, simulated QRIS, and result", async ({
  page,
}) => {
  await loginAs(page, "student");
  await expect(
    page.getByRole("heading", { name: "Buat Pesanan" })
  ).toBeVisible();

  await expect(
    page.locator(".tenant-card").filter({ hasText: "Kantin Nusantara" })
  ).toBeVisible();

  await addMenuItem(page, "Nasi Bakar Ayam");
  await addMenuItem(page, "Es Teh Manis");

  await expect(page.getByRole("heading", { name: "Keranjang" })).toBeVisible();
  await expect(page.getByText("Nasi Bakar Ayam").first()).toBeVisible();
  await expect(page.getByText("Rp 30.000").first()).toBeVisible();

  await page.getByRole("button", { name: /Lanjut ke Checkout/ }).click();

  const checkout = page.getByRole("dialog", { name: "Buat pesanan" });
  await expect(checkout).toBeVisible();
  await expect(checkout).toContainText("QRIS");
  await expect(checkout).toContainText("Simulasi scan");
  await expect(checkout).toContainText("Rp 30.000");

  await checkout.getByRole("button", { name: "Buat Pesanan" }).click();

  const result = page.getByRole("dialog", {
    name: "Pesanan berhasil dibuat",
  });
  await expect(result).toBeVisible();
  await expect(result).toContainText("ORD-201");
  await expect(result).toContainText("Menunggu pembayaran");
  await expect(result).toContainText("QRIS SIMULASI");

  await result
    .getByRole("button", { name: /Konfirmasi Pembayaran QRIS/ })
    .click();

  const paid = page.getByRole("dialog", { name: "Pembayaran berhasil" });
  await expect(paid).toBeVisible();
  await expect(paid).toContainText("Lunas");
  await expect(paid).toContainText("Sudah Dibayar");

  await paid
    .getByRole("button", { name: /Lihat riwayat pesanan/ })
    .click();

  await expect(page).toHaveURL(/\/student\/orders/);
  await expect(orderCard(page, "ORD-201")).toContainText("Sudah Dibayar");
});

test("student: history shows mixed statuses and cancels a pending order", async ({
  page,
}) => {
  await loginAs(page, "student");
  await page.goto("/student/orders");

  await expect(
    page.getByRole("heading", { name: "Riwayat Pesanan" })
  ).toBeVisible();

  for (const status of [
    "Menunggu Pembayaran",
    "Sudah Dibayar",
    "Diterima",
    "Menyiapkan",
    "Siap Ambil",
    "Selesai",
    "Dibatalkan",
  ]) {
    await expect(page.getByText(status).first()).toBeVisible();
  }

  const target = orderCard(page, "ORD-101");
  await target.getByRole("button", { name: /Batalkan/ }).click();

  const dialog = page.getByRole("dialog", { name: "Batalkan pesanan?" });
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText("ORD-101");
  await expect(dialog).toContainText("pembayaran akan ditandai gagal");

  await dialog
    .getByRole("button", { name: /Ya, batalkan pesanan/ })
    .click();

  await expect(
    page
      .getByRole("status")
      .filter({ hasText: "ORD-101 berhasil dibatalkan" })
  ).toBeVisible();

  await expect(orderCard(page, "ORD-101")).toContainText("Dibatalkan");
  await expect(
    orderCard(page, "ORD-101").getByRole("button", { name: /Batalkan/ })
  ).toHaveCount(0);
});

test("student: CASH checkout and merchant cash confirmation", async (
  { page },
  testInfo
) => {
  await loginAs(page, "student");
  await addMenuItem(page, "Nasi Bakar Ayam");

  await page.getByRole("button", { name: /Lanjut ke Checkout/ }).click();

  const checkout = page.getByRole("dialog", { name: "Buat pesanan" });
  await expect(checkout).toBeVisible();
  await checkout.getByRole("button", { name: /Tunai/ }).click();
  await checkout.getByRole("button", { name: "Buat Pesanan" }).click();

  const result = page.getByRole("dialog", {
    name: "Pesanan berhasil dibuat",
  });
  await expect(result).toBeVisible();
  await expect(result).toContainText("ORD-201");
  await expect(result).toContainText("Menunggu konfirmasi merchant");

  await result.getByRole("button", { name: "Tutup", exact: true }).click();

  // On mobile the logout lives in the off-canvas sidebar, so open the drawer
  // before looking for it.
  if (testInfo.project.name === "mobile") {
    await page.getByRole("button", { name: "Buka menu" }).click();
    await expect(page.locator(".sidebar")).toBeVisible();
  }

  await page.getByRole("button", { name: /Keluar/ }).click();
  await expect(page).toHaveURL(/\/login/);
  await loginAs(page, "merchant");

  const card = orderCard(page, "ORD-201");
  await expect(card).toBeVisible();
  await card.getByRole("button", { name: /Konfirmasi Cash/ }).click();

  await expect(card).toContainText("Sudah Dibayar");
  await expect(card).toContainText("Berhasil");
  await expect(
    page
      .getByRole("status")
      .filter({ hasText: "ORD-201 diperbarui" })
  ).toBeVisible();
});

test("student: empty order history", async ({ page }) => {
  await loginAs(page, "empty-student");
  await page.goto("/student/orders");

  await expect(
    page.getByRole("heading", { name: "Riwayat Pesanan" })
  ).toBeVisible();
  await expect(page.getByText("Belum ada pesanan")).toBeVisible();
});