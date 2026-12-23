import { canUse, EXERCISES, getExercise, type Equipment, type Exercise } from "./exercises";
import type { Limb, Move, Pose, V3 } from "./rig";

export type Muscle = "chest" | "shoulders" | "triceps" | "biceps" | "upper back" | "lats" | "lower back" | "abs" | "obliques" | "glutes" | "quads" | "hamstrings" | "calves";
export type Prop =
  | { k: "box"; at: V3; size: V3; tilt?: number }
  | { k: "rod"; from: V3; to: V3; r: number }
  | { k: "barbell" } | { k: "dumbbells" } | { k: "dumbbell" } | { k: "goblet" } | { k: "handle" }
  | { k: "cable"; from: V3 }
  | { k: "feet-plate" } | { k: "seat" };
export interface MoveInfo extends Move { muscles: Muscle[]; also?: Muscle[]; props?: Prop[]; /** Degrees the camera moves round from a side view. */ view: number }

export const to = (x: number, y: number, z: number, px: number, py: number, pz = 0): Limb => ({ to: [x, y, z], pole: [px, py, pz] });
export const way = (a: V3, b: V3 = a): Limb => ({ a, b });
const HANG = way([0.02, -1, 0.1], [0.12, -1, 0.04]);
export const stand = (z = 0.12, y = 0.08): Limb => to(0, y, z, 1, 0, 0.1);
const TIPTOE: V3 = [0.25, -1, 0];
/** A straight body from the ankles to the shoulders, as in a push-up. */
const line = (ax: number, ay: number, sy: number, arm: Limb, more: Partial<Pose> = {}): Pose => {
  const rise = Math.asin((sy - ay) / 1.355), c = Math.cos(rise), s = Math.sin(rise);
  return { p: [ax + 0.855 * c, ay + 0.855 * s, 0], t: 90 - (rise * 180) / Math.PI, hd: -12, arm, leg: to(ax, ay, 0.08, 0.1, -1), foot: TIPTOE, ...more };
};
export const up: Pose = { p: [0, 0.93, 0], t: 0, arm: HANG, leg: stand() };
const box = (x: number, h: number, w: number, d: number, z = 0): Prop => ({ k: "box", at: [x, h / 2, z], size: [w, h, d] });
const lying = (arm: Limb, leg: Limb, more: Partial<Pose> = {}): Pose => ({ p: [0, 0.13, 0], t: -90, arm, leg, foot: [0.3, 1, 0], ...more });
const flatFeet: Partial<Pose> = { foot: [1, -0.12, 0] };

const pushHand = to(0, 0.1, 0.27, -1, 0.2, 0.9);
const benchArm = (y: number, z: number, x: number) => to(x, y, z, 0.35, -1, 0.9);
const bench = { p: [0.25, 0.58, 0] as V3, t: -90, leg: to(0.66, 0.08, 0.2, 0.6, 1, 0.1) };
const benchProp: Prop[] = [{ k: "box", at: [-0.12, 0.42, 0], size: [1.25, 0.08, 0.3] }, { k: "box", at: [-0.6, 0.19, 0], size: [0.08, 0.38, 0.26] }, { k: "box", at: [0.3, 0.19, 0], size: [0.08, 0.38, 0.26] }];
const squatDown = { p: [-0.29, 0.48, 0] as V3, t: 36, hd: -20, leg: stand(0.14) };
const squatUp = { p: [0, 0.93, 0] as V3, t: 2, leg: stand(0.14) };
const FORWARD = way([1, 0.05, 0.04]);
/** One leg's path when running or walking: four points, and the other leg is half a turn behind. */
const stride = (pts: [number, number, V3][], ys: number[], t: number, swing: number, bend: number): Pose[] => pts.map((_, i) => {
  const leg = (j: number, z: number) => { const [x, y] = pts[(i + j) % 4]; return to(x, y, z, 1, 0.1); };
  const arm = (s: number, z: number) => way([-s * swing, -1, z], [bend - s * swing * 0.6, -0.35 + bend * 0.2, -z * 1.2]);
  const s = [1, 0, -1, 0][i];
  return { p: [0, ys[i], 0], t, leg: leg(0, 0.07), legL: leg(2, -0.07), foot: pts[i][2], footL: pts[(i + 2) % 4][2], arm: arm(s, 0.12), armL: arm(-s, -0.12) };
});
const pedal = Array.from({ length: 8 }, (_, i): Pose => {
  const foot = (deg: number, z: number) => to(0.14 + 0.17 * Math.sin(deg), 0.36 + 0.17 * Math.cos(deg), z, 1, 0.6), a = (i / 8) * Math.PI * 2;
  return { p: [-0.16, 0.99, 0], t: 38, hd: -25, arm: to(0.5, 1.12, 0.2, -0.3, -1, 0.3), leg: foot(a, 0.1), legL: foot(a + Math.PI, -0.1), foot: [1, -0.25, 0] };
});
const HEADREST = to(-0.6, 0.46, 0.12, 0.2, 0.4, 1);

