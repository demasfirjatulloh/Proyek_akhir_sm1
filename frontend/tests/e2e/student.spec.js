import { test, expect } from "./fixtures.js";
import {
  addMenuItem,
  loginAs,
  orderCard,
} from "./helpers.js";
import { saveScreenshot } from "./paths.js";

async function captureScrollIntoView(page) {
  await page.addInitScript(() => {
    window.__scrollIntoViewCalls = [];
    const original = Element.prototype.scrollIntoView;
    Element.prototype.scrollIntoView = function (options) {
      window.__scrollIntoViewCalls.push({
        behavior: options?.behavior ?? "auto",
        block: options?.block ?? "start",
        targetClass: this.classList?.contains("cart-panel") ? "cart-panel" : null,
      });
      return original.call(this, options);
    };
  });
}

async function lastCartScrollCall(page) {
  await expect
    .poll(() =>
      page.evaluate(() =>
        (window.__scrollIntoViewCalls ?? []).filter(
          (call) => call.targetClass === "cart-panel"
        ).length
      )
    )
    .toBeGreaterThan(0);

  return page.evaluate(() =>
    window.__scrollIntoViewCalls
      .filter((call) => call.targetClass === "cart-panel")
      .at(-1)
  );
}

async function focusCartSummary(page) {
  for (let index = 0; index < 100; index += 1) {
    await page.keyboard.press("Tab");
    const label = await page.evaluate(() => {
      const element = document.activeElement;
      return element?.closest?.("button")?.getAttribute("aria-label") ?? "";
    });
    if (label.includes("Lihat keranjang")) return;
  }
  throw new Error("Could not focus the cart summary button");
}

function parseRgb(value) {
  const match = value.match(/rgba?\(([^)]+)\)/);
  if (!match) throw new Error(`Unsupported color: ${value}`);
  return match[1].split(",").slice(0, 3).map((part) => Number.parseFloat(part.trim()));
}

function relativeLuminance([r, g, b]) {
  const channel = (value) => {
    const normalized = value / 255;
    return normalized <= 0.03928
      ? normalized / 12.92
      : ((normalized + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

function contrastRatio(first, second) {
  const [lighter, darker] = [relativeLuminance(first), relativeLuminance(second)].sort(
    (a, b) => b - a
  );
  return (lighter + 0.05) / (darker + 0.05);
}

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
  await expect(page.locator(".cart-total").getByText("Rp 30.000")).toBeVisible();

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

test("student: sticky cart bar is hidden on desktop and visible on mobile", async ({
  page,
}, testInfo) => {
  await loginAs(page, "student");
  await addMenuItem(page, "Nasi Bakar Ayam");

  const bar = page.locator(".mobile-cart-bar");

  if (testInfo.project.name === "desktop") {
    await expect(bar).toBeHidden();
  } else {
    await expect(bar).toBeVisible();
  }
});

test("student: empty order history", async ({ page }) => {
  await loginAs(page, "empty-student");
  await page.goto("/student/orders");

  await expect(
    page.getByRole("heading", { name: "Riwayat Pesanan" })
  ).toBeVisible();
  await expect(page.getByText("Belum ada pesanan")).toBeVisible();
});

test("student: mobile sticky cart bar exposes count, total, and checkout", async (
  { page },
  testInfo
) => {
  test.skip(testInfo.project.name !== "mobile", "mobile-only");

  await loginAs(page, "student");
  await addMenuItem(page, "Nasi Bakar Ayam");
  await addMenuItem(page, "Es Teh Manis");

  const bar = page.locator(".mobile-cart-bar");
  await expect(bar).toBeVisible();
  await expect(bar).toContainText("2 item");
  await expect(bar).toContainText("Rp 30.000");

  await expect(page.locator(".student-ordering")).toBeVisible();
  expect(
    await page.evaluate(() => getComputedStyle(document.body).paddingBottom)
  ).toBe("0px");
  expect(
    await page
      .locator(".student-ordering")
      .first()
      .evaluate((element) => getComputedStyle(element).paddingBottom)
  ).toMatch(/^[1-9]\d*px/);

  await saveScreenshot(page, testInfo, "student-mobile-cart-bar");

  await bar.getByRole("button", { name: "Checkout dari keranjang" }).click();
  const checkout = page.getByRole("dialog", { name: "Buat pesanan" });
  await expect(checkout).toBeVisible();
  await expect(checkout).toContainText("Rp 30.000");
  await expect(bar).toBeHidden();
});

test("student: cart summary uses smooth scroll by default", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "mobile", "mobile-only");

  await page.emulateMedia({ reducedMotion: "no-preference" });
  await captureScrollIntoView(page);
  await loginAs(page, "student");
  await addMenuItem(page, "Nasi Bakar Ayam");

  await page.getByRole("button", { name: /lihat keranjang/i }).click();
  const call = await lastCartScrollCall(page);

  expect(call).toMatchObject({ behavior: "smooth", block: "start" });
});

test("student: cart summary uses auto scroll when reduced motion", async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== "mobile", "mobile-only");

  await page.emulateMedia({ reducedMotion: "reduce" });
  await captureScrollIntoView(page);
  await loginAs(page, "student");
  await addMenuItem(page, "Nasi Bakar Ayam");

  await page.getByRole("button", { name: /lihat keranjang/i }).click();
  const call = await lastCartScrollCall(page);

  expect(call).toMatchObject({ behavior: "auto", block: "start" });
});

test("student: mobile cart bar focus ring has at least 3:1 contrast", async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== "mobile", "mobile-only");

  await loginAs(page, "student");
  await addMenuItem(page, "Nasi Bakar Ayam");

  const bar = page.locator(".mobile-cart-bar");
  const summary = bar.getByRole("button", { name: /lihat keranjang/i });
  await focusCartSummary(page);

  const style = await summary.evaluate((element) => {
    const styles = getComputedStyle(element);
    return {
      width: styles.outlineWidth,
      offset: styles.outlineOffset,
      color: styles.outlineColor,
      focusVisible: element.matches(":focus-visible"),
    };
  });
  const barBackground = await bar.evaluate((element) =>
    getComputedStyle(element).backgroundColor
  );

  expect(style.focusVisible).toBe(true);
  expect(style.width).toBe("3px");
  expect(style.offset).toBe("2px");
  expect(
    contrastRatio(parseRgb(style.color), parseRgb(barBackground))
  ).toBeGreaterThanOrEqual(3);
});

test("student: unpaid QRIS result keeps order details above the footer", async ({
  page,
}, testInfo) => {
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
  await expect(page.locator(".mobile-cart-bar")).toBeHidden();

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

  await expect(result.getByText("Nasi Bakar Ayam")).toBeVisible();
  await expect(result.getByText("Es Teh Manis")).toBeVisible();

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

  await saveScreenshot(
    page,
    testInfo,
    `student-result-unpaid-${testInfo.project.name}`
  );
});
