import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { demo, watch } from "./helpers";

const OPEN = ["/", "/auth", "/auth?mode=signin", "/try", "/privacy", "/nothing-here"];
const INSIDE = ["/dashboard", "/week", "/exercises", "/new-plan", "/progress", "/coach", "/profile", "/setup", "/workout-session?day=mon"];
for (const [size, width, height] of [["small phone", 320, 640], ["phone", 390, 844], ["tablet", 820, 1180], ["laptop", 1366, 768], ["wide", 1920, 1080]] as const)
  test(`every page fits and is accessible on a ${size}`, async ({ page }) => {
    test.setTimeout(150_000);
    const clean = watch(page);
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ reducedMotion: "reduce" });
    const check = async (p: string) => {
      await page.goto(p); await page.getByRole("heading", { level: 1 }).first().waitFor(); await page.waitForTimeout(250);
      expect(await page.evaluate(() => Math.max(document.documentElement.scrollWidth, document.body.scrollWidth)), `${p} is wider than the screen`).toBeLessThanOrEqual(width);
      const { violations } = await new AxeBuilder({ page }).exclude("iframe").analyze();
      expect.soft(violations.map((v) => `${p}: ${v.id} (${v.impact}) ${v.nodes.slice(0, 3).map((n) => n.target.join(" ")).join(" | ")}`)).toEqual([]);
    };
    for (const p of OPEN) await check(p);
    await demo(page);
    for (const p of INSIDE) await check(p);
    clean();
  });
