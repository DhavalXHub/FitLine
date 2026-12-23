import { defineConfig } from "@playwright/test";

// Uses the browser already installed on this computer. Set BROWSER_CHANNEL=msedge to test in Edge.
const channel = process.env.CI ? undefined : process.env.BROWSER_CHANNEL ?? "chrome";
// Set LIVE_URL to run the visitor journeys against a deployed site. Signed-in ones need the stand-in for Firebase.
const live = process.env.LIVE_URL;
export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  workers: process.env.CI ? 2 : 4,
  retries: process.env.CI ? 1 : 0,
  // GitHub's machines draw the 3D guide without a graphics card, which is slow.
  timeout: process.env.CI ? 150_000 : 45_000,
  reporter: process.env.CI ? [["list"], ["github"], ["html", { open: "never" }]] : "list",
  use: { channel, trace: "retain-on-failure", launchOptions: { args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream", "--mute-audio"] } },
  projects: [
    { name: "app", testIgnore: /account|emulator/, use: { baseURL: live ?? "http://localhost:4174" } },
    ...(live ? [] : [{ name: "account", testMatch: /account/, use: { baseURL: "http://localhost:4175" } }]),
  ],
  webServer: live ? undefined : [
    { command: "npm run build && npm run preview -- --port 4174 --strictPort", url: "http://localhost:4174", timeout: 120_000, reuseExistingServer: !process.env.CI },
    { command: "npm run build -- --mode e2e && npm run preview -- --mode e2e --port 4175 --strictPort", url: "http://localhost:4175", timeout: 120_000, reuseExistingServer: !process.env.CI },
  ],
});
