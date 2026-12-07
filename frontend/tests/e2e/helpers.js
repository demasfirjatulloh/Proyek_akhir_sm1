import { expect } from "@playwright/test";
import { saveScreenshot } from "./paths.js";
import { auditAxe } from "./axe.js";

export async function loginAs(page, role) {
  await page.goto("/login");

  if (role === "admin") {
    await page.getByLabel("Email").fill("admin@smartcanteen.test");
    await page.getByLabel("Password").fill("MockAdmin123!");
  } else if (role === "empty-student") {
    await page.getByLabel("Email").fill("empty@smartcanteen.test");
    await page.getByLabel("Password").fill("Demo123!");
  } else {
    const label = role === "student" ? "Siswa" : "Merchant";
    await page
      .getByRole("button", { name: new RegExp(label, "i") })
      .click();
  }

  await page.getByRole("button", { name: "Masuk" }).click();

  const destination =
    role === "admin"
      ? "/admin"
      : role === "merchant"
        ? "/merchant"
        : "/student";

  await page.waitForURL(new RegExp(`${destination}(/|$|/orders)?`));
}

export async function addMenuItem(page, menuName) {
  const card = page.locator(".menu-card").filter({ hasText: menuName });
  await card.getByRole("button", { name: /Tambah/ }).click();
}

export function orderCard(page, orderNumber) {
  return page.locator(".order-card").filter({ hasText: orderNumber });
}

export function statValue(page, label) {
  return page
    .locator(".stat-card")
    .filter({ hasText: label })
    .locator("strong");
}

export async function auditAndScreenshot(page, testInfo, name) {
  const screenshot = await saveScreenshot(page, testInfo, name);
  const { file, results } = await auditAxe(page, testInfo, name);
  return { name, screenshot, axeFile: file, results };
}

export function collectViolations(results, label) {
  return results.violations.map((violation) => ({
    state: label,
    id: violation.id,
    impact: violation.impact,
    help: violation.help,
    nodes: violation.nodes.map((node) => node.target.join(" ")),
  }));
}