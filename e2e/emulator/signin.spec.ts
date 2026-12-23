import { expect, test, type Page } from "@playwright/test";
import { answer, guest } from "../helpers";

const AUTH = "http://127.0.0.1:9099", DOCS = "http://127.0.0.1:8080/v1/projects/demo-fitline/databases/(default)/documents";
const OWNER = { headers: { Authorization: "Bearer owner" } }, PASS = "correct-horse-1";
/** Reads the emulator's database directly, past the app and the rules. */
const users = async (): Promise<any[]> => (await (await fetch(`${DOCS}/users?pageSize=300`, OWNER)).json()).documents ?? [];
const find = async (email: string) => (await users()).find((d) => d.fields.email?.stringValue === email);
const workouts = async (path: string): Promise<any[]> => (await (await fetch(`http://127.0.0.1:8080/v1/${path}/completions`, OWNER)).json()).documents ?? [];

const enter = async (page: Page, mode: "signup" | "signin", email: string, password = PASS) => {
  await page.goto(`/auth?mode=${mode}`);
  if (mode === "signup") await page.getByLabel("Your name").fill("Asha");
  await page.getByLabel("Email").fill(email);
  await page.locator("#pw").fill(password);
  await page.locator("form").getByRole("button", { name: mode === "signup" ? "Create account" : "Sign in" }).click();
};
const leave = async (page: Page) => { await page.goto("/profile"); await page.getByRole("button", { name: "Sign out" }).click(); await expect(page).toHaveURL(/\/$/); };
const trainOnce = async (page: Page) => {
  await page.getByRole("link", { name: /Start workout/ }).click();
  await page.getByRole("button", { name: "Skip to workout" }).click();
  await page.getByRole("button", { name: /Done, next set|I already did it/ }).click();
  await page.getByRole("button", { name: "Finish early" }).click();
  await page.getByRole("link", { name: "Back to today" }).click();
};

test("email: sign up, train, sign in on a second device, delete the account", async ({ page, browser }) => {
  const email = "email@example.com";
  await enter(page, "signup", email);
  await expect(page).toHaveURL(/setup/);
  await answer(page); await trainOnce(page);
  await expect.poll(async () => (await find(email))?.fields.weight).toBeTruthy();
  const me = await find(email);
  await expect.poll(async () => (await workouts(me.name)).length).toBe(1);
  await expect(page.getByText(/not to your online account yet/)).toHaveCount(0);

  const other = await (await browser.newContext({ baseURL: "http://localhost:4176" })).newPage();
  await enter(other, "signin", email, "wrong-password");
  await expect(other.getByRole("alert")).toContainText("do not match");
  await enter(other, "signin", email);
  await expect(other.getByText(/Finished today/)).toBeVisible();

  other.on("dialog", (d) => d.accept());
  await other.goto("/profile");
  await other.getByRole("button", { name: "Delete my account" }).click();
  await expect(other).toHaveURL(/\/$/);
  expect(await find(email)).toBeUndefined();
  expect(await workouts(me.name)).toEqual([]);
  await enter(other, "signin", email);
  await expect(other.getByRole("alert")).toContainText("do not match");
});

test("Google: the sign-in window opens, and the plan is there next time", async ({ page }) => {
  const google = async (pick: (w: Page) => Promise<void>) => {
    await page.goto("/auth");
    const [w] = await Promise.all([page.waitForEvent("popup"), page.getByRole("button", { name: "Continue with Google" }).click()]);
    // The last click closes the window, so wait for that instead of for the click.
    const closed = w.waitForEvent("close", { timeout: 40_000 });
    pick(w).catch((e) => { if (!w.isClosed()) console.log("Google window:", e.message); });
    await closed;
  };
  await google(async (w) => {
    // The window ignores clicks until its script has loaded.
    await expect(async () => {
      await w.getByText("Add new account").click({ timeout: 1000 });
      await expect(w.locator("#email-input")).toBeVisible({ timeout: 1000 });
    }).toPass();
    await w.locator("#email-input").fill("google@example.com");
    await w.locator("#display-name-input").fill("Gita Rao");
    await w.getByRole("button", { name: /Sign in with/ }).click();
  });
  await expect(page).toHaveURL(/setup/);
  await answer(page, "Gita");
  await expect.poll(async () => (await find("google@example.com"))?.fields.displayName?.stringValue).toBe("Gita");
  await leave(page);
  await google((w) => w.getByText("Gita Rao").first().click());
  await expect(page.getByText(/Gita, it is/)).toBeVisible();
});

test("a forgotten password can be replaced", async ({ page }) => {
  const email = "reset@example.com";
  await enter(page, "signup", email); await answer(page); await leave(page);
  await page.goto("/auth?mode=signin");
  await page.getByLabel("Email").fill(email);
  await page.getByRole("button", { name: "I forgot my password" }).click();
  await expect(page.getByRole("status").filter({ hasText: "reset link" })).toBeVisible();
  const { oobCodes } = await (await fetch(`${AUTH}/emulator/v1/projects/demo-fitline/oobCodes`)).json();
  await fetch(`${oobCodes.find((c: any) => c.email === email).oobLink}&newPassword=new-horse-22`);
  await enter(page, "signin", email, "new-horse-22");
  await expect(page.getByText(/Asha, it is/)).toBeVisible();
});

test("a guest's plan and history move into a real account", async ({ page }) => {
  await guest(page); await trainOnce(page);
  await enter(page, "signup", "guest@example.com");
  await expect(page.getByText(/Finished today/)).toBeVisible();
  await expect.poll(async () => { const d = await find("guest@example.com"); return !!d?.fields.plan && (await workouts(d.name)).length; }).toBe(1);
});

test("a change made without a connection is sent when it returns", async ({ page, context }) => {
  const email = "offline@example.com";
  await enter(page, "signup", email); await answer(page);
  await expect.poll(async () => (await find(email))?.fields.displayName?.stringValue).toBe("Asha");
  await page.goto("/profile"); await expect(page.getByLabel("Name")).toHaveValue("Asha");
  await context.setOffline(true);
  await page.getByLabel("Name").fill("Asha R");
  await page.getByRole("button", { name: "Save profile" }).click();
  await page.waitForTimeout(1500);
  expect((await find(email)).fields.displayName.stringValue).toBe("Asha");
  await context.setOffline(false);
  await expect.poll(async () => (await find(email)).fields.displayName.stringValue, { timeout: 40_000 }).toBe("Asha R");
});