export const MOVES: Record<string, MoveInfo> = {
  "push-up": { view: 28, time: 3, muscles: ["chest", "triceps"], also: ["shoulders", "abs"], keys: [line(-1.28, 0.17, 0.645, pushHand), line(-1.28, 0.17, 0.265, pushHand)] },
  "incline-push-up": { view: 28, time: 3, muscles: ["chest", "triceps"], also: ["shoulders", "abs"], props: [box(0.2, 0.42, 0.42, 0.9)], keys: [line(-1.1, 0.17, 1.065, to(0.06, 0.52, 0.25, -1, 0.1, 0.9)), line(-1.1, 0.17, 0.72, to(0.06, 0.52, 0.25, -1, 0.1, 0.9))] },
  "pike-push-up": { view: 28, time: 3, muscles: ["shoulders", "triceps"], also: ["chest"], keys: [
    { p: [-0.42, 0.86, 0], t: 120, hd: 10, arm: to(0.1, 0.1, 0.24, -1, 0, 0.7), leg: to(-0.75, 0.17, 0.1, 1, -0.2), foot: [0.4, -1, 0] },
    { p: [-0.38, 0.72, 0], t: 133, hd: -5, arm: to(0.1, 0.1, 0.24, -1, 0, 0.7), leg: to(-0.75, 0.17, 0.1, 1, -0.2), foot: [0.4, -1, 0] }] },
  "chair-dip": { view: 28, time: 3, muscles: ["triceps"], also: ["chest", "shoulders"], props: [box(-0.36, 0.45, 0.45, 0.6)], keys: [
    { p: [0.07, 0.52, 0], t: -4, arm: to(-0.15, 0.49, 0.22, -1, 0.1), leg: to(0.76, 0.08, 0.1, 0, 1) },
    { p: [0.12, 0.27, 0], t: -2, arm: to(-0.15, 0.49, 0.22, -1, 0.3), leg: to(0.76, 0.08, 0.1, 0, 1) }] },
  "db-bench": { view: 40, time: 3.4, muscles: ["chest"], also: ["triceps", "shoulders"], props: [...benchProp, { k: "dumbbells" }], keys: [{ ...bench, arm: benchArm(1.12, 0.2, -0.24) }, { ...bench, arm: benchArm(0.72, 0.38, -0.14) }] },
  "bench-press": { view: 40, time: 3.4, muscles: ["chest"], also: ["triceps", "shoulders"], props: [...benchProp, { k: "barbell" }], keys: [{ ...bench, arm: benchArm(1.1, 0.3, -0.24) }, { ...bench, arm: benchArm(0.72, 0.3, -0.13) }] },
  "db-shoulder-press": { view: 62, time: 3.2, muscles: ["shoulders"], also: ["triceps"], props: [box(-0.05, 0.46, 0.4, 0.4), { k: "box", at: [-0.27, 0.78, 0], size: [0.06, 0.66, 0.34], tilt: 6 }, { k: "dumbbells" }], keys: [
    { p: [0, 0.58, 0], t: -4, arm: to(0.05, 1.17, 0.34, 0.2, -1, 0.7), leg: to(0.42, 0.08, 0.18, 1, 0.5) }, { p: [0, 0.58, 0], t: -4, arm: to(0, 1.62, 0.2, 0.2, -1, 0.7), leg: to(0.42, 0.08, 0.18, 1, 0.5) }] },
  "lateral-raise": { view: 70, time: 3.2, muscles: ["shoulders"], also: ["upper back"], props: [{ k: "dumbbells" }], keys: [{ ...up, arm: way([0.05, -1, 0.14], [0.12, -1, 0.1]) }, { ...up, arm: way([0.12, -0.06, 1], [0.2, -0.04, 1]) }] },
  "overhead-press": { view: 50, time: 3.2, muscles: ["shoulders"], also: ["triceps", "abs"], props: [{ k: "barbell" }], keys: [{ ...up, hd: -8, arm: to(0.13, 1.42, 0.25, 0.4, -1, 0.3) }, { ...up, arm: to(0.01, 1.97, 0.25, 0.4, -1, 0.4) }] },
  "triceps-pushdown": { view: 30, time: 2.8, muscles: ["triceps"], props: [{ k: "cable", from: [0.5, 2.1, 0] }, { k: "rod", from: [0.62, 0, 0], to: [0.62, 2.12, 0], r: 0.035 }, { k: "rod", from: [0.44, 2.12, 0], to: [0.64, 2.12, 0], r: 0.03 }, { k: "handle" }], keys: [
    { ...up, t: 10, p: [-0.06, 0.92, 0], arm: way([0.12, -1, 0.02], [1, 0.4, -0.25]) }, { ...up, t: 10, p: [-0.06, 0.92, 0], arm: way([0.05, -1, 0.02], [0.3, -1, -0.12]) }] },
  superman: { view: 24, time: 4, muscles: ["lower back", "glutes"], also: ["upper back"], keys: [
    { p: [0, 0.13, 0], t: 90, hd: -10, arm: way([1, -0.08, 0.05]), leg: way([-1, -0.06, 0.05]), foot: [-1, -0.15, 0] }, { p: [0, 0.13, 0], t: 74, hd: -10, arm: way([1, 0.32, 0.05]), leg: way([-1, 0.24, 0.08]), foot: [-1, 0.2, 0] }] },
  "towel-row": { view: 28, time: 3, muscles: ["upper back", "lats"], also: ["biceps"], props: [box(0.6, 2.05, 0.06, 0.9), { k: "cable", from: [0.57, 1.08, 0] }], keys: [
    { p: [-0.05, 0.85, 0], t: -27, arm: to(0.24, 1.1, 0.07, -1, -0.4, 0.4), leg: to(0.35, 0.08, 0.12, 1, 0.3) }, { p: [0.18, 0.92, 0], t: -11, arm: to(0.24, 1.14, 0.09, -1, -0.4, 0.4), leg: to(0.35, 0.08, 0.12, 1, 0.3) }] },
  "reverse-snow-angel": { view: 40, time: 5, muscles: ["upper back", "lower back"], also: ["shoulders"], keys: [
    { p: [0, 0.13, 0], t: 82, hd: -5, arm: way([-1, 0.06, 0.3]), leg: way([-1, -0.05, 0.1]), foot: [-1, -0.15, 0] }, { p: [0, 0.13, 0], t: 80, hd: -5, arm: way([0, 0.12, 1]), leg: way([-1, -0.05, 0.1]), foot: [-1, -0.15, 0] },
    { p: [0, 0.13, 0], t: 82, hd: -5, arm: way([1, 0.08, 0.25]), leg: way([-1, -0.05, 0.1]), foot: [-1, -0.15, 0] }] },
  "db-row": { view: 24, time: 2.8, muscles: ["lats", "upper back"], also: ["biceps"], props: [{ k: "box", at: [0.72, 0.42, -0.16], size: [0.9, 0.08, 0.3] }, { k: "box", at: [0.4, 0.19, -0.16], size: [0.07, 0.38, 0.26] }, { k: "box", at: [1.05, 0.19, -0.16], size: [0.07, 0.38, 0.26] }, { k: "dumbbell" }], keys: [
    { p: [-0.12, 0.82, 0], t: 74, hd: -15, armL: to(0.42, 0.5, -0.16, -0.2, 0.2, -1), arm: to(0.37, 0.42, 0.18, -1, 0.3), leg: to(-0.24, 0.08, 0.16, 1, 0), legL: to(0.14, 0.08, -0.14, 1, 0) },
    { p: [-0.12, 0.82, 0], t: 74, hd: -15, armL: to(0.42, 0.5, -0.16, -0.2, 0.2, -1), arm: to(0.13, 0.82, 0.2, -0.7, 1), leg: to(-0.24, 0.08, 0.16, 1, 0), legL: to(0.14, 0.08, -0.14, 1, 0) }] },
  "db-curl": { view: 35, time: 2.8, muscles: ["biceps"], props: [{ k: "dumbbells" }], keys: [{ ...up, arm: way([0, -1, 0.08], [0.14, -1, 0.05]) }, { ...up, arm: way([0.1, -1, 0.08], [0.5, 0.95, 0.05]) }] },
  "reverse-fly": { view: 55, time: 3, muscles: ["upper back", "shoulders"], props: [{ k: "dumbbells" }], keys: [
    { p: [-0.22, 0.84, 0], t: 68, hd: -15, arm: way([0.05, -1, 0.05], [0.1, -1, 0]), leg: stand() }, { p: [-0.22, 0.84, 0], t: 68, hd: -15, arm: way([0.05, 0.1, 1], [0.15, -0.1, 1]), leg: stand() }] },
  "pull-up": { view: 62, time: 3.4, muscles: ["lats"], also: ["biceps", "upper back"], props: [{ k: "rod", from: [0.05, 2.2, -0.7], to: [0.05, 2.2, 0.7], r: 0.02 }, { k: "rod", from: [0.05, 0, -0.7], to: [0.05, 2.2, -0.7], r: 0.025 }, { k: "rod", from: [0.05, 0, 0.7], to: [0.05, 2.2, 0.7], r: 0.025 }], keys: [
    { p: [0, 1.1, 0], t: 0, arm: to(0.05, 2.13, 0.3, 0.1, -1, 0.9), leg: to(-0.14, 0.27, 0.07, 1, 0), foot: [0.7, -1, 0] }, { p: [-0.02, 1.47, 0], t: -8, hd: -10, arm: to(0.05, 2.13, 0.3, -0.1, -1, 0.9), leg: to(-0.2, 0.66, 0.07, 1, 0), foot: [0.7, -1, 0] }] },
  "lat-pulldown": { view: 50, time: 3.2, muscles: ["lats"], also: ["biceps", "upper back"], props: [box(-0.02, 0.4, 0.42, 0.4), { k: "cable", from: [0.12, 2.15, 0] }, { k: "rod", from: [0.6, 0, 0], to: [0.6, 2.17, 0], r: 0.035 }, { k: "rod", from: [0.08, 2.17, 0], to: [0.62, 2.17, 0], r: 0.03 }, { k: "handle" }], keys: [
    { p: [0, 0.53, 0], t: -6, arm: to(0.1, 1.53, 0.32, 0.1, -1, 0.8), leg: to(0.42, 0.08, 0.16, 1, 0.6) }, { p: [0, 0.53, 0], t: -14, hd: -6, arm: to(0.13, 1.1, 0.34, -0.3, -1, 0.7), leg: to(0.42, 0.08, 0.16, 1, 0.6) }] },
  "barbell-row": { view: 30, time: 2.8, muscles: ["upper back", "lats"], also: ["biceps", "lower back"], props: [{ k: "barbell" }], keys: [
    { p: [-0.24, 0.8, 0], t: 52, hd: -18, arm: to(0.18, 0.56, 0.24, -1, 0.2, 0.3), leg: stand() }, { p: [-0.24, 0.8, 0], t: 52, hd: -18, arm: to(0.03, 0.86, 0.24, -1, 0.7, 0.3), leg: stand() }] },
  squat: { view: 30, time: 3.2, muscles: ["quads", "glutes"], also: ["hamstrings"], keys: [{ ...squatUp, arm: way([0.1, -1, 0.06], [0.25, -1, 0]) }, { ...squatDown, arm: FORWARD }] },
  lunge: { view: 28, time: 3.4, muscles: ["quads", "glutes"], also: ["hamstrings"], keys: [
    { p: [0, 0.93, 0], t: 1, arm: to(0.02, 1.0, 0.17, -0.5, 0, 1), leg: to(0, 0.08, 0.1, 1, 0) }, { p: [-0.12, 0.8, 0], t: 4, arm: to(-0.1, 0.87, 0.17, -0.5, 0, 1), leg: to(-0.45, 0.24, 0.1, 1, -0.4), legL: to(0, 0.08, -0.1, 1, 0), foot: [0.8, -0.6, 0], footL: [1, -0.12, 0] },
    { p: [-0.31, 0.5, 0], t: 6, arm: to(-0.29, 0.57, 0.17, -0.5, 0, 1), leg: to(-0.78, 0.15, 0.1, 0.6, -1), legL: to(0, 0.08, -0.1, 1, 0.1), foot: [0.45, -1, 0], footL: [1, -0.12, 0] }] },
  "glute-bridge": { view: 26, time: 3, muscles: ["glutes"], also: ["hamstrings"], keys: [
    { p: [0, 0.13, 0], t: -90, arm: to(-0.02, 0.06, 0.32, 0, 0.2, 1), leg: to(0.42, 0.08, 0.13, 0, 1), ...flatFeet }, { p: [-0.09, 0.42, 0], t: -125, hd: 35, arm: to(-0.02, 0.06, 0.32, 0, 0.2, 1), leg: to(0.42, 0.08, 0.13, 0.2, 1), ...flatFeet }] },
  "calf-raise": { view: 26, time: 2.6, muscles: ["calves"], keys: [{ ...up }, { ...up, p: [0.03, 1.035, 0], leg: to(0.03, 0.18, 0.12, 1, 0), foot: [1, -0.75, 0] }] },
  "goblet-squat": { view: 32, time: 3.2, muscles: ["quads", "glutes"], also: ["abs"], props: [{ k: "goblet" }], keys: [{ ...squatUp, arm: to(0.24, 1.26, 0.05, -0.2, -1, 0.5) }, { ...squatDown, arm: to(0.27, 0.72, 0.05, 0.1, -1, 0.4) }] },
  "db-rdl": { view: 26, time: 3.4, muscles: ["hamstrings", "glutes"], also: ["lower back"], props: [{ k: "dumbbells" }], keys: [{ ...up, arm: way([0.12, -1, 0.05], [0.18, -1, 0]) }, { p: [-0.29, 0.84, 0], t: 76, hd: -8, arm: way([-0.05, -1, 0.02], [-0.02, -1, 0]), leg: stand() }] },
  "back-squat": { view: 32, time: 3.4, muscles: ["quads", "glutes"], also: ["hamstrings", "lower back"], props: [{ k: "barbell" }], keys: [{ ...squatUp, t: 6, arm: to(-0.05, 1.44, 0.36, -0.4, -1, 0) }, { ...squatDown, t: 40, arm: to(-0.05, 0.93, 0.36, -0.7, -1, 0) }] },
  deadlift: { view: 30, time: 3.4, muscles: ["hamstrings", "glutes", "lower back"], also: ["quads", "upper back"], props: [{ k: "barbell" }], keys: [{ p: [-0.32, 0.58, 0], t: 58, hd: -18, arm: to(0.08, 0.31, 0.25, -0.2, 0, 1), leg: stand() }, { ...up, arm: to(0.13, 0.89, 0.25, -0.2, 0, 1) }] },
  "leg-press": { view: 28, time: 3.2, muscles: ["quads"], also: ["glutes"], props: [{ k: "box", at: [-0.27, 0.58, 0], size: [0.08, 0.8, 0.42], tilt: 50 }, { k: "box", at: [0.02, 0.24, 0], size: [0.42, 0.08, 0.42] }, { k: "feet-plate" }, { k: "rod", from: [0.1, 0.06, 0.3], to: [1.0, 0.92, 0.3], r: 0.02 }, { k: "rod", from: [0.1, 0.06, -0.3], to: [1.0, 0.92, -0.3], r: 0.02 }], keys: [
    { p: [0, 0.4, 0], t: -50, hd: 10, arm: to(0.08, 0.3, 0.3, 0, 0, 1), leg: to(0.58, 0.97, 0.12, -0.5, 1, 0.1), foot: [-0.7, 0.72, 0] }, { p: [0, 0.4, 0], t: -50, hd: 10, arm: to(0.08, 0.3, 0.3, 0, 0, 1), leg: to(0.32, 0.71, 0.12, -0.7, 1, 0.3), foot: [-0.7, 0.72, 0] }] },
  "jumping-jack": { view: 75, time: 1.5, muscles: ["shoulders", "calves"], also: ["quads", "glutes"], keys: [{ ...up, leg: stand(0.07), arm: way([0, -1, 0.2]) }, { p: [0, 0.9, 0], t: 0, leg: to(0, 0.08, 0.4, 1, 0, 0.3), arm: way([0.1, 1, 0.55], [0.1, 1, 0]) }] },
  "high-knees": { view: 30, time: 0.9, muscles: ["quads", "abs"], also: ["calves"], keys: [
    { ...up, p: [0, 0.96, 0], leg: to(0.3, 0.55, 0.09, 1, 0.8), legL: to(0, 0.12, -0.09, 1, 0), foot: [1, -0.4, 0], footL: [1, -0.35, 0], arm: way([-0.5, -1, 0.1], [0.9, 0, 0]), armL: way([0.55, -1, -0.1], [0.8, 0.8, 0]) },
    { ...up, p: [0, 0.96, 0], leg: to(0, 0.12, 0.09, 1, 0), legL: to(0.3, 0.55, -0.09, 1, 0.8), foot: [1, -0.35, 0], footL: [1, -0.4, 0], arm: way([0.55, -1, 0.1], [0.8, 0.8, 0]), armL: way([-0.5, -1, -0.1], [0.9, 0, 0]) }] },
  "mountain-climber": { view: 28, time: 1.1, muscles: ["abs", "shoulders"], also: ["quads"], keys: [
    line(-1.28, 0.17, 0.645, pushHand, { leg: to(-0.5, 0.2, 0.09, 1, 0.1), legL: to(-1.28, 0.17, -0.09, 0.1, -1) }), line(-1.28, 0.17, 0.645, pushHand, { leg: to(-1.28, 0.17, 0.09, 0.1, -1), legL: to(-0.5, 0.2, -0.09, 1, 0.1) })] },
  burpee: { view: 30, time: 4.4, loop: true, muscles: ["quads", "chest"], also: ["shoulders", "abs", "glutes"], keys: [
    { ...up, arm: to(0.08, 0.9, 0.22, -1, 0, 0.3), leg: stand(0.12) }, { p: [-0.26, 0.5, 0], t: 74, hd: -10, arm: to(0.32, 0.1, 0.2, -1, 0, 0.5), leg: to(-0.05, 0.1, 0.14, 1, 0.4), foot: [1, -0.3, 0] },
    { ...line(-0.96, 0.17, 0.645, to(0.32, 0.1, 0.25, -1, 0, 0.8)) }, { ...line(-0.96, 0.17, 0.29, to(0.32, 0.1, 0.25, -1, 0, 0.8)) }, { ...line(-0.96, 0.17, 0.645, to(0.32, 0.1, 0.25, -1, 0, 0.8)) },
    { p: [-0.26, 0.5, 0], t: 74, hd: -10, arm: to(0.32, 0.1, 0.2, -1, 0, 0.5), leg: to(-0.05, 0.1, 0.14, 1, 0.4), foot: [1, -0.3, 0] }, { p: [0, 1.14, 0], t: 0, arm: to(0.1, 2.18, 0.24, 0.6, 0, 1), leg: to(0, 0.29, 0.1, 1, 0), foot: [0.6, -1, 0] }] },
  run: { view: 24, time: 0.95, loop: true, muscles: ["quads", "calves"], also: ["glutes", "hamstrings"], keys: stride([[0.32, 0.14, [1, 0.15, 0]], [0, 0.09, [1, -0.12, 0]], [-0.42, 0.36, [0.5, -1, 0]], [0.06, 0.44, [1, -0.6, 0]]], [0.93, 0.89, 0.93, 0.89], 8, 0.55, 1) },
  "brisk-walk": { view: 24, time: 1.3, loop: true, muscles: ["calves", "glutes"], also: ["quads"], keys: stride([[0.3, 0.1, [1, 0.2, 0]], [0, 0.08, [1, -0.12, 0]], [-0.32, 0.15, [0.8, -0.6, 0]], [0, 0.16, [1, -0.2, 0]]], [0.9, 0.93, 0.9, 0.93], 3, 0.35, 0.45) },
  cycle: { view: 26, time: 1.2, loop: true, muscles: ["quads"], also: ["glutes", "calves"], keys: pedal, props: [
    { k: "box", at: [-0.2, 0.89, 0], size: [0.24, 0.05, 0.15] }, { k: "rod", from: [-0.2, 0.88, 0], to: [-0.02, 0.36, 0], r: 0.025 }, { k: "rod", from: [-0.02, 0.36, 0], to: [0.42, 0.72, 0], r: 0.03 }, { k: "rod", from: [0.38, 0.4, 0], to: [0.44, 1.08, 0], r: 0.025 }, { k: "rod", from: [0.44, 1.08, -0.22], to: [0.44, 1.08, 0.22], r: 0.018 },
    { k: "rod", from: [0.5, 0.36, -0.025], to: [0.5, 0.36, 0.025], r: 0.25 }, { k: "rod", from: [-0.4, 0.03, 0], to: [0.7, 0.03, 0], r: 0.03 }, { k: "rod", from: [-0.02, 0.36, 0], to: [-0.02, 0.03, 0], r: 0.025 }, { k: "rod", from: [0.5, 0.36, 0], to: [0.5, 0.03, 0], r: 0.02 }] },
  "row-erg": { view: 26, time: 2.8, muscles: ["lats", "quads"], also: ["upper back", "hamstrings", "biceps"], props: [{ k: "seat" }, { k: "rod", from: [-0.7, 0.22, 0], to: [0.75, 0.22, 0], r: 0.03 }, { k: "rod", from: [-0.65, 0, 0], to: [-0.65, 0.22, 0], r: 0.025 }, { k: "rod", from: [0.9, 0.42, -0.05], to: [0.9, 0.42, 0.05], r: 0.24 }, { k: "rod", from: [0.75, 0, 0], to: [0.75, 0.22, 0], r: 0.025 }, { k: "cable", from: [0.9, 0.5, 0] }, { k: "handle" }], keys: [
    { p: [0.12, 0.37, 0], t: 24, hd: -10, arm: to(0.74, 0.62, 0.12, 0, -1, 0.3), leg: to(0.58, 0.3, 0.12, 0, 1), foot: [0.6, 0.8, 0] }, { p: [-0.24, 0.37, 0], t: -14, arm: to(-0.12, 0.66, 0.14, -1, -0.2, 0.4), leg: to(0.58, 0.3, 0.12, 0, 1), foot: [0.6, 0.8, 0] }] },
  plank: { view: 28, time: 4, muscles: ["abs"], also: ["shoulders", "glutes"], keys: [line(-1.3, 0.17, 0.36, to(0.3, 0.06, 0.16, -0.2, -1, 0.1)), line(-1.3, 0.17, 0.37, to(0.3, 0.06, 0.16, -0.2, -1, 0.1))] },
  "side-plank": { view: 12, time: 4, muscles: ["obliques"], also: ["shoulders", "glutes"], keys: [0, 0.012].map((d): Pose => ({
    p: [-0.46, 0.4 + d, 0], t: 74.5, front: [0, 0, 1], arm: way([0.05, 1, 0.05]), armL: to(0, 0.06, 0.28, 0, -1, 0), leg: to(-1.28, 0.24, 0.02, 0, 0, 1), legL: to(-1.3, 0.1, 0, 0, 0, 1), foot: [0, 0, 1] })) },
  "dead-bug": { view: 26, time: 5, loop: true, muscles: ["abs"], keys: (() => {
    const A = to(-0.5, 0.68, 0.18, 0, 0, 1), B = to(-1.03, 0.2, 0.18, 0, 0, 1), K = to(0.43, 0.56, 0.1, 0, 1), E = to(0.84, 0.22, 0.1, 0, 1);
    const L = (l: Limb): Limb => ("to" in l ? { to: [l.to[0], l.to[1], -l.to[2]], pole: [l.pole[0], l.pole[1], -l.pole[2]] } : l);
    return [lying(A, K), lying(A, E, { armL: L(B), legL: L(K) }), lying(A, K), lying(B, K, { armL: L(A), legL: L(E) })];
  })() },
  "bicycle-crunch": { view: 26, time: 2.2, muscles: ["abs", "obliques"], keys: [
    { p: [0, 0.13, 0], t: -62, hd: 18, tw: 26, arm: HEADREST, leg: to(0.24, 0.52, 0.1, -0.4, 1), legL: to(0.82, 0.25, -0.1, 0, 1), foot: [0.6, 0.8, 0] }, { p: [0, 0.13, 0], t: -62, hd: 18, tw: -26, arm: HEADREST, leg: to(0.82, 0.25, 0.1, 0, 1), legL: to(0.24, 0.52, -0.1, -0.4, 1), foot: [0.6, 0.8, 0] }] },
  "leg-raise": { view: 26, time: 3.6, muscles: ["abs"], keys: [lying(to(-0.02, 0.06, 0.28, 0, 0.2, 1), way([1, 0.06, 0.04])), lying(to(-0.02, 0.06, 0.28, 0, 0.2, 1), way([0.08, 1, 0.04]), { foot: [-0.6, 0.9, 0] })] },
};

