/** Turns a short pose description into the 3D joints of a person. Pure, so it can be tested without drawing. x is forward, y is up, z is the person's right. Metres. */
export type V3 = [number, number, number];
export const add = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const sub = (a: V3, b: V3): V3 => add(a, b, -1);
export const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const len = (a: V3) => Math.hypot(...a);
export const unit = (a: V3): V3 => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

export const SIZE = { shin: 0.43, thigh: 0.43, torso: 0.5, upper: 0.29, fore: 0.27, shoulder: 0.18, hip: 0.095 };

/** A limb: where its end goes (the joint bends towards `pole`), or the directions of its two bones. */
export type Limb = { to: V3; pole: V3 } | { a: V3; b: V3 };
/** Right-side values. The left side mirrors them unless given as L. */
export interface Pose {
  /** Middle of the hips. */
  p: V3;
  /** Degrees the spine leans forward from upright. 90 is face down, -90 is face up. */
  t: number;
  /** Extra head tilt and shoulder twist, in degrees. */
  hd?: number; tw?: number;
  /** Which way the chest faces, when it is not in the walking plane. */
  front?: V3;
  arm: Limb; armL?: Limb; leg: Limb; legL?: Limb;
  /** Heel to toe direction. */
  foot?: V3; footL?: V3;
}
export interface Side { shoulder: V3; elbow: V3; wrist: V3; hand: V3; hip: V3; knee: V3; ankle: V3; heel: V3; toe: V3 }
export interface Body { up: V3; front: V3; right: V3; hips: V3; chest: V3; head: V3; headUp: V3; R: Side; L: Side }

const rad = Math.PI / 180;
const flip = (v: V3): V3 => [v[0], v[1], -v[2]];
export const mirror = (l: Limb): Limb => ("to" in l ? { to: flip(l.to), pole: flip(l.pole) } : { a: flip(l.a), b: flip(l.b) });

const solve = (from: V3, l: Limb, one: number, two: number): [V3, V3] => {
  if (!("to" in l)) { const j = add(from, unit(l.a), one); return [j, add(j, unit(l.b), two)]; }
  const way = sub(l.to, from), d = Math.min(one + two - 0.002, Math.max(Math.abs(one - two) + 0.02, len(way))), dir = unit(way);
  const along = (one * one - two * two + d * d) / (2 * d), out = Math.sqrt(Math.max(0, one * one - along * along));
  const side = unit(add(l.pole, dir, -dot(l.pole, dir)));
  return [add(add(from, dir, along), side, out), add(from, dir, d)];
};
const turn = (v: V3, axis: V3, deg: number): V3 => {
  const c = Math.cos(deg * rad), s = Math.sin(deg * rad), x = cross(axis, v), k = dot(axis, v) * (1 - c);
  return [v[0] * c + x[0] * s + axis[0] * k, v[1] * c + x[1] * s + axis[1] * k, v[2] * c + x[2] * s + axis[2] * k];
};

export const build = (q: Pose): Body => {
  const up: V3 = [Math.sin(q.t * rad), Math.cos(q.t * rad), 0];
  const front: V3 = q.front ? unit(add(q.front, up, -dot(q.front, up))) : [Math.cos(q.t * rad), -Math.sin(q.t * rad), 0];
  const right = cross(front, up), chest = add(q.p, up, SIZE.torso), across = q.tw ? turn(right, up, q.tw) : right;
  const headUp = turn(up, right, -(q.hd ?? 0));
  const side = (s: 1 | -1): Side => {
    const arm = s === 1 ? q.arm : q.armL ?? mirror(q.arm), leg = s === 1 ? q.leg : q.legL ?? mirror(q.leg);
    const shoulder = add(chest, across, s * SIZE.shoulder), hip = add(q.p, right, s * SIZE.hip);
    const [elbow, wrist] = solve(shoulder, arm, SIZE.upper, SIZE.fore), [knee, ankle] = solve(hip, leg, SIZE.thigh, SIZE.shin);
    const toeWay = unit((s === 1 ? q.foot : q.footL ?? q.foot) ?? [1, -0.12, 0]), shin = unit(sub(ankle, knee));
    const down = unit(add(shin, toeWay, -dot(shin, toeWay)));
    const heel = add(add(ankle, toeWay, -0.05), down, 0.05);
    return { shoulder, elbow, wrist, hand: add(wrist, unit(sub(wrist, elbow)), 0.07), hip, knee, ankle, heel, toe: add(heel, toeWay, 0.23) };
  };
  return { up, front, right, hips: q.p, chest, head: add(add(chest, up, 0.09), headUp, 0.15), headUp, R: side(1), L: side(-1) };
};

const mix = (a: any, b: any, f: (x: number, y: number) => number): any =>
  typeof a === "number" ? f(a, b ?? a) : Array.isArray(a) ? a.map((x, i) => f(x, b[i])) : Object.fromEntries(Object.keys(a).map((k) => [k, mix(a[k], b[k], f)]));
/** Both poses with the same fields filled in, so every number has a partner. */
const full = (q: Pose): Pose => ({ hd: 0, tw: 0, foot: [1, -0.12, 0], footL: q.foot ?? [1, -0.12, 0], armL: mirror(q.arm), legL: mirror(q.leg), ...q });

export interface Move { keys: Pose[]; /** Seconds for one round. */ time: number; /** Runs through the keys in a circle instead of there and back. */ loop?: boolean }
/** The pose at a time in seconds. */
export const poseAt = (m: Move, seconds: number): Pose => {
  const n = m.keys.length, u = (((seconds / m.time) % 1) + 1) % 1;
  if (n === 1) return m.keys[0];
  if (m.loop) {
    const x = u * n, i = Math.floor(x), f = x - i, k = [i - 1, i, i + 1, i + 2].map((j) => full(m.keys[(j + n) % n]));
    // A curve through four neighbours, so the figure never jolts at a key pose.
    const near = mix(k[0], k[1], (a, b) => a * (-0.5 * f + f * f - 0.5 * f ** 3) + b * (1 - 2.5 * f * f + 1.5 * f ** 3));
    const far = mix(k[2], k[3], (a, b) => a * (0.5 * f + 2 * f * f - 1.5 * f ** 3) + b * (-0.5 * f * f + 0.5 * f ** 3));
    return mix(near, far, (a, b) => a + b);
  }
  // There and back, with a short pause at each end.
  const tri = u < 0.5 ? u * 2 : 2 - u * 2, held = Math.min(1, Math.max(0, (tri - 0.08) / 0.84)), eased = held * held * (3 - 2 * held);
  const x = eased * (n - 1), i = Math.min(n - 2, Math.floor(x));
  return mix(full(m.keys[i]), full(m.keys[i + 1]), (a, b) => a + (b - a) * (x - i));
};
