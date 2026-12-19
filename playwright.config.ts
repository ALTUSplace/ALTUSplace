import { defineConfig, devices } from "playwright/test";

/**
 * Geometry checks that only a real browser can make.
 *
 * These live outside `vitest.config.ts`'s include list on purpose: vitest runs
 * in node with no layout engine, so anything that asserts a pixel box has to be
 * a Playwright project. Run with `pnpm test:visual`.
 */
export default defineConfig({
  testDir: "./tests/visual",
  testMatch: /.*\.pw\.ts$/,
  fullyParallel: false,
  reporter: [["list"]],
  webServer: {
    command: "npx vite --port 5177 --strictPort",
    url: "http://localhost:5177",
    reuseExistingServer: true,
    timeout: 180_000,
  },
  use: { baseURL: "http://localhost:5177" },
  projects: [
    { name: "phone-390", use: { ...devices["Desktop Chrome"], viewport: { width: 390, height: 844 } } },
    { name: "desktop-1280", use: { ...devices["Desktop Chrome"], viewport: { width: 1280, height: 800 } } },
  ],
});
