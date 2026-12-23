import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { demo, guest, watch } from "./helpers";

test("a visitor can look around the home page", async ({ page }) => {
  const clean = watch(page);
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("A trainer that watches your form");
  for (const id of ["form", "guide", "plan", "coach", "questions"]) await expect(page.locator(`#${id}`)).toHaveCount(1);
  await page.getByRole("button", { name: "Chest drops" }).click();
  await expect(page.getByText("Lift your chest", { exact: true })).toBeVisible();
  await page.getByText("Do I need equipment?").click();
  await expect(page.getByText(/every exercise uses only your body/)).toBeVisible();
  await page.getByRole("link", { name: "Privacy" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("What happens to your data");
  clean();
});

test("the week chosen on the home page carries into setup", async ({ page }) => {
  await page.goto("/");
  await page.locator("#plan").getByRole("radio", { name: "No equipment" }).check();
  await page.getByRole("button", { name: "Use this week" }).click();
  await page.getByRole("button", { name: "Start without an account" }).click();
  await expect(page.getByRole("heading", { name: "How active are you now?" })).toBeVisible();
  await page.getByRole("button", { name: /I'm new/ }).click();
  await expect(page.getByRole("button", { name: /No equipment/ })).toHaveAttribute("aria-pressed", "true");
});

test("wrong addresses and private pages lead somewhere useful", async ({ page }) => {
  await page.goto("/nothing-here");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("This page does not exist");
  await expect(page).toHaveTitle(/Page not found/);
  await page.getByRole("link", { name: "Go to the home page" }).click();
  await expect(page).toHaveURL(/\/$/);
  for (const p of ["/dashboard", "/week", "/progress", "/profile", "/coach", "/setup"]) { await page.goto(p); await expect(page).toHaveURL(/\/auth/); }
});

test("a guest trains, leaves, comes back and finishes", async ({ page }) => {
  const clean = watch(page);
  await guest(page);
  await page.getByRole("link", { name: /Start workout/ }).click();
  await page.getByRole("button", { name: "Start warm-up" }).click();
  await expect(page.getByRole("timer")).toBeVisible();
  await page.getByRole("button", { name: "Start workout" }).click();
  const reps = page.getByRole("spinbutton", { name: /How many did you do|^Seconds$/ });
  await reps.fill("");
  await expect(page.getByRole("button", { name: /Done, next set|I already did it/ })).toBeDisabled();
  await reps.fill("9");
  await page.getByRole("button", { name: /Done, next set|I already did it/ }).click();
  await expect(page.getByRole("heading", { name: "Rest" })).toBeVisible();
  await page.reload();
  await expect(page.getByText(/, 1 of \d+ sets/)).toBeVisible();
  await page.getByRole("button", { name: "Leave session" }).click();
  await page.getByRole("button", { name: "Leave, continue later today" }).click();
  await page.getByRole("link", { name: /Continue workout/ }).click();
  // Every remaining set, to the end.
  for (let i = 0; i < 80 && !(await page.getByRole("heading", { name: /, done$/ }).isVisible()); i++) {
    const skip = page.getByRole("button", { name: "Skip rest" }), did = page.getByRole("button", { name: /Done, next set|I already did it/ });
    await skip.or(did).or(page.getByRole("heading", { name: /, done$/ })).first().waitFor();
    // A rest can end by itself just before the click, so a missed click only means looking again.
    const next = (await skip.isVisible()) ? skip : did;
    await next.click({ timeout: 5000 }).catch(() => {});
  }
  await expect(page.getByRole("heading", { name: /, done$/ })).toBeVisible();
  await page.getByRole("link", { name: "See progress" }).click();
  await expect(page.locator("dl.stats").getByText("Workouts done").locator("..")).toContainText("1");
  await page.goto("/dashboard");
  await expect(page.getByText(/Finished today/)).toBeVisible();
  clean();
});

test("a plan can be changed in every way, and undone", async ({ page }) => {
  await guest(page);
  await page.goto("/week?day=mon");
  const day = page.locator("section[aria-labelledby=day]"), rows = day.locator("ul.rows > li");
  await expect(rows.first()).toBeVisible();
  const before = await rows.count(), first = await rows.first().locator("strong").textContent();
  await rows.first().getByRole("button", { name: /^Move .* down$/ }).click();
  await expect(rows.nth(1).locator("strong")).toHaveText(first!);
  await rows.first().getByRole("button", { name: /^Remove/ }).click();
  await expect(rows).toHaveCount(before - 1);
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(rows).toHaveCount(before);
  await rows.first().getByLabel("Sets").fill("99");
  await rows.first().getByLabel("Sets").blur();
  await expect(rows.first().getByLabel("Sets")).toHaveValue("12");
  await day.getByRole("button", { name: "Add exercises" }).click();
  const picker = page.getByRole("dialog");
  await picker.getByRole("searchbox").fill("zzzz");
  await expect(picker.getByText("Nothing matches")).toBeVisible();
  await picker.getByRole("searchbox").fill("lunge");
  await picker.getByRole("button", { name: "Add Reverse lunge" }).click();
  await picker.getByRole("button", { name: "Done" }).click();
  await expect(rows).toHaveCount(before + 1);
  await page.reload();
  await expect(rows).toHaveCount(before + 1);
  await page.getByRole("link", { name: "New plan" }).click();
  await page.getByLabel("Plan name").fill("Travel <b>week</b>");
  await page.getByRole("button", { name: "Start building" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Done" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Travel <b>week</b>");
  await page.getByLabel("Plan in use").selectOption({ index: 0 });
  await expect(rows.first()).toBeVisible();
});

test("details are saved, exported and erased", async ({ page }) => {
  await guest(page);
  await page.goto("/profile");
  await page.getByLabel("Age").fill("30");
  await page.getByLabel("Height, cm").fill("170");
  await page.getByRole("button", { name: "Save profile" }).click();
  await expect(page.getByText("Calories you use a day")).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("Age")).toHaveValue("30");
  const [file] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download my data" }).click()]);
  const data = JSON.parse(await readFile((await file.path())!, "utf8"));
  expect(data.profile).toMatchObject({ displayName: "Asha", age: 30, weight: 60 });
  page.on("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Delete my plan from this browser" }).click();
  await expect(page).toHaveURL(/\/$/);
  expect(await page.evaluate(() => localStorage.getItem("fitline:demo"))).toBeNull();
});

test("damaged or hostile saved data does not break the app", async ({ page }) => {
  const clean = watch(page);
  await page.goto("/");
  for (const bad of ["{", "null", "[]", "7", '{"sample":false}', JSON.stringify({ sample: false, profile: { displayName: "<img src=x onerror=window.hit=1>", plan: { mon: { items: [{ ex: "nope" }] }, tue: "x" }, plans: [{ id: "a", name: "<script>window.hit=1</script>", plan: null }], planId: "a" }, logs: [] })]) {
    await page.evaluate((b) => { localStorage.setItem("fitline:demo", b); localStorage.setItem("fitline:session:mon", b); }, bad);
    await page.goto("/week"); await page.waitForTimeout(400);
    await expect(page.getByRole("heading", { level: 1 })).not.toHaveText("This page broke");
    expect(await page.evaluate(() => (window as any).hit)).toBeUndefined();
  }
  clean();
});

test("the coach changes the plan only after approval, and its answers cannot run code", async ({ page }) => {
  const parts = [[{ functionCall: { name: "clear_plan_day", args: { day: "mon" } } }], [{ text: "Done. **Monday** is free. <img src=x onerror=window.hit=1>" }]];
  await page.route("**/api/coach", (r) => r.fulfill({ json: { content: { role: "model", parts: parts.shift() } } }));
  await guest(page);
  await page.goto("/coach");
  await page.getByLabel("Your question").fill("Clear Monday");
  await page.getByRole("button", { name: "Ask", exact: true }).click();
  await page.getByRole("button", { name: "Apply" }).click();
  await expect(page.getByText(/is free/)).toContainText("<img src=x");
  expect(await page.evaluate(() => (window as any).hit)).toBeUndefined();
  await page.goto("/week?day=mon");
  await expect(page.getByRole("heading", { name: "Monday: rest day" })).toBeVisible();
});

test("the coach still answers when the service is down", async ({ page }) => {
  await page.route("**/api/coach", (r) => r.fulfill({ status: 503, json: { error: "The AI service is not set up.", code: "no_key" } }));
  await demo(page);
  await page.goto("/coach");
  await page.getByRole("button", { name: /How many calories/ }).click();
  await expect(page.getByText(/kcal in training this week/)).toBeVisible();
});

test("opens without a connection after the first visit", async ({ page, context }) => {
  await guest(page);
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => 1));
  await page.reload(); await page.goto("/week"); await page.waitForLoadState("networkidle");
  await context.setOffline(true);
  await page.goto("/week");
  await expect(page.getByText("Choose a day, then change anything below.", { exact: false })).toBeVisible();
  await page.goto("/dashboard");
  await expect(page.getByText(/Asha, it is/)).toBeVisible();
});
