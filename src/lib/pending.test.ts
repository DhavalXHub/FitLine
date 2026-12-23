import { describe, expect, it } from "vitest";
import { isEmpty, noPending, settleProfile, withPending } from "./pending";
import type { Log } from "./progress";

const log = (id: string, title = "T"): Log => ({ id, dateKey: "2026-12-23", title, focus: "push", planDay: null, minutes: 30, calories: 200, sets: [] });

describe("changes the server has not accepted", () => {
  it("show on top of the server's data", () => {
    const r = withPending({ age: 20, height: 170 }, [log("a"), log("b", "old"), log("c")], { profile: { age: 21 }, logs: [log("b", "new")], removed: ["c"] });
    expect(r.profile).toEqual({ age: 21, height: 170 });
    expect(r.logs.map((l) => [l.id, l.title])).toEqual([["a", "T"], ["b", "new"]]);
  });
  it("are forgotten once accepted, but not if edited again", () => {
    const p = { ...noPending(), profile: { age: 22, height: 170 } };
    expect(settleProfile(p, { age: 21, height: 170 }).profile).toEqual({ age: 22 });
    expect(isEmpty(settleProfile(p, p.profile))).toBe(true);
  });
});
