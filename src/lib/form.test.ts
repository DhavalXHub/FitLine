import { describe, expect, it } from "vitest";
import { EXERCISES } from "./exercises";
import { CHECKS, checkSetup, FormChecker, MARK, score, type Point } from "./form";
import { MOVES, SQUATS } from "./moves";
import { build, len, poseAt, sub, SIZE, type Move, type Pose, type V3 } from "./rig";
import { VIDEO } from "./videos";

/** Films the guide's own figure, as a camera to its right or in front of it would see it. */
const film = (q: Pose, view: "side" | "front"): Point[] => {
  const b = build(q), p: Point[] = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, visibility: 1 }));
  const flat = (v: V3): Point => ({ x: 0.5 + (view === "side" ? v[0] : -v[2]) / 2.8, y: 0.88 - v[1] / 2.8, visibility: 1 });
  const put = (m: keyof typeof MARK, l: V3, r: V3) => { p[MARK[m][0]] = flat(l); p[MARK[m][1]] = flat(r); };
  put("ear", b.head, b.head);
  for (const m of ["shoulder", "elbow", "wrist", "hip", "knee", "ankle", "heel", "toe"] as const) put(m, b.L[m], b.R[m]);
  return p;
};
const run = (id: string, m: Move, rounds = 4) => {
  const c = new FormChecker(CHECKS[id]);
  for (let t = 0; t < m.time * rounds + 0.2; t += 1 / 24) c.push(film(poseAt(m, t), CHECKS[id].view), 1, 1000 + t * 1000);
  return c.form;
};

describe("the guide figure", () => {
  it("has a movement and a video for every exercise", () => {
    for (const e of EXERCISES) { expect(MOVES[e.id], e.id).toBeTruthy(); expect(VIDEO[e.id], e.id).toMatch(/^[\w-]{11}$/); }
  });
  it("never stretches a bone, breaks, or sinks through the floor", () => {
    for (const [id, m] of Object.entries(MOVES))
      for (let i = 0; i < 40; i++) {
        const b = build(poseAt(m, (i / 40) * m.time));
        for (const s of [b.R, b.L]) {
          expect(len(sub(s.elbow, s.shoulder)), id).toBeCloseTo(SIZE.upper, 3);
          expect(len(sub(s.ankle, s.knee)), id).toBeCloseTo(SIZE.shin, 3);
          for (const p of Object.values(s)) expect(p[1], `${id} at ${i}`).toBeGreaterThan(-0.07);
        }
      }
  });
});

