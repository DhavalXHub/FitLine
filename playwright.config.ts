import { defineConfig } from "@playwright/test";

// Uses the browser already installed on this computer. Set BROWSER_CHANNEL=msedge to test in Edge.
const channel = process.env.CI ? undefined : process.env.BROWSER_CHANNEL ?? "chrome";
export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  workers: process.env.CI ? 2 : 4,
  retries: process.env.CI ? 1 : 0,
  timeout: 45_000,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: { channel, trace: "retain-on-failure", launchOptions: { args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream", "--mute-audio"] } },
  projects: [
    { name: "app", testIgnore: /account/, use: { baseURL: "http://localhost:4174" } },
    { name: "account", testMatch: /account/, use: { baseURL: "http://localhost:4175" } },
  ],
  webServer: [
    { command: "npm run build && npm run preview -- --port 4174 --strictPort", url: "http://localhost:4174", timeout: 120_000, reuseExistingServer: !process.env.CI },
    { command: "npm run build -- --mode e2e && npm run preview -- --mode e2e --port 4175 --strictPort", url: "http://localhost:4175", timeout: 120_000, reuseExistingServer: !process.env.CI },
  ],
});
