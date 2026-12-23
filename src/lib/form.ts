/** Checks exercise form from body landmarks. Pure, so it can be tested without a camera. */
export interface Point { x: number; y: number; /** Smaller is nearer the camera. */ z?: number; visibility?: number }
export type JointName = "shoulder" | "elbow" | "wrist" | "hip" | "knee" | "ankle";
export type View = "side" | "front";

export const angle = (a: Point, b: Point, c: Point) => {
  const d = Math.abs(((Math.atan2(c.y - b.y, c.x - b.x) - Math.atan2(a.y - b.y, a.x - b.x)) * 180) / Math.PI);
  return d > 180 ? 360 - d : d;
};
const avg = (a: number, b: number) => (a + b) / 2;
/** MediaPipe landmark numbers, left then right. */
export const MARK = { ear: [7, 8], shoulder: [11, 12], elbow: [13, 14], wrist: [15, 16], hip: [23, 24], knee: [25, 26], ankle: [27, 28], heel: [29, 30], toe: [31, 32] } as const;
type Mark = keyof typeof MARK;
const seen = (p?: Point) => !!p && (p.visibility ?? 1) > 0.5;

/** The numbers the rules use, from one picture. Lengths are divided by the torso, so distance from the camera does not matter. */
export interface Frame {
  knee: number; kneeMin: number; hip: number; elbow: number; elbowPair: number; raise: number;
  /** Degrees the back leans from upright, positive towards the way the person faces. */
  lean: number;
  /** Upper arm against the torso, positive in front. */
  armSwing: number;
  /** How far the hips are above (+) or below (-) a line from shoulders to ankles. */
  hipLine: number;
  neck: number; wristGap: number; shoulderTilt: number;
}

export const measure = (raw: Point[], aspect: number, side: 0 | 1): Frame => {
  // Landmarks are 0 to 1 on both axes, so x is scaled back to the picture's real shape first.
  const at = (m: Mark, s: 0 | 1): Point => { const p = raw[MARK[m][s]]; return { x: p.x * aspect, y: p.y }; };
  const o = (1 - side) as 0 | 1;
  const [ear, sh, el, wr, hip, kn, an, heel, toe] = (["ear", "shoulder", "elbow", "wrist", "hip", "knee", "ankle", "heel", "toe"] as const).map((m) => at(m, side));
  const torso = Math.hypot(sh.x - hip.x, sh.y - hip.y) || 1e-3;
  const face = Math.sign(toe.x - heel.x) || 1;
  const armAngle = (s: 0 | 1) => angle(at("hip", s), at("shoulder", s), at("elbow", s));
  const other = [at("hip", o), at("knee", o), at("ankle", o)] as const;
  const knee = angle(hip, kn, an), long = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
  // The far leg is often hidden and guessed. A leg much shorter than the near one is a wrong guess.
  const real = long(other[0], other[1]) > 0.6 * long(hip, kn) && long(other[1], other[2]) > 0.6 * long(kn, an);
  const far = real && (["hip", "knee", "ankle"] as const).every((m) => seen(raw[MARK[m][o]])) ? angle(...other) : knee;
  const lx = an.x - sh.x, ly = an.y - sh.y, line = Math.abs(lx) > 1e-3 ? sh.y + (ly * (hip.x - sh.x)) / lx : hip.y;
  const swing = angle(el, sh, hip) * Math.sign((el.x - sh.x) * (hip.y - sh.y) - (el.y - sh.y) * (hip.x - sh.x)) * face;
  const L = at("wrist", 0), R = at("wrist", 1), SL = at("shoulder", 0), SR = at("shoulder", 1), wide = Math.hypot(SL.x - SR.x, SL.y - SR.y) || 1e-3;
  return {
    knee, kneeMin: Math.min(knee, far), hip: angle(sh, hip, kn), elbow: angle(sh, el, wr),
    elbowPair: avg(angle(at("shoulder", 0), at("elbow", 0), L), angle(at("shoulder", 1), at("elbow", 1), R)),
    raise: avg(armAngle(0), armAngle(1)),
    lean: (Math.atan2((sh.x - hip.x) * face, hip.y - sh.y) * 180) / Math.PI,
    armSwing: swing, hipLine: (line - hip.y) / torso, neck: angle(ear, sh, hip),
    wristGap: Math.abs(L.y - R.y) / wide, shoulderTilt: (Math.atan2(Math.abs(SL.y - SR.y), Math.abs(SL.x - SR.x)) * 180) / Math.PI,
  };
};