/** Common squat mistakes, for showing what the camera looks for. */
export const SQUATS: Record<"good" | "shallow" | "chest", Move> = {
  good: MOVES.squat,
  shallow: { time: 2.6, keys: [MOVES.squat.keys[0], { p: [-0.14, 0.76, 0], t: 20, hd: -10, arm: way([1, -0.35, 0.04]), leg: stand(0.14) }] },
  chest: { time: 3.2, keys: [MOVES.squat.keys[0], { p: [-0.36, 0.55, 0], t: 74, hd: 6, arm: way([0.9, -0.7, 0.04]), leg: stand(0.14) }] },
};

/** Exercises that train the same muscles, closest match first, leaving out any already in the workout. */
export const swapsFor = (id: string, have: Equipment, used: string[]): Exercise[] => {
  const from = MOVES[id], e = getExercise(id)!;
  const near = (x: Exercise) => MOVES[x.id].muscles.filter((m) => from.muscles.includes(m)).length * 3 + [...(MOVES[x.id].also ?? [])].filter((m) => from.muscles.includes(m)).length + (x.focus === e.focus ? 1 : 0);
  return EXERCISES.filter((x) => x.id !== id && !used.includes(x.id) && canUse(x, have) && near(x) >= 2).sort((a, b) => near(b) - near(a)).slice(0, 6);
};
