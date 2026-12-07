import { test, expect } from "./fixtures.js";
import { loginAs } from "./helpers.js";

async function openCategoryCards(page) {
  await loginAs(page, "admin");
  await page.getByRole("tab", { name: /Kategori/ }).click();

  const cards = page.getByRole("list", { name: /daftar kategori/i });
  await expect(cards).toBeVisible();
  await expect(
    page.getByRole("table", { name: /daftar kategori/i })
  ).toHaveCount(0);
  await cards.getByRole("listitem").first().scrollIntoViewIfNeeded();

  return cards;
}

async function createCategory(page, cards, name) {
  await page.getByRole("button", { name: /Tambah Kategori/ }).click();
  const dialog = page.getByRole("dialog", { name: "Tambah kategori" });
  await expect(dialog).toBeVisible();

  await dialog.getByLabel("Nama kategori").fill(name);
  await dialog.getByRole("button", { name: "Simpan" }).click();

  await expect(page.getByText("Data berhasil disimpan.")).toBeVisible();
  await expect(
    cards.getByRole("listitem", { name: `Kategori ${name}` })
  ).toBeVisible();
  await expect(dialog).toHaveCount(0);
}

test("admin: mobile card creates category with validation and feedback", async ({
  page,
}) => {
  const cards = await openCategoryCards(page);
  const initialCount = await cards.getByRole("listitem").count();

  await page.getByRole("button", { name: /Tambah Kategori/ }).click();
  const dialog = page.getByRole("dialog", { name: "Tambah kategori" });
  await expect(dialog).toBeVisible();

  await dialog.getByRole("button", { name: "Simpan" }).click();
  await expect(dialog).toBeVisible();
  await expect(page.getByText("Data berhasil disimpan.")).toHaveCount(0);
  await dialog.getByRole("button", { name: "Batal" }).click();
  await expect(dialog).toHaveCount(0);

  const name = "Kategori E2E Create";
  await createCategory(page, cards, name);

  await expect(cards.getByRole("listitem")).toHaveCount(initialCount + 1);
  await expect(
    cards.getByRole("listitem", { name: `Kategori ${name}` })
  ).toBeVisible();
});

test("admin: mobile card edits category and verifies the change", async ({
  page,
}) => {
  const cards = await openCategoryCards(page);
  const original = "Kategori E2E Edit";
  const updated = "Kategori E2E Edit Updated";

  await createCategory(page, cards, original);

  await cards
    .getByRole("button", { name: `Edit kategori ${original}` })
    .click();
  const dialog = page.getByRole("dialog", { name: "Edit kategori" });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByLabel("Nama kategori")).toHaveValue(original);

  await dialog.getByLabel("Nama kategori").fill(updated);
  await dialog.getByRole("button", { name: "Simpan" }).click();

  await expect(page.getByText("Data berhasil disimpan.")).toBeVisible();
  await expect(
    cards.getByRole("listitem", { name: `Kategori ${updated}`, exact: true })
  ).toBeVisible();
  await expect(
    cards.getByRole("listitem", {
      name: `Kategori ${original}`,
      exact: true,
    })
  ).toHaveCount(0);
});

test("admin: mobile card delete can be cancelled and keeps the category", async ({
  page,
}) => {
  const cards = await openCategoryCards(page);
  const name = "Kategori E2E Delete Cancel";

  await createCategory(page, cards, name);

  await cards
    .getByRole("button", { name: `Hapus kategori ${name}` })
    .click();
  const dialog = page.getByRole("dialog", { name: "Hapus kategori?" });
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText(name);

  await dialog.getByRole("button", { name: "Batal" }).click();
  await expect(dialog).toHaveCount(0);
  await expect(
    cards.getByRole("listitem", { name: `Kategori ${name}` })
  ).toBeVisible();
});

test("admin: mobile card delete can be confirmed and removes the category", async ({
  page,
}) => {
  const cards = await openCategoryCards(page);
  const name = "Kategori E2E Delete Confirm";

  await createCategory(page, cards, name);

  await cards
    .getByRole("button", { name: `Hapus kategori ${name}` })
    .click();
  const dialog = page.getByRole("dialog", { name: "Hapus kategori?" });
  await expect(dialog).toBeVisible();

  await dialog.getByRole("button", { name: "Hapus Kategori" }).click();

  await expect(
    page.getByText(`Kategori ${name} berhasil dihapus.`)
  ).toBeVisible();
  await expect(
    cards.getByRole("listitem", { name: `Kategori ${name}` })
  ).toHaveCount(0);
});

test("admin: category layout follows the 600/900 breakpoints", async ({ page }) => {
  await loginAs(page, "admin");
  await page.getByRole("tab", { name: /Kategori/ }).click();

  const cards = page.getByRole("list", { name: /daftar kategori/i });
  const table = page.getByRole("table", { name: /daftar kategori/i });
  const columns = () =>
    cards.locator("li").first().evaluate((element) => {
      const style = getComputedStyle(element.parentElement);
      return style.gridTemplateColumns.split(" ").length;
    });

  await page.setViewportSize({ width: 599, height: 800 });
  await expect(cards).toBeVisible();
  expect(await columns()).toBe(1);

  await page.setViewportSize({ width: 700, height: 800 });
  await expect(cards).toBeVisible();
  expect(await columns()).toBe(2);

  await page.setViewportSize({ width: 900, height: 800 });
  await expect(cards).toBeVisible();
  expect(await columns()).toBe(2);

  await page.setViewportSize({ width: 901, height: 800 });
  await expect(table).toBeVisible();
  await expect(cards).toHaveCount(0);
});
