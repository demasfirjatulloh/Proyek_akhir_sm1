import { test, expect } from "./fixtures.js";
import { loginAs } from "./helpers.js";

test(
  "admin: loads tenants, categories, and recent order monitoring",
  async ({ page }, testInfo) => {
    await loginAs(page, "admin");
    await expect(page.getByRole("heading", { name: "Dashboard Admin" })).toBeVisible();

    for (const tenant of [
      "Kantin Nusantara",
      "Rasa Lima",
      "Kopi Magis",
    ]) {
      await expect(
        page.locator(".tenant-card").filter({ hasText: tenant })
      ).toBeVisible();
    }

    await page.getByRole("tab", { name: /Kategori/ }).click();

    if (testInfo.project.name === "mobile") {
      const cards = page.getByRole("list", { name: /daftar kategori/i });
      await expect(cards).toBeVisible();
      await expect(
        page.getByRole("table", { name: /daftar kategori/i })
      ).toHaveCount(0);
      await expect(
        cards.getByRole("listitem", { name: "Kategori Makanan" })
      ).toBeVisible();
    } else {
      const table = page.getByRole("table", { name: /daftar kategori/i });
      await expect(table).toBeVisible();

      for (const category of ["Makanan", "Minuman", "Camilan"]) {
        await expect(
          table.getByRole("row", { name: new RegExp(category) })
        ).toBeVisible();
      }
    }

    await expect(
      page.getByRole("heading", { name: "Aktifitas order terbaru" })
    ).toBeVisible();
    await expect(page.getByText("ORD-113")).toBeVisible();
    await expect(page.getByText("ORD-112")).toBeVisible();
  }
);

test("admin: creates and edits a tenant through the modal", async ({ page }) => {
  await loginAs(page, "admin");

  await page.getByRole("button", { name: /Tambah Tenant/ }).click();
  const createDialog = page.getByRole("dialog", { name: "Tambah tenant" });
  await expect(createDialog).toBeVisible();

  await createDialog.getByLabel("Nama tenant").fill("Kantin Uji Fiktif");
  await createDialog.getByLabel("Deskripsi").fill("Untuk QA fiktif");
  await createDialog.getByRole("button", { name: "Simpan" }).click();

  await expect(page.getByText("Data berhasil disimpan.")).toBeVisible();
  await expect(
    page.locator(".tenant-card").filter({ hasText: "Kantin Uji Fiktif" })
  ).toBeVisible();

  const card = page
    .locator(".tenant-card")
    .filter({ hasText: "Kantin Uji Fiktif" });
  await card.getByRole("button", { name: "Edit" }).click();

  const editDialog = page.getByRole("dialog", { name: "Edit tenant" });
  await expect(editDialog).toBeVisible();
  await expect(editDialog.getByLabel("Nama tenant")).toHaveValue(
    "Kantin Uji Fiktif"
  );

  await editDialog.getByLabel("Nama tenant").fill("Kantin Uji Fiktif Edit");
  await editDialog.getByRole("button", { name: "Simpan" }).click();

  await expect(page.getByText("Data berhasil disimpan.")).toBeVisible();
  await expect(
    page.locator(".tenant-card").filter({ hasText: "Kantin Uji Fiktif Edit" })
  ).toBeVisible();
});

test(
  "admin: creates, edits, and deletes a category with confirmation",
  async ({ page }, testInfo) => {
    test.skip(
      testInfo.project.name === "mobile",
      "mobile category CRUD is covered by admin-crud-mobile.spec.js"
    );

    await loginAs(page, "admin");
  await page.getByRole("tab", { name: /Kategori/ }).click();

  await page.getByRole("button", { name: /Tambah Kategori/ }).click();
  const createDialog = page.getByRole("dialog", { name: "Tambah kategori" });
  await expect(createDialog).toBeVisible();

  await createDialog.getByLabel("Nama kategori").fill("Uji Fiktif");
  await createDialog.getByRole("button", { name: "Simpan" }).click();

  await expect(page.getByText("Data berhasil disimpan.")).toBeVisible();
  await expect(
    page.getByRole("row", { name: /Uji Fiktif/ })
  ).toBeVisible();

  await page
    .getByRole("row", { name: /Uji Fiktif/ })
    .getByRole("button", { name: "Edit kategori Uji Fiktif" })
    .click();

  const editDialog = page.getByRole("dialog", { name: "Edit kategori" });
  await expect(editDialog).toBeVisible();
  await expect(editDialog.getByLabel("Nama kategori")).toHaveValue("Uji Fiktif");

  await editDialog.getByLabel("Nama kategori").fill("Uji Fiktif Edit");
  await editDialog.getByRole("button", { name: "Simpan" }).click();

  await expect(page.getByText("Data berhasil disimpan.")).toBeVisible();
  await expect(
    page.getByRole("row", { name: /Uji Fiktif Edit/ })
  ).toBeVisible();

  const editedRow = page.getByRole("row", { name: /Uji Fiktif Edit/ });
  await editedRow
    .getByRole("button", { name: "Hapus kategori Uji Fiktif Edit" })
    .click();

  const deleteDialog = page.getByRole("dialog", { name: "Hapus kategori?" });
  await expect(deleteDialog).toBeVisible();
  await expect(deleteDialog).toContainText("Uji Fiktif Edit");

  await deleteDialog.getByRole("button", { name: "Batal" }).click();
  await expect(deleteDialog).toHaveCount(0);
  await expect(
    page.getByRole("row", { name: /Uji Fiktif Edit/ })
  ).toBeVisible();

  await page
    .getByRole("row", { name: /Uji Fiktif Edit/ })
    .getByRole("button", { name: "Hapus kategori Uji Fiktif Edit" })
    .click();

  await page
    .getByRole("dialog", { name: "Hapus kategori?" })
    .getByRole("button", { name: "Hapus Kategori" })
    .click();

  await expect(
    page.getByText("Kategori Uji Fiktif Edit berhasil dihapus.")
  ).toBeVisible();
  await expect(
    page.getByRole("row", { name: /Uji Fiktif Edit/ })
  ).toHaveCount(0);

  for (const category of ["Makanan", "Minuman", "Camilan"]) {
    await expect(
      page.getByRole("row", { name: new RegExp(category) })
    ).toBeVisible();
  }
});

test(
  "admin: mobile category cards expose a reachable Edit action",
  async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "mobile", "mobile-only");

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
    expect(box.x + box.width).toBeLessThanOrEqual(390);

    await edit.click();
    const dialog = page.getByRole("dialog", { name: "Edit kategori" });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByLabel("Nama kategori")).toHaveValue("Makanan");
    await dialog.getByRole("button", { name: "Tutup dialog" }).click();
  }
);