export interface Rule { id: string; say: string; joints: JointName[]; test: (f: Frame, depth: number, start: Frame) => boolean }
export interface Check {
  view: View; needs: Mark[]; both?: boolean;
  /** What the camera looks at, in words. */
  looks: string[];
  setup: string;
  rules: Rule[];
  /** The number that rises and falls with each rep. Missing for holds. */
  rep?: { of: keyof Frame; from: number; to: number; short: string; joints: JointName[] };
}
const rule = (id: string, say: string, joints: JointName[], test: Rule["test"]): Rule => ({ id, say, joints, test });
const BODY: Mark[] = ["shoulder", "hip", "knee", "ankle"], ARM: Mark[] = ["shoulder", "elbow", "wrist", "hip"];
const SIDE_STAND = "Stand side-on, 2 to 3 metres away, with your whole body in the picture.", SIDE_FLOOR = "Put the camera low, to your side, with your whole body in the picture.", SIDE_BAR = "Stand side-on, then turn a little towards the camera so the plates do not hide you. Stay 3 metres away.", FRONT = "Face the camera, 2 metres away, with room for your arms.";

const squat: Check = {
  view: "side", needs: BODY, looks: ["Depth", "Chest up"], setup: SIDE_STAND,
  rep: { of: "knee", from: 158, to: 100, short: "Go deeper", joints: ["hip", "knee"] },
  // Heels are not judged: from the side, flat feet are often read as lifted.
  rules: [rule("chest", "Lift your chest", ["shoulder", "hip"], (f) => f.lean > 56)],
};
const straightBody = [
  rule("sag", "Lift your hips", ["hip"], (f) => f.hipLine < -0.14),
  rule("pike", "Lower your hips", ["hip"], (f) => f.hipLine > 0.38),
];
const pushUp: Check = {
  view: "side", needs: [...BODY, "elbow", "wrist"], looks: ["Depth", "Straight body"], setup: SIDE_FLOOR, rules: straightBody,
  rep: { of: "elbow", from: 150, to: 112, short: "Lower your chest further", joints: ["elbow", "shoulder"] },
};
const press: Check = {
  view: "front", needs: ARM, both: true, looks: ["Full reach", "Even arms", "Level shoulders"], setup: FRONT,
  rep: { of: "elbowPair", from: 100, to: 140, short: "Press all the way up", joints: ["elbow", "wrist"] },
  rules: [rule("even", "Press both arms evenly", ["wrist"], (f) => f.wristGap > 0.4), rule("level", "Keep your shoulders level", ["shoulder"], (f) => f.shoulderTilt > 13)],
};
const hinge = (soft: boolean): Check => ({
  view: "side", needs: BODY, looks: ["Hip hinge", "Neck in line", ...(soft ? ["Soft knees"] : [])], setup: SIDE_STAND,
  rep: { of: "hip", from: 160, to: soft ? 112 : 118, short: "Push your hips further back", joints: ["hip"] },
  rules: [rule("neck", "Keep your neck in line", ["shoulder"], (f) => f.neck < 118), ...(soft ? [rule("knees", "Bend your knees less, push your hips back", ["knee"], (f) => f.knee < 112)] : [])],
});
const row: Check = {
  view: "side", needs: ARM, looks: ["Full pull", "Back angle", "No swinging"], setup: SIDE_STAND,
  rep: { of: "elbow", from: 146, to: 118, short: "Pull higher", joints: ["elbow"] },
  rules: [rule("upright", "Lean forward more", ["shoulder", "hip"], (f) => f.lean < 26), rule("swing", "Do not swing your back", ["hip"], (f, _, s) => f.lean < s.lean - 20)],
};

