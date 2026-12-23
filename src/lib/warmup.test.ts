import { beforeEach, describe, expect, it, vi } from "vitest";
import { FOCUS_LABEL, type Focus } from "./exercises";
import { build, len, poseAt, SIZE, sub } from "./rig";
import { clearSaved, openSessions, readSaved, writeSaved, type Saved } from "./saved";
import { DRILLS, otherSide, routine, routineMinutes } from "./warmup";

describe("warm-up and cool-down", () => {
  it("has a short routine for every kind of workout", () => {
    for (const f of Object.keys(FOCUS_LABEL) as Focus[]) for (const kind of ["warm", "cool"] as const) {
      const ids = routine(kind, f);
      for (const id of ids) expect(DRILLS[id], id).toBeTruthy();
      expect(new Set(ids).size).toBe(ids.length);
      expect(routineMinutes(ids)).toBeGreaterThanOrEqual(1);
      expect(routineMinutes(ids)).toBeLessThanOrEqual(3);
    }
  });
  it("shows possible bodies on both sides", () => {
    for (const [id, d] of Object.entries(DRILLS)) for (const m of [d, otherSide(d)])
      for (let i = 0; i < 40; i++) {
        const b = build(poseAt(m, (i / 40) * m.time));
        for (const s of [b.R, b.L]) {
          expect(len(sub(s.elbow, s.shoulder)), id).toBeCloseTo(SIZE.upper, 3);
          expect(len(sub(s.ankle, s.knee)), id).toBeCloseTo(SIZE.shin, 3);
          for (const p of Object.values(s)) expect(p[1], `${id} at ${i}`).toBeGreaterThan(-0.07);
        }
      }
  });
  it("mirrors a one-sided stretch", () => {
    const a = build(poseAt(DRILLS["quad-stretch"], 0)), b = build(poseAt(otherSide(DRILLS["quad-stretch"]), 0));
    expect(b.L.ankle[0]).toBeCloseTo(a.R.ankle[0]); expect(b.L.ankle[1]).toBeCloseTo(a.R.ankle[1]); expect(b.L.ankle[2]).toBeCloseTo(-a.R.ankle[2]);
  });
});

describe("a workout left halfway", () => {
  const at = Date.now(), item = { ex: "squat", sets: 3, reps: 10, kg: 0, rest: 60 };
  const saved = (day: Saved["day"], when: number): Saved => ({ day, date: "2026-12-23", plan: { title: "Legs", focus: "legs", items: [item] }, targets: [{ kg: 0, reps: 10, note: null }], start: when - 1000, at: 0, sets: [{ ex: "squat", reps: 10, kg: 0, at: when }], restUntil: 0 });
  beforeEach(() => {
    const m = new Map<string, string>();
    vi.stubGlobal("localStorage", { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => m.set(k, v), removeItem: (k: string) => m.delete(k) });
  });
  it("is kept for each day, newest first", () => {
    writeSaved(saved("mon", at - 60_000)); writeSaved(saved("tue", at));
    expect(openSessions().map((s) => s.day)).toEqual(["tue", "mon"]);
    clearSaved("tue");
    expect(openSessions().map((s) => s.day)).toEqual(["mon"]);
  });
  it("is dropped the next day, or when it is damaged", () => {
    writeSaved(saved("mon", at - 20 * 3600_000));
    expect(readSaved("mon")).toBeNull();
    writeSaved({ ...saved("mon", at), at: 5 });
    expect(readSaved("mon")).toBeNull();
    localStorage.setItem("fitline:session:mon", "{");
    expect(readSaved("mon")).toBeNull();
  });
});
