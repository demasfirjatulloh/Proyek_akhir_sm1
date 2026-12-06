import "@testing-library/jest-dom/vitest";
import { afterEach } from "vitest";
import { cleanup } from "@testing-library/react";

// Runs before each test file; jsdom environment is configured in vite.config.js.
afterEach(() => {
  cleanup();
  localStorage.clear();
  delete document.documentElement.dataset.role;
});