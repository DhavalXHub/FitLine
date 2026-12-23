import { expect, test } from "@playwright/test";
import { watch } from "./helpers";

test("the form check starts under the live site's security rules", async ({ page }) => {
  const clean = watch(page);
  await page.goto("/try");
  await page.getByRole("button", { name: "Turn on my camera" }).click();
  // The test camera shows a moving pattern, so the checker must load, look, and find nobody.
  await expect(page.getByText("Body in view")).toBeVisible({ timeout: 40_000 });
  await page.getByRole("button", { name: "Turn the camera off" }).click();
  await expect(page.locator("video")).toHaveCount(0);
  clean();
});
test("a blocked camera is explained", async ({ page }) => {
  await page.addInitScript(() => { navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException("no", "NotAllowedError")); });
  await page.goto("/try");
  await page.getByRole("button", { name: "Turn on my camera" }).click();
  await expect(page.getByRole("alert")).toContainText("Camera access is blocked");
});
test("exercise videos load under the live site's security rules", async ({ page }) => {
  const blocked: string[] = [];
  page.on("console", (m) => { if (/Content Security Policy/.test(m.text()) && !/youtube/.test(m.location().url)) blocked.push(m.text()); });
  await page.goto("/");
  await page.locator("#guide").getByRole("button", { name: /Play video/ }).click();
  await expect(page.locator("iframe[src*=youtube-nocookie]")).toBeVisible();
  await page.waitForTimeout(1500);
  expect(blocked).toEqual([]);
});
