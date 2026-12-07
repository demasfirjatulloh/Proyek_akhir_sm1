import { test, expect } from "./fixtures.js";
import { addMenuItem, loginAs, orderCard, statValue } from "./helpers.js";

test("student 360: sticky cart bar and checkout", async ({ page }) => {
  await loginAs(page, "student");
  await addMenuItem(page, "Nasi Bakar Ayam");
  await addMenuItem(page, "Es Teh Manis");

  const bar = page.locator(".mobile-cart-bar");
  await expect(bar).toBeVisible();
  await expect(bar).toContainText("2 item");
  await expect(bar).toContainText("Rp 30.000");

  const box = await bar.boundingBox();
  expect(box).not.toBeNull();
  expect(box.y).toBeGreaterThanOrEqual(0);
  expect(box.y + box.height).toBeLessThanOrEqual(800);

  await bar.getByRole("button", { name: "Checkout dari keranjang" }).click();
  const checkout = page.getByRole("dialog", { name: "Buat pesanan" });
  await expect(checkout).toBeVisible();
  await expect(checkout).toContainText("Rp 30.000");
});

test("merchant 360: READY note and completed/cancelled stats", async ({ page }) => {
  await page.goto("/login");
  await page.getByRole("button", { name: /Merchant/ }).click();
  await page.getByRole("button", { name: "Masuk" }).click();
  await expect(page).toHaveURL(/\/merchant/);

  const ready = orderCard(page, "ORD-105");
  await expect(ready).toBeVisible();
  await expect(ready).toContainText("Pesanan siap diambil di tenant.");
  await expect(ready).not.toContainText("Order selesai atau dibatalkan.");

  await expect(statValue(page, "Selesai")).toHaveText("1");
  await expect(
    page.locator(".stat-card").filter({ hasText: "Selesai" })
  ).toContainText("Dibatalkan: 1");
});

test("admin 360: category cards expose a reachable Edit action", async ({ page }) => {
  await loginAs(page, "admin");
  await page.getByRole("tab", { name: /Kategori/ }).click();

  const cards = page.getByRole("list", { name: /daftar kategori/i });
  await expect(cards).toBeVisible();
  await expect(
    page.getByRole("table", { name: /daftar kategori/i })
  ).toHaveCount(0);

  const edit = cards.getByRole("button", { name: "Edit kategori Makanan" });
  await expect(edit).toBeVisible();
  const box = await edit.boundingBox();
  expect(box).not.toBeNull();
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(360);

  await edit.click();
  const dialog = page.getByRole("dialog", { name: "Edit kategori" });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByLabel("Nama kategori")).toHaveValue("Makanan");
  await dialog.getByRole("button", { name: "Tutup dialog" }).click();
});

test("student 360: unpaid QRIS details stay above footer and confirm is reachable", async ({
  page,
}) => {
  await loginAs(page, "student");
  await addMenuItem(page, "Nasi Bakar Ayam");
  await addMenuItem(page, "Es Teh Manis");

  await page.getByRole("button", { name: /Lanjut ke Checkout/ }).click();
  const checkout = page.getByRole("dialog", { name: "Buat pesanan" });
  await expect(checkout).toBeVisible();
  await checkout.getByRole("button", { name: "Buat Pesanan" }).click();

  const result = page.getByRole("dialog", {
    name: "Pesanan berhasil dibuat",
  });
  await expect(result).toBeVisible();

  const detail = result.locator(".order-detail");
  await expect(detail).toBeVisible();
  await expect(result.locator(".order-item")).toHaveCount(2);

  const modalBox = await result.boundingBox();
  const detailBox = await detail.boundingBox();
  const footerBox = await result.locator(".modal-footer").boundingBox();

  expect(modalBox).not.toBeNull();
  expect(detailBox).not.toBeNull();
  expect(footerBox).not.toBeNull();
  expect(detailBox.y).toBeGreaterThanOrEqual(modalBox.y - 1);
  expect(detailBox.y + detailBox.height).toBeLessThanOrEqual(footerBox.y + 1);

  const confirm = result.getByRole("button", {
    name: /Konfirmasi Pembayaran QRIS/,
  });
  await confirm.scrollIntoViewIfNeeded();
  await expect(confirm).toBeVisible();

  const confirmBox = await confirm.boundingBox();
  expect(confirmBox).not.toBeNull();
  expect(confirmBox.y + confirmBox.height).toBeLessThanOrEqual(footerBox.y + 1);

  await confirm.click();
  await expect(page.getByText("Pembayaran QRIS simulasi berhasil")).toBeVisible();
});

test("360: mobile bottom padding is scoped to the cart page", async ({ page }) => {
  const bodyPadding = () =>
    page.evaluate(() => getComputedStyle(document.body).paddingBottom);
  const pagePadding = () =>
    page
      .locator(".student-ordering")
      .first()
      .evaluate((element) => getComputedStyle(element).paddingBottom);

  await page.goto("/login");
  expect(await bodyPadding()).toBe("0px");

  await page.goto("/register");
  expect(await bodyPadding()).toBe("0px");

  await page.evaluate(() => localStorage.clear());
  await loginAs(page, "admin");
  expect(await bodyPadding()).toBe("0px");

  await page.evaluate(() => localStorage.clear());
  await loginAs(page, "merchant");
  expect(await bodyPadding()).toBe("0px");

  await page.evaluate(() => localStorage.clear());
  await loginAs(page, "student");
  await expect(page.getByRole("heading", { name: "Buat Pesanan" })).toBeVisible();
  expect(await bodyPadding()).toBe("0px");
  expect(await pagePadding()).toMatch(/^[1-9]\d*px/);
});