describe("form checking", () => {
  for (const id of Object.keys(CHECKS).filter((x) => CHECKS[x].rep))
    it(`counts the guide's own ${id} as correct`, () => { const f = run(id, MOVES[id]); expect(f).toMatchObject({ total: f.good, faults: {} }); expect(f.good).toBeGreaterThanOrEqual(3); });
  it("times a good plank", () => { const f = run("plank", MOVES.plank, 2); expect(f.good).toBeGreaterThanOrEqual(7); expect(f.faults).toEqual({}); });
  it("does not count a shallow squat, and says why", () => expect(run("squat", SQUATS.shallow)).toMatchObject({ good: 0, faults: { "Go deeper": 4 } }));
  it("notices a dropped chest", () => { const f = run("squat", SQUATS.chest); expect(f.good).toBe(0); expect(f.faults["Lift your chest"]).toBeGreaterThanOrEqual(3); });
  it("notices sagging hips in a plank", () => {
    const [a] = MOVES.plank.keys, f = run("plank", { time: 4, keys: [{ ...a, p: [a.p[0], a.p[1] - 0.13, 0], t: a.t - 14 }] }, 1);
    expect(f.faults).toHaveProperty("Lift your hips"); expect(f.good).toBeLessThanOrEqual(1);
  });
  it("notices swinging elbows in a curl", () => {
    const [a, b] = MOVES["db-curl"].keys, f = run("db-curl", { time: 2.8, keys: [a, { ...b, arm: { a: [1, -0.7, 0], b: [-0.3, 1, 0] } }] });
    expect(f.good).toBe(0); expect(f.faults).toHaveProperty("Keep your elbow by your side");
  });
  it("counts nothing when the body is out of view or still", () => {
    const c = new FormChecker(CHECKS.squat);
    for (let i = 0; i < 60; i++) c.push(undefined, 1, i * 40);
    expect(c.form.total).toBe(0);
    expect(run("squat", { time: 1, keys: [MOVES.squat.keys[0]] }).total).toBe(0);
  });
  it("ignores a hidden far side that is guessed wrongly", () => {
    const c = new FormChecker(CHECKS.squat), stand = film(poseAt(MOVES.squat, 0), "side"), deep = film(poseAt(MOVES.squat, MOVES.squat.time / 2), "side");
    // The near side stands still while the far side jumps about.
    for (let i = 0; i < 200; i++) c.push(stand.map((p, k) => (k % 2 ? { ...p, z: -0.3 } : { ...deep[k], z: 0.3 - (i % 2) * 0.2 })), 1, 1000 + i * 40);
    expect(c.form.total).toBe(0);
  });
  it("ignores a rep that is too fast to be real", () => {
    const c = new FormChecker(CHECKS.squat), m = MOVES.squat;
    [0, 0.5, 0].forEach((u, i) => { for (let k = 0; k < 8; k++) c.push(film(poseAt(m, u * m.time), "side"), 1, 1000 + (i * 8 + k) * 33); });
    expect(c.form.total).toBe(0);
  });
  it("is not fooled by wobbling at the bottom", () => {
    const c = new FormChecker(CHECKS.squat), m = MOVES.squat;
    // Halfway through the round is the bottom of the squat.
    [0, 0.5, 0.4, 0.5, 0.4, 0].forEach((u, i) => { for (let k = 0; k < 8; k++) c.push(film(poseAt(m, u * m.time), "side"), 1, 1000 + (i * 8 + k) * 40); });
    expect(c.form).toMatchObject({ good: 1, total: 1 });
  });
  it("does not take a misread, folded-up leg for a deep squat", () => {
    const c = new FormChecker(CHECKS.squat), m = SQUATS.shallow, fps = 24;
    for (let i = 0; i < m.time * 4 * fps + 4; i++) {
      const p = film(poseAt(m, i / fps), "side"), phase = (i / fps) % m.time;
      // For a third of a second in each rep the knee jumps up next to the hip.
      if (phase > 0.3 && phase < 0.65) for (const s of [0, 1]) { const hip = p[MARK.hip[s]]; p[MARK.knee[s]] = { ...hip, x: hip.x + 0.02 }; p[MARK.ankle[s]] = { ...hip, y: hip.y + 0.04 }; }
      c.push(p, 1, 1000 + (i * 1000) / fps);
    }
    expect(c.form.good).toBe(0); expect(c.form.total).toBeGreaterThanOrEqual(3);
  });
  it("scores a set", () => { expect(score({ good: 9, total: 12 })).toBe(75); expect(score({ good: 0, total: 0 })).toBe(0); });
});

describe("camera setup", () => {
  const stand = MOVES.squat.keys[0], bad = (pts: Point[] | undefined, light = 120) => checkSetup(pts, light, 1, CHECKS.squat).filter((x) => !x.ok).map((x) => x.id);
  it("passes a clear side view", () => expect(bad(film(stand, "side"))).toEqual([]));
  it("asks someone facing the camera to turn", () => expect(bad(film(stand, "front"))).toEqual(["angle"]));
  it("notices the dark and an empty room", () => { expect(bad(film(stand, "side"), 20)).toEqual(["light"]); expect(bad(undefined)).toEqual(["body", "distance", "angle"]); });
  it("wants people facing it for a shoulder press", () => { const c = CHECKS["overhead-press"]; expect(checkSetup(film(MOVES["overhead-press"].keys[0], "front"), 120, 1, c).every((x) => x.ok)).toBe(true); });
});
