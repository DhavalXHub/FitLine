import { expect, test, type Page } from "@playwright/test";
import { answer, guest, watch } from "./helpers";

const PASS = "correct-horse-1";
const join = async (page: Page, email = "asha@example.com") => {
  await page.goto("/auth?mode=signup");
  await page.getByLabel("Your name").fill("Asha");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: false }).first().fill(PASS);
  await page.locator("form").getByRole("button", { name: "Create account" }).click();
};
const signIn = async (page: Page, password = PASS) => {
  await page.goto("/auth?mode=signin");
  await page.getByLabel("Email").fill("asha@example.com");
  await page.locator("#pw").fill(password);
  await page.locator("form").getByRole("button", { name: "Sign in" }).click();
};
const db = (page: Page): Promise<Record<string, any>> => page.evaluate(() => JSON.parse(localStorage.getItem("fake:db") ?? "{}"));
const mode = (page: Page, m: string) => page.evaluate((x) => localStorage.setItem("fake:mode", x), m);
const trainOnce = async (page: Page) => {
  await page.getByRole("link", { name: /Start workout/ }).click();
  await page.getByRole("button", { name: "Skip to workout" }).click();
  await page.getByRole("button", { name: /Done, next set|I already did it/ }).click();
  await page.getByRole("button", { name: "Finish early" }).click();
  await page.getByRole("link", { name: "Back to today" }).click();
};

test("sign up, set up, train, sign out and sign back in", async ({ page }) => {
  const clean = watch(page);
  await join(page);
  await expect(page).toHaveURL(/setup/);
  await expect(page.getByRole("heading", { name: "What is your goal?" })).toBeVisible();
  await answer(page);
  await trainOnce(page);
  const saved = await db(page);
  expect(saved["users/u1"]).toMatchObject({ displayName: "Asha", weight: 60, email: "asha@example.com" });
  expect(Object.keys(saved).filter((k) => k.startsWith("users/u1/completions/"))).toHaveLength(1);
  await page.goto("/profile");
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/$/);
  await signIn(page, "wrong-password");
  await expect(page.getByRole("alert")).toContainText("do not match");
  await signIn(page);
  await expect(page.getByText(/Finished today/)).toBeVisible();
  clean();
});

test("Google sign-in opens setup with the name filled in", async ({ page }) => {
  await page.goto("/auth");
  await page.getByRole("button", { name: "Continue with Google" }).click();
  await expect(page).toHaveURL(/setup/);
  await answer(page, "Gita");
  await expect(page.getByText(/Gita, it is/)).toBeVisible();
});

test("a guest's plan and history move into a new account", async ({ page }) => {
  await guest(page);
  await trainOnce(page);
  await join(page);
  await expect(page.getByText(/Finished today/)).toBeVisible();
  const saved = await db(page);
  expect(saved["users/u1"].plan).toBeTruthy();
  expect(Object.keys(saved)).toHaveLength(2);
  expect(await page.evaluate(() => localStorage.getItem("fitline:demo"))).toBeNull();
});

test("a guest signing in to an existing account does not replace its plan", async ({ page }) => {
  await join(page); await answer(page);
  const before = (await db(page))["users/u1"].plan;
  await page.goto("/profile"); await page.getByRole("button", { name: "Sign out" }).click(); await expect(page).toHaveURL(/\/$/);
  await page.goto("/auth"); await page.getByRole("button", { name: "Start without an account" }).click();
  await page.getByRole("button", { name: "Build a plan from scratch" }).click();
  await expect(page).toHaveURL(/week/);
  await signIn(page);
  await expect(page).toHaveURL(/dashboard/);
  await page.waitForTimeout(300);
  expect((await db(page))["users/u1"].plan).toEqual(before);
});

test("changes the server refuses are kept and sent later", async ({ page }) => {
  await join(page); await answer(page);
  await mode(page, "deny");
  await page.goto("/profile");
  await expect(page.getByText(/not to your online account yet/)).toBeVisible();
  await mode(page, "");
  await page.reload();
  await expect(page.getByLabel("Name")).toHaveValue("Asha");
  await mode(page, "deny");
  await page.getByLabel("Name").fill("Asha R");
  await page.getByRole("button", { name: "Save profile" }).click();
  await expect(page.getByText(/not to your online account yet/)).toBeVisible();
  expect((await db(page))["users/u1"].displayName).toBe("Asha");
  await mode(page, "");
  await page.reload();
  await expect.poll(async () => (await db(page))["users/u1"].displayName).toBe("Asha R");
  await expect(page.getByText(/not to your online account yet/)).toHaveCount(0);
});

test("an account that has not loaded is never mistaken for a new one", async ({ page }) => {
  await join(page); await answer(page);
  await mode(page, "offline");
  await page.goto("/dashboard");
  await expect(page.getByRole("heading", { name: "We cannot reach your account" })).toBeVisible({ timeout: 15_000 });
  await expect(page).not.toHaveURL(/setup/);
  await mode(page, "");
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByText(/Asha, it is/)).toBeVisible();
});

test("deleting an account erases everything, but only soon after signing in", async ({ page }) => {
  await join(page); await answer(page); await trainOnce(page);
  page.on("dialog", (d) => d.accept());
  await page.evaluate(() => { const a = JSON.parse(localStorage.getItem("fake:accounts")!); a[0].last = "Mon, 01 Jan 2024 00:00:00 GMT"; localStorage.setItem("fake:accounts", JSON.stringify(a)); });
  await page.goto("/profile");
  await page.getByRole("button", { name: "Delete my account" }).click();
  await expect(page.getByText(/sign out and sign in again/)).toBeVisible();
  expect(Object.keys(await db(page))).toHaveLength(2);
  await page.getByRole("button", { name: "Sign out" }).click(); await expect(page).toHaveURL(/\/$/);
  await signIn(page); await expect(page).toHaveURL(/dashboard/);
  await page.goto("/profile");
  await page.getByRole("button", { name: "Delete my account" }).click();
  await expect(page).toHaveURL(/\/$/);
  expect(await db(page)).toEqual({});
  await signIn(page);
  await expect(page.getByRole("alert")).toContainText("do not match");
});
