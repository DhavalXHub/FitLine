import type { Focus } from "./exercises";
import { MOVES, stand, to, up, way, type MoveInfo, type Prop } from "./moves";
import { mirror, type Move, type Pose, type V3 } from "./rig";

export interface Drill extends MoveInfo {
  name: string; cue: string; seconds: number;
  /** Done on the right for the first half, then on the left. */
  sided?: boolean;
}

const still = (q: Pose, lift = 0.012): Pose[] => [q, { ...q, p: [q.p[0], q.p[1] + lift, q.p[2]] }];
const HIPS = to(0.02, 1.0, 0.17, -0.5, 0, 1);
const WALL: Prop = { k: "box", at: [0.62, 1, 0], size: [0.06, 2, 1.1] };

const [rightUp, leftUp] = MOVES["high-knees"].keys.map((k): Pose => ({ ...k, p: [0, 0.93, 0] }));
const grounded: Pose = { ...up, leg: to(0, 0.09, 0.09, 1, 0), legL: to(0, 0.09, -0.09, 1, 0), arm: way([0.05, -1, 0.1], [0.7, -0.6, 0]), armL: way([0.05, -1, -0.1], [0.7, -0.6, 0]) };
/** One foot is always on the floor. */
const marching = [{ ...rightUp, legL: grounded.legL }, grounded, { ...leftUp, leg: grounded.leg }, grounded];

export const DRILLS: Record<string, Drill> = {
  march: { ...MOVES["high-knees"], time: 1.8, loop: true, keys: marching, name: "March on the spot", cue: "Lift your knees and swing your arms. Speed up a little at the end.", seconds: 40 },
  "arm-circles": {
    name: "Arm circles", cue: "Draw big, slow circles. Change direction halfway.", seconds: 30, view: 40, time: 2.6, loop: true, muscles: ["shoulders"], also: ["upper back"],
    keys: ([[0, -1, 0.15], [1, 0, 0.2], [0.05, 1, 0.2], [-0.45, 0.2, 0.9]] as V3[]).map((a) => ({ ...up, arm: way(a) })),
  },
  twist: {
    name: "Standing twist", cue: "Turn from your ribs and keep your hips facing forward.", seconds: 30, view: 62, time: 2.4, muscles: ["obliques"], also: ["lower back"],
    keys: [-38, 38].map((tw) => { const c = Math.cos((tw * Math.PI) / 180), s = Math.sin((tw * Math.PI) / 180), turned = (v: V3): V3 => [v[0] * c + v[2] * s, v[1], v[2] * c - v[0] * s];
      return { ...up, tw, arm: way(turned([0.35, -0.5, 0.8]), turned([0.7, 0.25, -0.75])), armL: way(turned([0.35, -0.5, -0.8]), turned([0.7, 0.25, 0.75])) }; }),
  },
  hinge: {
    name: "Hip hinge", cue: "Hands on hips. Push your hips back with a flat back, then stand tall.", seconds: 30, view: 26, time: 3, muscles: ["hamstrings", "glutes"], also: ["lower back"],
    keys: [{ ...up, arm: HIPS }, { p: [-0.26, 0.86, 0], t: 66, hd: -8, arm: to(-0.24, 0.96, 0.19, -0.6, 0.6, 1), leg: stand() }],
  },
  "slow-squat": { ...MOVES.squat, time: 4, name: "Slow squats", cue: "Go only as deep as feels easy, a little lower each time.", seconds: 40 },

  "chest-stretch": {
    name: "Chest opener", cue: "Clasp your hands behind you, lift them gently and open your chest.", seconds: 30, view: 34, time: 4, muscles: ["chest", "shoulders"],
    keys: [{ ...up, t: -3, arm: way([-0.45, -1, 0.05], [-0.6, -0.9, -0.42]) }, { ...up, t: -6, hd: -6, arm: way([-0.65, -1, 0.05], [-0.85, -0.75, -0.42]) }],
  },
  "shoulder-stretch": {
    name: "Shoulder stretch", cue: "Bring one straight arm across your chest and hug it in.", seconds: 40, sided: true, view: 62, time: 4, muscles: ["shoulders", "upper back"],
    keys: still({ ...up, arm: way([0.85, -0.05, -0.75], [0.45, 0, -1]), armL: way([0.75, -0.65, 0.05], [0.25, 0.95, 0.5]) }),
  },
  "triceps-stretch": {
    name: "Overhead triceps stretch", cue: "Point one elbow up, drop that hand behind your head and ease it back.", seconds: 40, sided: true, view: 62, time: 4, muscles: ["triceps", "lats"],
    keys: still({ ...up, arm: way([0.05, 1, 0.12], [-0.45, -0.85, -0.45]), armL: way([0.1, 0.85, -0.6], [-0.05, 0.4, 1]) }),
  },
  "quad-stretch": {
    name: "Standing quad stretch", cue: "Hold your ankle behind you with your knees together. Use a wall for balance.", seconds: 40, sided: true, view: 24, time: 4, muscles: ["quads"], props: [WALL],
    keys: still({ ...up, leg: to(-0.33, 0.77, 0.1, 0.5, -1), foot: [-0.35, 1, 0], arm: to(-0.31, 0.86, 0.14, -1, 0.2, 0.2), legL: to(0, 0.08, -0.1, 1, 0), footL: [1, -0.12, 0], armL: to(0.5, 1.3, -0.2, 0, -1, -0.2) }, 0),
  },
  "toe-reach": {
    name: "Hamstring stretch", cue: "Soft knees. Let your head and arms hang and breathe out.", seconds: 40, view: 24, time: 5, muscles: ["hamstrings"], also: ["lower back", "calves"],
    keys: [{ p: [-0.17, 0.92, 0], t: 112, hd: 22, arm: way([0.05, -1, 0.02]), leg: stand() }, { p: [-0.17, 0.92, 0], t: 122, hd: 24, arm: way([0.02, -1, 0.02]), leg: stand() }],
  },
  "calf-stretch": {
    name: "Calf stretch", cue: "Hands on a wall. Press the back heel down and keep that leg straight.", seconds: 40, sided: true, view: 24, time: 4, muscles: ["calves"], props: [WALL],
    keys: still({ p: [-0.06, 0.83, 0], t: 17, arm: to(0.5, 1.3, 0.2, 0, -1, 0.4), leg: to(-0.5, 0.09, 0.1, 1, 0), legL: to(0.22, 0.08, -0.1, 1, 0), foot: [1, -0.12, 0], footL: [1, -0.12, 0] }, 0.006),
  },
  "child-pose": {
    name: "Child’s pose", cue: "Sit back on your heels, reach forward and rest your head.", seconds: 40, view: 24, time: 5, muscles: ["lats", "lower back"],
    keys: still({ p: [-0.3, 0.3, 0], t: 96, hd: 4, arm: way([1, -0.22, 0.05], [1, -0.02, 0]), leg: to(-0.32, 0.12, 0.12, 1, -0.3, 0.2), foot: [-1, -0.1, 0] }),
  },
};

