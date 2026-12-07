import { test, expect } from "./fixtures.js";
import { orderCard, statValue } from "./helpers.js";

test("merchant: list orders across statuses and isolate tenant data", async ({
  page,
}) => {
  await page.goto("/login");
  await page
    .getByRole("button", { name: /Merchant/ })
    .click();
  await page.getByRole("button", { name: "Masuk" }).click();
  await expect(page).toHaveURL(/\/merchant/);
  await expect(page.getByRole("heading", { name: "Kelola Order" })).toBeVisible();

  for (const order of [
    "ORD-101",
    "ORD-102",
    "ORD-103",
    "ORD-105",
    "ORD-106",
    "ORD-108",
    "ORD-109",
    "ORD-111",
    "ORD-112",
    "ORD-113",
  ]) {
    await expect(orderCard(page, order)).toBeVisible();
  }

  for (const order of ["ORD-104", "ORD-107", "ORD-110"]) {
    await expect(orderCard(page, order)).toHaveCount(0);
  }

  await expect(statValue(page, "Total order")).toHaveText("10");
  await expect(statValue(page, "Menunggu bayar")).toHaveText("3");
  await expect(statValue(page, "Perlu ditindaklanjuti")).toHaveText("5");
  await expect(statValue(page, "Selesai")).toHaveText("1");
  await expect(
    page.locator(".stat-card").filter({ hasText: "Selesai" })
  ).toContainText("Dibatalkan: 1");
});

test("merchant: advance order lifecycle through status actions", async ({
  page,
}) => {
  await page.goto("/login");
  await page
    .getByRole("button", { name: /Merchant/ })
    .click();
  await page.getByRole("button", { name: "Masuk" }).click();
  await expect(page).toHaveURL(/\/merchant/);

  const accept = orderCard(page, "ORD-102");
  await accept.getByRole("button", { name: /Terima Order/ }).click();
  await expect(accept).toContainText("Diterima");
  await expect(
    page.getByRole("status").filter({ hasText: "ORD-102 diperbarui" })
  ).toBeVisible();

  const preparing = orderCard(page, "ORD-103");
  await preparing.getByRole("button", { name: /Mulai Persiapan/ }).click();
  await expect(preparing).toContainText("Menyiapkan");

  const ready = orderCard(page, "ORD-112");
  await ready.getByRole("button", { name: /Tandai Siap/ }).click();
  await expect(ready).toContainText("Siap Ambil");

  const complete = orderCard(page, "ORD-105");
  await complete.getByRole("button", { name: /Selesaikan Order/ }).click();
  await expect(complete).toContainText("Selesai");
});

test("merchant: cancel requires warning confirmation and keeps payment SUCCESS", async ({
  page,
}) => {
  await page.goto("/login");
  await page
    .getByRole("button", { name: /Merchant/ })
    .click();
  await page.getByRole("button", { name: "Masuk" }).click();
  await expect(page).toHaveURL(/\/merchant/);

  const card = orderCard(page, "ORD-109");
  await card.getByRole("button", { name: /Batalkan Order/ }).click();

  const dialog = page.getByRole("dialog", { name: "Batalkan order?" });
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText("Refund belum tersedia");
  await expect(dialog).toContainText("Pembayaran tetap SUCCESS");

  const confirm = dialog.getByRole("button", {
    name: /Konfirmasi Pembatalan/,
  });
  await expect(confirm).toBeDisabled();

  await dialog.getByRole("checkbox").check();
  await expect(confirm).toBeEnabled();

  await confirm.click();

  await expect(card).toContainText("Dibatalkan");
  await expect(card).toContainText("Berhasil");
  await expect(
    page.getByRole("status").filter({ hasText: "ORD-109 dibatalkan" })
  ).toBeVisible();
});

test("merchant: confirm CASH pending order", async ({ page }) => {
  await page.goto("/login");
  await page
    .getByRole("button", { name: /Merchant/ })
    .click();
  await page.getByRole("button", { name: "Masuk" }).click();
  await expect(page).toHaveURL(/\/merchant/);

  const card = orderCard(page, "ORD-101");
  await card.getByRole("button", { name: /Konfirmasi Cash/ }).click();

  await expect(card).toContainText("Sudah Dibayar");
  await expect(card).toContainText("Berhasil");
});

test("merchant: mock order data supports status filtering (data-level)", async ({
  mockApi,
}) => {
  const paid = mockApi.ordersFor(
    { role: "MERCHANT", email: "merchant@smartcanteen.com" },
    new URLSearchParams("status=PAID")
  );

  expect(paid.map((order) => order.order_number)).toEqual([
    "ORD-102",
    "ORD-109",
  ]);
});

test("merchant: READY note and completed/cancelled stats are distinct", async ({
  page,
}) => {
  await page.goto("/login");
  await page.getByRole("button", { name: /Merchant/ }).click();
  await page.getByRole("button", { name: "Masuk" }).click();
  await expect(page).toHaveURL(/\/merchant/);

  const ready = orderCard(page, "ORD-105");
  await expect(ready).toBeVisible();
  await expect(ready).toContainText("Pesanan siap diambil di tenant.");
  await expect(ready).not.toContainText("Order selesai atau dibatalkan.");

  await expect(statValue(page, "Selesai")).toHaveText("1");

  const completedCard = page
    .locator(".stat-card")
    .filter({ hasText: "Selesai" });
  await expect(completedCard).toContainText("Dibatalkan: 1");
});