/** Exercises a single camera can judge well. */
export const CHECKS: Record<string, Check> = {
  squat, "goblet-squat": squat, "back-squat": { ...squat, setup: SIDE_BAR }, "push-up": pushUp, "incline-push-up": pushUp,
  lunge: {
    view: "side", needs: BODY, looks: ["Depth", "Upright chest"], setup: SIDE_STAND,
    rep: { of: "kneeMin", from: 150, to: 112, short: "Go lower", joints: ["knee"] }, rules: [rule("chest", "Keep your chest up", ["shoulder", "hip"], (f) => f.lean > 32)],
  },
  "db-curl": {
    view: "side", needs: ARM, looks: ["Full curl", "Still elbows", "No leaning back"], setup: "Stand side-on, with your working arm nearest the camera.",
    rep: { of: "elbow", from: 145, to: 82, short: "Bring the weight all the way up", joints: ["elbow", "wrist"] },
    rules: [rule("elbow", "Keep your elbow by your side", ["elbow"], (f) => Math.abs(f.armSwing) > 38), rule("lean", "Do not lean back", ["shoulder", "hip"], (f) => f.lean < -14)],
  },
  "db-shoulder-press": press, "overhead-press": press,
  "lateral-raise": {
    view: "front", needs: ARM, both: true, looks: ["Shoulder height", "Even arms", "Long arms"], setup: FRONT,
    rep: { of: "raise", from: 32, to: 74, short: "Lift to shoulder height", joints: ["elbow", "wrist"] },
    rules: [rule("high", "Stop at shoulder height", ["elbow", "wrist"], (f) => f.raise > 112), rule("even", "Lift both arms evenly", ["wrist"], (f) => f.wristGap > 0.5), rule("bent", "Straighten your arms a little", ["elbow"], (f, d) => d > 0.5 && f.elbowPair < 125)],
  },
  plank: { view: "side", needs: BODY, looks: ["Straight body", "Hips level"], setup: SIDE_FLOOR, rules: straightBody },
  "glute-bridge": {
    view: "side", needs: BODY, looks: ["Hip height", "Foot position"], setup: SIDE_FLOOR,
    rep: { of: "hip", from: 142, to: 162, short: "Lift your hips higher", joints: ["hip"] },
    rules: [rule("far", "Bring your feet closer", ["ankle"], (f, d) => d > 0.8 && f.knee > 122), rule("near", "Move your feet away a little", ["ankle"], (f, d) => d > 0.8 && f.knee < 55)],
  },
  "db-rdl": hinge(true), deadlift: { ...hinge(false), setup: SIDE_BAR }, "db-row": row, "barbell-row": { ...row, setup: SIDE_BAR },
};

export interface Issue { id: string; say: string; joints: JointName[] }
export interface SetForm { good: number; total: number; faults: Record<string, number> }
export interface Reading { visible: boolean; issues: Issue[]; event?: { kind: "good" | "bad"; faults: Issue[] } }
export const score = (f: Pick<SetForm, "good" | "total">) => (f.total ? Math.round((f.good / f.total) * 100) : 0);

/** No real rep is faster than this, in milliseconds. Anything quicker is the camera misreading. */
const MIN_REP = 600;
/** How long a mistake must last to count, in milliseconds. */
const LASTS = 400;
const middle = (xs: number[]) => [...xs].sort((a, b) => a - b)[xs.length >> 1];

/** Watches one set: counts clean reps, or clean seconds for a hold, and names what went wrong. */
export class FormChecker {
  form: SetForm = { good: 0, total: 0, faults: {} };
  /** The last few pictures. The middle value of each number is used, so a jump in one or two pictures is ignored. */
  private recent: Frame[] = [];
  private start: Frame | null = null;
  /** Since when each rule has been broken. */
  private broken: Record<string, number> = {};
  private faults = new Map<string, Issue>();
  private peak = 0;
  private armed = false;
  private last = 0;
  private side: 0 | 1 | null = null;
  private lost = 0;
  /** Pictures in a row with an impossible leg. */
  private folded = 0;
  /** When the current rep began. */
  private since = 0;
  private held = { good: 0, total: 0 };
  constructor(readonly check: Check) {}

  /** Feed one picture, with its time in milliseconds. */
  push(points: Point[] | undefined, aspect: number, now: number): Reading {
    const gap = this.last ? Math.min(250, now - this.last) : 0;
    this.last = now;
    const c = this.check, side = points && this.track(points);
    if (side == null) { this.broken = {}; return { visible: false, issues: [] }; }
    if (c.view === "side" && c.needs.includes("ankle") && foldedLeg(points!, aspect, side)) return { visible: ++this.folded < 15, issues: [] };
    this.folded = 0;
    this.recent = [...this.recent.slice(-4), measure(points!, aspect, side)];
    const f = Object.fromEntries(Object.keys(this.recent[0]).map((k) => [k, middle(this.recent.map((x) => x[k as keyof Frame]))])) as unknown as Frame;
    const depth = c.rep ? (f[c.rep.of] - c.rep.from) / (c.rep.to - c.rep.from) : 1;
    this.start ??= f;
    // A mistake has to last a moment before it is called out.
    const fresh = new Set<string>();
    const issues = c.rules.filter((r) => {
      if (!r.test(f, depth, this.start!)) { delete this.broken[r.id]; return false; }
      const since = (this.broken[r.id] ??= now), was = now - gap - since >= LASTS;
      if (now - since < LASTS) return false;
      if (!was) fresh.add(r.id);
      return true;
    }).map(({ id, say, joints }) => ({ id, say, joints }));

    if (!c.rep) {
      this.held.total += gap; if (!issues.length) this.held.good += gap;
      issues.forEach((i) => { if (fresh.has(i.id)) this.form.faults[i.say] = (this.form.faults[i.say] ?? 0) + 1; });
      this.form.good = Math.floor(this.held.good / 1000); this.form.total = Math.floor(this.held.total / 1000);
      return { visible: true, issues };
    }
    issues.forEach((i) => { if (depth > 0.15) this.faults.set(i.id, i); });
    if (depth <= 0.05) {
      const peak = this.peak, faults = [...this.faults.values()], quick = now - this.since < MIN_REP;
      this.peak = 0; this.faults.clear(); this.start = f;
      if (!this.armed) { this.armed = true; return { visible: true, issues }; }
      if (peak < 0.45 || quick) return { visible: true, issues };
      if (peak < 1) faults.push({ id: "short", say: c.rep.short, joints: c.rep.joints });
      this.form.total++;
      if (!faults.length) this.form.good++;
      faults.forEach((x) => (this.form.faults[x.say] = (this.form.faults[x.say] ?? 0) + 1));
      return { visible: true, issues, event: { kind: faults.length ? "bad" : "good", faults } };
    }
    // Reps only count from a proper starting position.
    if (this.armed) { if (!this.peak) this.since = now; this.peak = Math.max(this.peak, depth); }
    return { visible: true, issues };
  }

