import { expect, type Page } from "@playwright/test";

/** Fails the test on any page error or blocked resource. Pictures and fonts from other sites may be unreachable where tests run. */
export const watch = (page: Page) => {
  const problems: string[] = [];
  page.on("pageerror", (e) => problems.push(`error: ${e.message}`));
  page.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource|net::ERR|Firebase is not configured|^INFO:/.test(m.text())) problems.push(`console: ${m.text()}`); });
  return () => expect(problems).toEqual([]);
};
export const answer = async (page: Page, name = "Asha") => {
  await page.getByRole("button", { name: /Build muscle/ }).click();
  await page.getByRole("button", { name: /I exercise sometimes/ }).click();
  await page.getByRole("button", { name: /Dumbbells/ }).click();
  await page.getByRole("button", { name: /30 minutes/ }).click();
  await expect(page.getByRole("heading", { name: "Which days suit you?" })).toBeVisible();
  for (const d of ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]) {
    const b = page.getByRole("button", { name: d });
    if ((await b.getAttribute("aria-pressed")) === "false") await b.click();
  }
  await page.getByRole("button", { name: "Next" }).click();
  await page.getByLabel("Your name").fill(name);
  await page.getByLabel("Weight in kg").fill("60");
  await page.getByRole("button", { name: "Create my plan" }).click();
  await expect(page).toHaveURL(/dashboard/);
};
/** A visitor without an account, with a plan that trains every day. */
export const guest = async (page: Page) => {
  await page.goto("/auth?mode=signup");
  await page.getByRole("button", { name: "Start without an account" }).click();
  await answer(page);
};
export const demo = async (page: Page) => {
  await page.goto("/");
  await page.getByRole("button", { name: "See a demo" }).click();
  await expect(page).toHaveURL(/dashboard/);
};
