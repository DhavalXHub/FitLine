import { describe, expect, it } from "vitest";
import { EXERCISES, getExercise } from "./exercises";
import { cleanDay, cleanPlan, DAYS, dateKey, dayOf, draftPlan, emptyPlan, estimateMinutes, planDays, spreadDays, startOfWeek, type PlanItem } from "./plan";
import { swapsFor } from "./moves";
import { activeMinutes, dailyNeeds, estimateCalories, formHistory, isDone, missedDays, normalizeLog, personalBests, suggestTarget, topFaults, weeklySeries, weekStreak, type Log } from "./progress";

const log = (day: string, sets: Log["sets"] = [], over: Partial<Log> = {}): Log =>
  ({ id: day, dateKey: day, title: "T", focus: "push", planDay: null, minutes: 30, calories: 200, sets, ...over });
const wed = new Date(2026, 11, 23, 23, 30); // Wednesday, late evening

describe("dates", () => {
  it("uses the local calendar day, even near midnight", () => {
    expect(dateKey(wed)).toBe("2026-12-23");
    expect(dayOf(wed)).toBe("wed");
    expect(dateKey(startOfWeek(new Date(2026, 11, 27)))).toBe("2026-12-21");
  });
});

describe("drafting a week", () => {
  it("fills exactly the chosen days for every combination", () => {
    for (const goal of ["lose-weight", "build-muscle", "stay-fit", "improve-endurance"] as const)
      for (const level of ["beginner", "intermediate", "advanced"] as const)
        for (const equipment of ["none", "dumbbell", "gym"] as const)
          for (let n = 1; n <= 7; n++) {
            const days = spreadDays(n);
            const plan = draftPlan({ days, goal, level, equipment, length: "classic" });
            expect(planDays(plan)).toEqual(DAYS.filter((d) => days.includes(d)));
            for (const d of days) {
              const ids = plan[d]!.items.map((i) => i.ex);
              expect(ids.length).toBeGreaterThanOrEqual(3);
              expect(new Set(ids).size).toBe(ids.length);
              if (equipment === "none") expect(ids.every((i) => getExercise(i)!.equipment === "none")).toBe(true);
            }
          }
  });
  it("drafts sessions close to the length asked for", () => {
    const off: string[] = [];
    for (const goal of ["lose-weight", "build-muscle", "stay-fit", "improve-endurance"] as const)
      for (const level of ["beginner", "intermediate", "advanced"] as const)
        for (const equipment of ["none", "dumbbell", "gym"] as const)
          for (const [length, want] of [["quickie", 15], ["classic", 30], ["power", 45], ["beast", 60]] as const)
            for (let n = 1; n <= 7; n++) {
              const plan = draftPlan({ days: spreadDays(n), goal, level, equipment, length });
              for (const d of planDays(plan)) {
                const m = estimateMinutes(plan[d]!);
                if (Math.abs(m - want) > Math.max(4, want * 0.2)) off.push(`${goal} ${level} ${equipment} ${want}: ${plan[d]!.focus} ${m}`);
              }
            }
    expect([...new Set(off)]).toEqual([]);
  });
  it("respects the goal", () => {
    const o = { days: spreadDays(3), level: "beginner", equipment: "none", length: "classic" } as const;
    expect(draftPlan({ ...o, goal: "lose-weight" })).not.toEqual(draftPlan({ ...o, goal: "build-muscle" }));
  });
  it("drops unknown exercises and clamps silly numbers", () => {
    const d = cleanDay({ focus: "nope", items: [{ ex: "ghost" }, { ex: "squat", sets: 999, reps: "x", kg: 50 }] })!;
    expect(d.items).toHaveLength(1);
    expect(d.items[0]).toMatchObject({ sets: 12, reps: 10, kg: 0 });
    expect(d.focus).toBe("full");
    expect(cleanPlan(undefined)).toEqual(emptyPlan());
  });
  it("has unique exercise ids", () => expect(new Set(EXERCISES.map((e) => e.id)).size).toBe(EXERCISES.length));
});

describe("targets", () => {
  const bench: PlanItem = { ex: "bench-press", sets: 2, reps: 10, kg: 20, rest: 90 };
  const s = (kg: number, ...reps: number[]) => reps.map((r) => ({ ex: "bench-press", kg, reps: r }));
  it("starts from the plan", () => expect(suggestTarget(bench, [])).toMatchObject({ kg: 20, reps: 10 }));
  it("adds weight after every rep is hit", () => expect(suggestTarget(bench, [log("2026-12-01", s(40, 10, 10))]).kg).toBe(42.5));
  it("holds after one miss or an unfinished session", () => {
    expect(suggestTarget(bench, [log("2026-12-01", s(40, 10, 8))]).kg).toBe(40);
    expect(suggestTarget(bench, [log("2026-12-01", s(40, 10))]).kg).toBe(40);
  });
  it("eases off after two misses", () =>
    expect(suggestTarget(bench, [log("2026-12-01", s(40, 8, 8)), log("2026-12-04", s(40, 9, 8))]).kg).toBe(35));
  it("adds a rep for bodyweight work", () =>
    expect(suggestTarget({ ex: "push-up", sets: 1, reps: 10, kg: 0, rest: 60 }, [log("2026-12-01", [{ ex: "push-up", reps: 12, kg: 0 }])]).reps).toBe(13));
});

