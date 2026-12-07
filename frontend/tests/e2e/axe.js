import fs from "node:fs/promises";
import path from "node:path";
import { createRequire } from "module";
import { artifactsDir, safeName } from "./paths.js";

const require = createRequire(import.meta.url);
const axePath = require.resolve("axe-core/axe.min.js");

export async function auditAxe(page, testInfo, name) {
  if (!(await page.evaluate(() => Boolean(window.axe)))) {
    await page.addScriptTag({ path: axePath });
  }

  const results = await page.evaluate(async (options) => {
    return await window.axe.run(document, options);
  }, {
    runOnly: {
      type: "tag",
      values: [
        "wcag2a",
        "wcag2aa",
        "wcag21a",
        "wcag21aa",
        "best-practice",
      ],
    },
  });

  const directory = path.join(artifactsDir, "axe");
  await fs.mkdir(directory, { recursive: true });

  const file = path.join(
    directory,
    `${safeName(`${testInfo.project.name}__${name}`)}.json`
  );
  await fs.writeFile(
    file,
    JSON.stringify(
      {
        name,
        project: testInfo.project.name,
        timestamp: new Date().toISOString(),
        results,
      },
      null,
      2
    )
  );

  return { file, results };
}