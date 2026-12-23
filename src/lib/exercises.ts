export type Focus = "push" | "pull" | "legs" | "full" | "cardio" | "core";
export type Equipment = "none" | "dumbbell" | "gym";

export interface Exercise {
  id: string;
  name: string;
  focus: Exclude<Focus, "full">;
  equipment: Equipment;
  /** Metabolic equivalent, from the Compendium of Physical Activities categories. */
  met: number;
  mode: "reps" | "time";
  weighted: boolean;
  cue: string;
  camera?: "squat" | "pushup" | "curl";
}

type Row = [string, string, Exercise["focus"], Equipment, number, "reps" | "time", boolean, string, Exercise["camera"]?];

const rows: Row[] = [
  ["push-up", "Push-up", "push", "none", 3.8, "reps", false, "Straight line from head to heels, elbows about 45 degrees out.", "pushup"],
  ["incline-push-up", "Incline push-up", "push", "none", 3.8, "reps", false, "Hands on a bench or step. Lower your chest to the edge.", "pushup"],
  ["pike-push-up", "Pike push-up", "push", "none", 3.8, "reps", false, "Hips high, lower the top of your head towards the floor."],
  ["chair-dip", "Chair dip", "push", "none", 3.8, "reps", false, "Keep your back close to the chair and shoulders down."],
  ["db-bench", "Dumbbell bench press", "push", "dumbbell", 5, "reps", true, "Shoulder blades back, feet planted, lower under control."],
  ["db-shoulder-press", "Dumbbell shoulder press", "push", "dumbbell", 5, "reps", true, "Brace, then press straight up without arching your back."],
  ["lateral-raise", "Lateral raise", "push", "dumbbell", 3.5, "reps", true, "Lift to shoulder height with a soft elbow. No swinging."],
  ["bench-press", "Barbell bench press", "push", "gym", 6, "reps", true, "Bar to mid chest, forearms vertical, drive your feet down."],
  ["overhead-press", "Overhead press", "push", "gym", 6, "reps", true, "Squeeze your glutes and move your head through at the top."],
  ["triceps-pushdown", "Triceps pushdown", "push", "gym", 3.5, "reps", true, "Elbows pinned to your sides, finish with straight arms."],
  ["superman", "Superman hold", "pull", "none", 3, "time", false, "Lift chest and thighs together and keep your neck long."],
  ["towel-row", "Towel door row", "pull", "none", 3.8, "reps", false, "Use a closed, solid door. Pull your elbows to your ribs."],
  ["reverse-snow-angel", "Reverse snow angel", "pull", "none", 3, "reps", false, "Face down, sweep your arms from hips to overhead slowly."],
  ["db-row", "Dumbbell row", "pull", "dumbbell", 5, "reps", true, "Flat back, pull the weight to your hip."],
  ["db-curl", "Dumbbell curl", "pull", "dumbbell", 3.5, "reps", true, "Keep your elbows still and lower for two seconds.", "curl"],
  ["reverse-fly", "Reverse fly", "pull", "dumbbell", 3.5, "reps", true, "Hinge forward and open your arms wide."],
  ["pull-up", "Pull-up", "pull", "gym", 6, "reps", false, "Start from a full hang and bring your chest to the bar."],
  ["lat-pulldown", "Lat pulldown", "pull", "gym", 5, "reps", true, "Pull to your upper chest and keep your torso still."],
  ["barbell-row", "Barbell row", "pull", "gym", 6, "reps", true, "Hinge to about 45 degrees and row to your lower ribs."],
  ["squat", "Bodyweight squat", "legs", "none", 5, "reps", false, "Sit back and down, knees following your toes.", "squat"],
  ["lunge", "Reverse lunge", "legs", "none", 5, "reps", false, "Step back, drop straight down, push through the front heel."],
  ["glute-bridge", "Glute bridge", "legs", "none", 3.5, "reps", false, "Ribs down, squeeze at the top for a second."],
  ["calf-raise", "Calf raise", "legs", "none", 3, "reps", false, "Pause at the top and lower slowly."],
  ["goblet-squat", "Goblet squat", "legs", "dumbbell", 5.5, "reps", true, "Hold the weight at your chest and sit between your hips.", "squat"],
  ["db-rdl", "Dumbbell Romanian deadlift", "legs", "dumbbell", 5.5, "reps", true, "Push your hips back and keep the weights close to your legs."],
  ["back-squat", "Barbell back squat", "legs", "gym", 6, "reps", true, "Big breath, brace, and drive up through your whole foot.", "squat"],
  ["deadlift", "Deadlift", "legs", "gym", 6, "reps", true, "Bar over mid foot, flat back, push the floor away."],
  ["leg-press", "Leg press", "legs", "gym", 5, "reps", true, "Lower until your hips are about to lift, then press."],
  ["jumping-jack", "Jumping jacks", "cardio", "none", 7.7, "time", false, "Land softly and keep breathing."],
  ["high-knees", "High knees", "cardio", "none", 8, "time", false, "Knees to hip height, stay tall, pump your arms."],
  ["mountain-climber", "Mountain climbers", "cardio", "none", 8, "time", false, "Shoulders over wrists, hips low, quick feet."],
  ["burpee", "Burpees", "cardio", "none", 8, "reps", false, "Move smoothly and land with soft knees."],
  ["run", "Run", "cardio", "none", 8.3, "time", false, "A pace where you can still speak short sentences."],
  ["brisk-walk", "Brisk walk", "cardio", "none", 4.3, "time", false, "Fast enough that singing would be hard."],
  ["cycle", "Stationary bike", "cardio", "gym", 7, "time", false, "Steady cadence with light shoulders."],
  ["row-erg", "Rowing machine", "cardio", "gym", 7, "time", false, "Legs, then back, then arms. Reverse on the way in."],
  ["plank", "Plank", "core", "none", 3.3, "time", false, "Squeeze your glutes and do not let your hips sag."],
  ["side-plank", "Side plank", "core", "none", 3.3, "time", false, "Stack your shoulders and lift your hips."],
  ["dead-bug", "Dead bug", "core", "none", 3, "reps", false, "Lower back stays on the floor the whole time."],
  ["bicycle-crunch", "Bicycle crunch", "core", "none", 3.8, "reps", false, "Rotate your ribs, not only your elbows."],
  ["leg-raise", "Leg raise", "core", "none", 3.8, "reps", false, "Lower only as far as your back stays flat."],
];

export const EXERCISES: Exercise[] = rows.map(([id, name, focus, equipment, met, mode, weighted, cue, camera]) => ({
  id, name, focus, equipment, met, mode, weighted, cue, camera,
}));

const byId = new Map(EXERCISES.map((e) => [e.id, e]));
export const getExercise = (id: string) => byId.get(id);
export const exerciseName = (id: string) => byId.get(id)?.name ?? id;

export const FOCUS_LABEL: Record<Focus, string> = {
  push: "Chest and shoulders", pull: "Back and arms", legs: "Legs", full: "Full body", cardio: "Cardio", core: "Core",
};

const rank: Record<Equipment, number> = { none: 0, dumbbell: 1, gym: 2 };
export const canUse = (e: Exercise, have: Equipment) => rank[e.equipment] <= rank[have];