describe("tracking", () => {
  it("reads sessions saved by the old app", () => {
    expect(normalizeLog("2026-04-16", { duration: "5-10 min", calories: "50-80 calories", workoutType: "quickie" }))
      .toMatchObject({ dateKey: "2026-04-16", minutes: 8, calories: 65, title: "quickie" });
  });
  it("estimates calories from body weight and time", () => {
    expect(estimateCalories(30, 80, [], "push")).toBe(210);
    expect(estimateCalories(30, 160, [], "push")).toBe(420);
  });
  it("ignores long breaks", () => {
    const m = 60_000;
    expect(activeMinutes(0, [5 * m, 10 * m])).toBe(10);
    expect(activeMinutes(0, [5 * m, 300 * m])).toBe(15);
  });
  it("credits a missed day when it is made up later", () => {
    const plan = draftPlan({ days: ["mon", "wed", "fri"], goal: "stay-fit", level: "beginner", equipment: "none", length: "quickie" });
    expect(missedDays(plan, [], wed)).toEqual(["mon"]);
    expect(missedDays(plan, [], wed, "2026-12-22")).toEqual([]);
    expect(missedDays(plan, [], wed, "2026-12-21")).toEqual(["mon"]);
    const made = [log("2026-12-23", [], { planDay: "mon" })];
    expect(missedDays(plan, made, wed)).toEqual([]);
    expect(isDone(plan, made, "wed", wed)).toBe(false);
    expect(isDone(plan, [log("2026-12-16", [], { planDay: "mon" })], "mon", wed)).toBe(false);
  });
  it("keeps a streak alive during the current week", () => {
    const logs = ["2026-12-14", "2026-12-16", "2026-12-07", "2026-12-09"].map((d) => log(d));
    expect(weekStreak(logs, 2, wed)).toBe(2);
    expect(weekStreak([...logs, log("2026-12-21"), log("2026-12-22")], 2, wed)).toBe(3);
    expect(weekStreak([], 2, wed)).toBe(0);
  });
  it("groups weeks", () => expect(weeklySeries([log("2026-12-21"), log("2026-12-20")], 2, wed).map((w) => w.workouts)).toEqual([1, 1]));
  it("finds bests by estimated strength, not just weight", () => {
    const b = personalBests([log("2026-12-01", [{ ex: "deadlift", kg: 100, reps: 1 }, { ex: "deadlift", kg: 95, reps: 8 }])]);
    expect(b[0]).toMatchObject({ kg: 95, reps: 8 });
  });
  it("needs full details for daily energy", () => {
    expect(dailyNeeds({ weight: 80, height: 180, age: 30, gender: "male" }, 3)).toBe(2759);
    expect(dailyNeeds({ weight: 80 }, 3)).toBeNull();
  });
});

describe("form history", () => {
  const set = (good: number, total: number, faults = {}) => ({ ex: "squat", reps: good, kg: 0, form: { good, total, faults } });
  it("scores each session and keeps the mistakes", () => {
    const h = formHistory([log("2026-12-20", [set(9, 10, { "Go deeper": 1 }), set(9, 10)]), log("2026-12-10", [set(5, 10, { "Go deeper": 5 })]), log("2026-12-11", [{ ex: "squat", reps: 10, kg: 0 }])]);
    expect(h).toHaveLength(1);
    expect(h[0].points.map((p) => p.score)).toEqual([50, 90]);
    expect(topFaults(h[0].points[1].form)).toEqual([["Go deeper", 1]]);
  });
  it("survives being stored and read back", () => {
    const s = set(3, 4, { "Go deeper": 1 });
    expect(normalizeLog("x", { sets: [s] }).sets[0]).toEqual(s);
    expect(normalizeLog("x", { sets: [{ ex: "squat", reps: 5, kg: 0 }] }).sets[0]).not.toHaveProperty("form");
  });
});

describe("swapping an exercise", () => {
  it("offers moves for the same muscles that the person can do", () => {
    for (const e of EXERCISES) for (const kit of ["none", "gym"] as const) {
      const ids = swapsFor(e.id, kit, ["squat"]).map((x) => x.id);
      expect(ids).not.toContain(e.id); expect(ids).not.toContain("squat");
      if (kit === "none") expect(ids.every((i) => getExercise(i)!.equipment === "none")).toBe(true);
      else expect(ids.length, e.id).toBeGreaterThan(0);
    }
    expect(swapsFor("bench-press", "none", []).map((x) => x.id)).toContain("push-up");
  });
});
