import { defineConfig } from "@playwright/test";

/** Real Firebase code against Firebase's emulator. Start it with `npm run test:firebase`. */
export default defineConfig({
  testDir: "e2e/emulator",
  workers: 2,
  fullyParallel: true,
  timeout: 120_000,
  expect: { timeout: 15_000 },
  reporter: process.env.CI ? [["list"], ["github"]] : "list",
  use: { actionTimeout: 20_000, baseURL: "http://localhost:4176", channel: process.env.CI ? undefined : "chrome", trace: "retain-on-failure" },
  webServer: { command: "npm run build -- --mode emulator && npm run preview -- --mode emulator --port 4176 --strictPort", url: "http://localhost:4176", timeout: 120_000 },
});
