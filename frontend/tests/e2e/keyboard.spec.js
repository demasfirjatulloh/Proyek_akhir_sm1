import { test, expect } from "./fixtures.js";
import { addMenuItem, loginAs } from "./helpers.js";

test("keyboard: login tab order reaches the main controls", async ({ page }) => {
  await page.goto("/login");

  const activeControl = () =>
    page.evaluate(() => {
      const element = document.activeElement;
      if (!element) return "none";
      return (
        element.id ||
        element.getAttribute("aria-label") ||
        (element.innerText || "").trim().slice(0, 40)
      );
    });

  // Phase A - empty form. The submit button is disabled until both fields have
  // values, so Tab correctly skips it and lands on the demo-account switch.
  // Starting from a fresh page load, the first Tab must reach the email field.
  const fromEmptyForm = [];
  for (let index = 0; index < 3; index += 1) {
    await page.keyboard.press("Tab");
    fromEmptyForm.push(await activeControl());
  }
  expect(fromEmptyForm[0]).toBe("email");
  expect(fromEmptyForm[1]).toBe("password");
  expect(fromEmptyForm[2]).toContain("Siswa");

  // Phase B - filled form. The last field written keeps focus, so the next Tab
  // must reach the enabled submit button before the demo-account switch.
  await page.getByLabel("Email").fill("student@smartcanteen.com");
  await page.getByLabel("Password").fill("Demo123!");

  const fromFilledForm = [];
  for (let index = 0; index < 2; index += 1) {
    await page.keyboard.press("Tab");
    fromFilledForm.push(await activeControl());
  }
  expect(fromFilledForm[0]).toContain("Masuk");
  expect(fromFilledForm[1]).toContain("Siswa");
});

test("keyboard: modal focus trap and Escape returns focus to the trigger", async ({
  page,
}) => {
  await loginAs(page, "student");
  await addMenuItem(page, "Nasi Bakar Ayam");

  const trigger = page.getByRole("button", { name: /Lanjut ke Checkout/ });
  await trigger.click();

  const dialog = page.getByRole("dialog", { name: "Buat pesanan" });
  await expect(dialog).toBeVisible();

  const close = dialog.getByRole("button", { name: "Tutup dialog" });
  await expect(close).toBeFocused();

  await page.keyboard.press("Shift+Tab");
  await expect(dialog.getByRole("button", { name: "Buat Pesanan" })).toBeFocused();

  await page.keyboard.press("Tab");
  await expect(close).toBeFocused();

  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(trigger).toBeFocused();
});

test("accessibility: labels, accessible names, and pre-order field", async ({
  page,
}) => {
  await page.goto("/login");
  await expect(page.getByLabel("Email")).toBeVisible();
  await expect(page.getByLabel("Password")).toBeVisible();

  await loginAs(page, "student");
  await addMenuItem(page, "Nasi Bakar Ayam");

  await expect(page.getByRole("button", { name: "Tambah jumlah" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Kurangi jumlah" })).toBeVisible();

  await page.getByRole("button", { name: /Lanjut ke Checkout/ }).click();
  const dialog = page.getByRole("dialog", { name: "Buat pesanan" });
  await expect(dialog).toBeVisible();
  await expect(
    dialog.getByRole("button", { name: "Tutup dialog" })
  ).toBeVisible();

  await dialog.getByRole("button", { name: "Pre-order" }).click();
  await expect(dialog.getByLabel("Waktu pickup")).toBeVisible();

  // The sidebar is off-canvas (visibility: hidden) below 900px, so its
  // logout button is not rendered to the accessibility tree. Count only
  // controls a keyboard/screen-reader user can actually reach.
  const unlabeledButtons = await page
    .locator("button")
    .filter({ visible: true })
    .evaluateAll((buttons) =>
      buttons
        .filter((button) => {
          const text = (button.innerText || "").trim();
          const label = button.getAttribute("aria-label");
          return !text && !label;
        })
        .map((button) => ({
          text: (button.innerText || "").trim().slice(0, 80),
          ariaLabel: button.getAttribute("aria-label"),
          className: button.className,
          id: button.id,
        }))
    );

  expect(unlabeledButtons).toEqual([]);
});