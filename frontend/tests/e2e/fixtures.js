import { test as base } from "@playwright/test";
import { MockApi } from "./mock-api.js";

export const test = base.extend({
  mockApi: [
    async ({ page }, use) => {
      const api = new MockApi(page);
      await api.install();
      await use(api);
    },
    { auto: true },
  ],
});

test.afterEach(async ({ mockApi }, testInfo) => {
  await mockApi.saveArtifacts(testInfo);

  const unhandled = mockApi.requests.filter((request) => request.unhandled);
  if (unhandled.length > 0) {
    throw new Error(
      `Unhandled mock API requests: ${unhandled
        .map((request) => `${request.method} ${request.path}`)
        .join(", ")}`
    );
  }
});

export { expect } from "@playwright/test";