  /** Stays on one side of the body for the whole set. Swapping between sides looks like movement that never happened. */
  private track(points: Point[]) {
    if (this.side != null && sideSeen(points, this.check, this.side)) { this.lost = 0; return this.side; }
    if (this.side != null && ++this.lost < 15) return null;
    this.lost = 0; this.recent = [];
    return (this.side = pickSide(points, this.check));
  }
}

/** The tracker sometimes folds a standing leg up for a few pictures, which looks like a deep bend. From the side, a real thigh or shin is never that short. */
const foldedLeg = (p: Point[], aspect: number, s: 0 | 1) => {
  const long = (a: Mark, b: Mark) => { const x = p[MARK[a][s]], y = p[MARK[b][s]]; return Math.hypot((x.x - y.x) * aspect, x.y - y.y); };
  return Math.min(long("hip", "knee"), long("knee", "ankle")) < 0.42 * long("shoulder", "hip");
};
const sideSeen = (p: Point[], c: Check, s: 0 | 1) => c.needs.every((m) => seen(p[MARK[m][s]]) && (!c.both || seen(p[MARK[m][1 - s]])));
/** The side nearest the camera, because the far one is partly hidden and guessed. */
export const pickSide = (p: Point[], c: Check): 0 | 1 | null => {
  if (c.both) return sideSeen(p, c, 0) ? 0 : null;
  const away = (s: 0 | 1) => (p[MARK.shoulder[s]]?.z ?? 0) + (p[MARK.hip[s]]?.z ?? 0) - 0.2 * c.needs.reduce((t, m) => t + (p[MARK[m][s]]?.visibility ?? 1), 0);
  const best = away(1) <= away(0) ? 1 : 0, other = (1 - best) as 0 | 1;
  return sideSeen(p, c, best) ? best : sideSeen(p, c, other) ? other : null;
};

export interface SetupItem { id: "body" | "light" | "distance" | "angle"; label: string; ok: boolean; tip: string }
/** What has to be right before the first rep. `light` is the average brightness of the picture, 0 to 255. */
export const checkSetup = (points: Point[] | undefined, light: number, aspect: number, c: Check): SetupItem[] => {
  const side = points ? pickSide(points, c) : null, p = points ?? [];
  const used = side == null ? [] : c.needs.flatMap((m) => (c.both ? [p[MARK[m][0]], p[MARK[m][1]]] : [p[MARK[m][side]]]));
  const inside = used.length > 0 && used.every((q) => q.x > 0.01 && q.x < 0.99 && q.y > 0.01 && q.y < 0.99);
  const xs = used.map((q) => q.x * aspect), ys = used.map((q) => q.y), span = used.length ? Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) : 0;
  let turned = false;
  if (inside) {
    const [a, b, h] = [p[11], p[12], p[MARK.hip[side!]]], torso = Math.hypot((p[MARK.shoulder[side!]].x - h.x) * aspect, p[MARK.shoulder[side!]].y - h.y) || 1e-3;
    const wide = (Math.abs(a.x - b.x) * aspect) / torso;
    turned = c.view === "front" ? wide > 0.45 : wide < 0.6;
  }
  return [
    { id: "light", label: "Good light", ok: light > 45 && light < 235, tip: light <= 45 ? "It is too dark. Turn on a light in front of you." : "It is too bright. Move away from the window." },
    { id: "body", label: "Body in view", ok: inside, tip: c.setup },
    { id: "distance", label: "Right distance", ok: inside && span > (c.both ? 0.15 : c.needs.includes("ankle") ? 0.3 : 0.2), tip: "Come a little closer." },
    { id: "angle", label: c.view === "front" ? "Facing the camera" : "Side-on to the camera", ok: turned, tip: c.view === "front" ? "Turn to face the camera." : "Turn so your side faces the camera." },
  ];
};
