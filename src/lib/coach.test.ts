import { expect, it, vi } from "vitest";
vi.mock("./firebase", () => ({ auth: { currentUser: null } }));
import { askCoach, buildContext, localAnswer, parseChange } from "./coach";
import { demoState } from "./demo";
import { missedDays } from "./progress";

const now = new Date(2026, 11, 23, 12);
const s = demoState(now);
const data = { profile: s.profile, plan: s.profile.plan, logs: [...s.logs].reverse() };

it("gives the model the user's real numbers", () => {
  const c = buildContext(data, now);
  expect(c).toContain("Wednesday 2026-12-23");
  expect(c).toContain("Planned for today: rest day");
  expect(c).toMatch(/Planned for tomorrow, Thursday: .+, a training day/);
  expect(c).toContain(`${data.logs.length} workouts`);
  expect(c.length).toBeLessThan(20_000);
  expect(missedDays(data.plan, data.logs, now)).toEqual(["mon"]);
});
it("rejects unsafe or invented changes", () => {
  expect(parseChange("set_plan_day", { day: "mon", items: [{ ex: "made-up" }] }, data)).toHaveProperty("error");
  expect(parseChange("set_plan_day", { day: "someday", items: [{ ex: "squat" }] }, data)).toHaveProperty("error");
  expect(parseChange("log_workout", { minutes: 30, date: "2999-01-01" }, data)).toHaveProperty("error");
  expect(parseChange("log_workout", { minutes: -5 }, data)).toHaveProperty("error");
});
it("changes the plan only after approval, and tells the model the outcome", async () => {
  const answers = [
    { parts: [{ functionCall: { name: "clear_plan_day", args: { day: "fri" } } }] },
    { parts: [{ text: "Okay, Friday stays." }] },
  ];
  const sent: any[] = [];
  vi.stubGlobal("fetch", async (_: string, i: RequestInit) => { sent.push(JSON.parse(i.body as string)); return Response.json({ content: { role: "model", ...answers.shift() } }); });
  const approve = vi.fn(async () => false);
  const r = await askCoach([], "clear friday", () => data, approve);
  expect(approve).toHaveBeenCalledWith({ kind: "plan", day: "fri", to: null });
  expect(JSON.stringify(sent[1].contents)).toContain("the user declined");
  expect(r.text).toBe("Okay, Friday stays.");
  vi.unstubAllGlobals();
});
it("still answers without the AI", () => {
  expect(localAnswer("how many calories this week?", data, now)).toMatch(/kcal/);
  expect(localAnswer("what is today?", data, now)).toBe("Wednesday is a rest day.");
});
