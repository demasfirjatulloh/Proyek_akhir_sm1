import { test, expect } from "./fixtures.js";
import { loginAs } from "./helpers.js";
import { auditAxe } from "./axe.js";
import { saveScreenshot } from "./paths.js";

test("regression: Merchant order detail heading order is sequential", async ({
  page,
}, testInfo) => {
  await loginAs(page, "merchant");
  await expect(
    page.getByRole("heading", { name: "Kelola Order" })
  ).toBeVisible();
  await expect(page.locator(".order-card")).toHaveCount(10);
  await expect(page.locator(".order-detail").first()).toBeVisible();
  await saveScreenshot(page, testInfo, "merchant-heading-order-after");

  const { results } = await auditAxe(
    page,
    testInfo,
    "merchant-heading-order"
  );
  expect(results.violations).toEqual([]);

  const headings = await page
    .locator("h1,h2,h3,h4,h5,h6")
    .evaluateAll((elements) =>
      elements.map((element) => ({
        tag: element.tagName.toLowerCase(),
        level: Number(element.tagName[1]),
        text: (element.innerText || "").trim().slice(0, 100),
      }))
    );

  expect(
    headings.filter(
      (heading) =>
        heading.tag === "h4" &&
        heading.text.toLowerCase().includes("detail pesanan")
    )
  ).toEqual([]);

  let previousLevel = 0;
  for (const heading of headings) {
    expect(heading.level).toBeLessThanOrEqual(previousLevel + 1);
    previousLevel = heading.level;
  }
});