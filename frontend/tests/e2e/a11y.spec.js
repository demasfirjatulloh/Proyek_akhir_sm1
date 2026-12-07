import { test, expect } from "./fixtures.js";
import {
  addMenuItem,
  auditAndScreenshot,
  collectViolations,
  loginAs,
  orderCard,
} from "./helpers.js";

function allViolations(results) {
  return results.flatMap((result) => collectViolations(result.results, result.name));
}

function durationMs(value) {
  if (value === "none" || value === "0s" || value === "0ms") return 0;
  if (value.endsWith("ms")) return Number.parseFloat(value);
  if (value.endsWith("s")) return Number.parseFloat(value) * 1000;
  return Number.parseFloat(value);
}

function isMobileProject(projectName) {
  return projectName === "mobile" || projectName === "mobile-360-a11y";
}

test("a11y sweep: student pages and relevant states", async ({ page }, testInfo) => {
  const results = [];

  await page.goto("/login");
  results.push(await auditAndScreenshot(page, testInfo, "login"));

  await page.goto("/register");
  results.push(await auditAndScreenshot(page, testInfo, "register"));

  await loginAs(page, "student");
  await expect(
    page.getByRole("heading", { name: "Buat Pesanan" })
  ).toBeVisible();
  results.push(await auditAndScreenshot(page, testInfo, "student-ordering"));

  await addMenuItem(page, "Nasi Bakar Ayam");
  await addMenuItem(page, "Es Teh Manis");
  await expect(page.getByRole("heading", { name: "Keranjang" })).toBeVisible();
  results.push(await auditAndScreenshot(page, testInfo, "student-cart"));

  if (isMobileProject(testInfo.project.name)) {
    const bar = page.locator(".mobile-cart-bar");
    await expect(bar).toBeVisible();
    results.push(
      await auditAndScreenshot(page, testInfo, "student-mobile-cart-bar")
    );
  }

  await page.getByRole("button", { name: /Lanjut ke Checkout/ }).click();
  const checkout = page.getByRole("dialog", { name: "Buat pesanan" });
  await expect(checkout).toBeVisible();
  results.push(
    await auditAndScreenshot(page, testInfo, "student-checkout-modal")
  );

  await checkout.getByRole("button", { name: "Buat Pesanan" }).click();
  const result = page.getByRole("dialog", {
    name: "Pesanan berhasil dibuat",
  });
  await expect(result).toBeVisible();
  results.push(
    await auditAndScreenshot(page, testInfo, "student-result-unpaid")
  );

  await result
    .getByRole("button", { name: /Konfirmasi Pembayaran QRIS/ })
    .click();
  const paid = page.getByRole("dialog", { name: "Pembayaran berhasil" });
  await expect(paid).toBeVisible();
  results.push(await auditAndScreenshot(page, testInfo, "student-result-paid"));

  await paid
    .getByRole("button", { name: /Lihat riwayat pesanan/ })
    .click();
  await expect(page).toHaveURL(/\/student\/orders/);
  await expect(orderCard(page, "ORD-201")).toBeVisible();
  results.push(await auditAndScreenshot(page, testInfo, "student-orders"));

  const target = orderCard(page, "ORD-101");
  await target.getByRole("button", { name: /Batalkan/ }).click();
  const cancelDialog = page.getByRole("dialog", { name: "Batalkan pesanan?" });
  await expect(cancelDialog).toBeVisible();
  results.push(
    await auditAndScreenshot(page, testInfo, "student-cancel-modal")
  );

  expect(allViolations(results)).toEqual([]);
});

test("a11y sweep: merchant orders and cancel warning modal", async ({
  page,
}, testInfo) => {
  const results = [];

  await loginAs(page, "merchant");
  await expect(page.getByRole("heading", { name: "Kelola Order" })).toBeVisible();
  results.push(await auditAndScreenshot(page, testInfo, "merchant-orders"));

  const card = orderCard(page, "ORD-109");
  await card.getByRole("button", { name: /Batalkan Order/ }).click();
  const dialog = page.getByRole("dialog", { name: "Batalkan order?" });
  await expect(dialog).toBeVisible();
  results.push(
    await auditAndScreenshot(page, testInfo, "merchant-cancel-modal")
  );

  expect(allViolations(results)).toEqual([]);
});

test("a11y sweep: admin tables and modal states", async ({ page }, testInfo) => {
  const results = [];

  await loginAs(page, "admin");
  await expect(
    page.getByRole("heading", { name: "Dashboard Admin" })
  ).toBeVisible();
  results.push(await auditAndScreenshot(page, testInfo, "admin-tenants"));

  await page.getByRole("button", { name: /Tambah Tenant/ }).click();
  await expect(page.getByRole("dialog", { name: "Tambah tenant" })).toBeVisible();
  results.push(
    await auditAndScreenshot(page, testInfo, "admin-tenant-create-modal")
  );
  await page
    .getByRole("dialog", { name: "Tambah tenant" })
    .getByRole("button", { name: "Tutup dialog" })
    .click();

  await page.getByRole("tab", { name: /Kategori/ }).click();

  if (isMobileProject(testInfo.project.name)) {
    const cards = page.getByRole("list", { name: /daftar kategori/i });
    await expect(cards).toBeVisible();
    await expect(
      page.getByRole("table", { name: /daftar kategori/i })
    ).toHaveCount(0);
    results.push(
      await auditAndScreenshot(page, testInfo, "admin-mobile-categories-cards")
    );
  } else {
    const table = page.getByRole("table", { name: /daftar kategori/i });
    await expect(table).toBeVisible();
    results.push(
      await auditAndScreenshot(page, testInfo, "admin-categories")
    );
  }

  await page
    .getByRole("button", { name: "Edit kategori Minuman" })
    .click();
  await expect(page.getByRole("dialog", { name: "Edit kategori" })).toBeVisible();
  results.push(
    await auditAndScreenshot(page, testInfo, "admin-category-edit-modal")
  );
  await page
    .getByRole("dialog", { name: "Edit kategori" })
    .getByRole("button", { name: "Tutup dialog" })
    .click();

  await page
    .getByRole("button", { name: "Hapus kategori Minuman" })
    .click();
  await expect(page.getByRole("dialog", { name: "Hapus kategori?" })).toBeVisible();
  results.push(
    await auditAndScreenshot(page, testInfo, "admin-category-delete-modal")
  );

  expect(allViolations(results)).toEqual([]);
});

test.describe("reduced motion", () => {
  test.use({ reducedMotion: "reduce" });

  test("reduced motion collapses transitions and animations", async ({ page }) => {
    await loginAs(page, "student");
    await expect(
      page.getByRole("heading", { name: "Buat Pesanan" })
    ).toBeVisible();

    const matches = await page.evaluate(() =>
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    );
    expect(matches).toBe(true);

    const durations = await page.locator("button, .spinner").evaluateAll(
      (elements) =>
        elements.slice(0, 25).map((element) => {
          const style = getComputedStyle(element);
          return `${style.transitionDuration}|${style.animationDuration}`;
        })
    );

    expect(durations.length).toBeGreaterThan(0);
    for (const value of durations) {
      const [transition, animation] = value.split("|");
      expect(durationMs(transition)).toBeLessThanOrEqual(0.011);
      expect(durationMs(animation)).toBeLessThanOrEqual(0.011);
    }
  });
});