/** The same position on the other side of the body. */
const swapSides = (q: Pose): Pose => ({
  ...q, tw: -(q.tw ?? 0), arm: q.armL ? mirror(q.armL) : q.arm, armL: mirror(q.arm), leg: q.legL ? mirror(q.legL) : q.leg, legL: mirror(q.leg), ...(q.foot && { foot: q.footL ?? q.foot, footL: q.foot }),
});
export const otherSide = (m: Move): Move => ({ time: m.time, loop: m.loop, keys: m.keys.map(swapSides) });

const WARM: Record<Focus, string[]> = {
  push: ["march", "arm-circles", "twist"], pull: ["march", "arm-circles", "hinge"], legs: ["march", "hinge", "slow-squat"],
  full: ["march", "arm-circles", "slow-squat"], cardio: ["march", "arm-circles", "slow-squat"], core: ["march", "twist", "hinge"],
};
const COOL: Record<Focus, string[]> = {
  push: ["chest-stretch", "shoulder-stretch", "triceps-stretch"], pull: ["shoulder-stretch", "triceps-stretch", "child-pose"], legs: ["quad-stretch", "toe-reach", "calf-stretch"],
  full: ["quad-stretch", "toe-reach", "chest-stretch"], cardio: ["calf-stretch", "quad-stretch", "toe-reach"], core: ["child-pose", "chest-stretch", "toe-reach"],
};
/** The short routine before or after a workout, chosen for the muscles it trains. */
export const routine = (kind: "warm" | "cool", focus: Focus): string[] => (kind === "warm" ? WARM : COOL)[focus];
export const routineMinutes = (ids: string[]) => Math.round(ids.reduce((t, id) => t + DRILLS[id].seconds, 0) / 60);
