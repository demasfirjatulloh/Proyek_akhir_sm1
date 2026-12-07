import fs from "node:fs/promises";
import path from "node:path";
import os from "node:os";

export const artifactsDir =
  process.env.PHASE10_ARTIFACTS ||
  path.resolve(os.homedir(), "phase10-batch2-artifacts");

export function safeName(value) {
  return (
    String(value)
      .replace(/[^\w.-]+/g, "_")
      .slice(0, 160) || "artifact"
  );
}

export async function ensureDir(directory) {
  await fs.mkdir(directory, { recursive: true });
  return directory;
}

export async function saveScreenshot(page, testInfo, name) {
  const directory = path.join(
    artifactsDir,
    "screenshots",
    testInfo.project.name
  );
  await ensureDir(directory);

  const file = path.join(directory, `${safeName(name)}.png`);
  await page.screenshot({ path: file, fullPage: false });
  return file;
}