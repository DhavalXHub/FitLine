import { canUse, EXERCISES, FOCUS_LABEL, getExercise, type Equipment, type Exercise, type Focus } from "./exercises";

export const DAYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"] as const;
export type Day = (typeof DAYS)[number];
export const DAY_NAME: Record<Day, string> = {
  mon: "Monday", tue: "Tuesday", wed: "Wednesday", thu: "Thursday", fri: "Friday", sat: "Saturday", sun: "Sunday",
};

export interface PlanItem {
  ex: string;
  sets: number;
  /** Reps, or seconds when the exercise is timed. */
  reps: number;
  kg: number;
  rest: number;
}
export interface PlanDay { title: string; focus: Focus; items: PlanItem[] }
export type Plan = Record<Day, PlanDay | null>;

export type Goal = "lose-weight" | "build-muscle" | "stay-fit" | "improve-endurance";
export type Level = "beginner" | "intermediate" | "advanced";
export type Length = "quickie" | "classic" | "power" | "beast";

export const emptyPlan = (): Plan => ({ mon: null, tue: null, wed: null, thu: null, fri: null, sat: null, sun: null });

export const dateKey = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export const dayOf = (d: Date): Day => DAYS[(d.getDay() + 6) % 7];
export const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
export const startOfWeek = (d: Date) => addDays(d, -((d.getDay() + 6) % 7));

export const defaultItem = (e: Exercise, goal: Goal = "stay-fit"): PlanItem => {
  const long = e.id === "run" || e.id === "brisk-walk" || e.id === "cycle" || e.id === "row-erg";
  if (long) return { ex: e.id, sets: 1, reps: 1200, kg: 0, rest: 0 };
  if (e.mode === "time") return { ex: e.id, sets: 3, reps: goal === "improve-endurance" ? 45 : 30, kg: 0, rest: 30 };
  const scheme = {
    "build-muscle": [4, 10, 90], "lose-weight": [3, 12, 45], "improve-endurance": [3, 15, 45], "stay-fit": [3, 10, 60],
  }[goal];
  const light = e.id === "lateral-raise" || e.id === "reverse-fly";
  const kg = !e.weighted ? 0 : e.equipment === "gym" ? 20 : light ? 4 : 8;
  return { ex: e.id, sets: scheme[0], reps: scheme[1], kg, rest: scheme[2] };
};

const splitFor = (count: number, goal: Goal, level: Level): Focus[] => {
  if (count <= 0) return [];
  const cardio = goal === "lose-weight" || goal === "improve-endurance";
  const table: Focus[][] = [
    ["full"],
    ["full", cardio ? "cardio" : "full"],
    level === "beginner" ? ["full", cardio ? "cardio" : "full", "full"] : ["push", "pull", "legs"],
    ["push", "legs", "pull", cardio ? "cardio" : "full"],
    ["push", "pull", "legs", "cardio", "full"],
    ["push", "pull", "legs", "cardio", "full", "core"],
    ["push", "pull", "legs", "cardio", "full", "core", "cardio"],
  ];
  return table[Math.min(count, 7) - 1];
};

const SIZE: Record<Length, number> = { quickie: 3, classic: 5, power: 7, beast: 9 };
const MINUTES: Record<Length, number> = { quickie: 15, classic: 30, power: 45, beast: 60 };

/** Adjust sets, long cardio and spare exercises until the day takes about as long as was asked for. */
const fitTo = (items: PlanItem[], target: number, spare: PlanItem[]) => {
  const most = items.length + 3;
  for (let i = 0; i < 80; i++) {
    const off = estimateMinutes({ title: "", focus: "full", items }) - target;
    if (Math.abs(off) <= 3) break;
    const bySets = items.filter((x) => x.reps < 300).sort((a, b) => a.sets - b.sets);
    if (off > 0) {
      const long = items.find((x) => x.reps > 300), big = bySets[bySets.length - 1];
      if (long) long.reps -= 300;
      else if (big?.sets > 2) big.sets--;
      else if (items.length > 3) items.pop();
      else break;
    } else if (bySets[0]?.sets < 3) bySets[0].sets++;
    else if (spare.length && items.length < most) items.push({ ...spare.shift()!, sets: 2 });
    else if (bySets[0]?.sets < 5) bySets[0].sets++;
    else break;
  }
  return items;
};

export interface DraftOptions { days: Day[]; goal: Goal; level: Level; equipment: Equipment; length: Length }

export const draftDay = (focus: Focus, o: Omit<DraftOptions, "days">, shift = 0): PlanDay => {
  const size = SIZE[o.length];
  const pool = (f: Exercise["focus"]) => {
    const list = EXERCISES.filter((e) => e.focus === f && canUse(e, o.equipment));
    // Prefer the heaviest kit the user has, so a gym member is not handed only floor work.
    const sorted = [...list].sort((a, b) => Number(b.equipment === o.equipment) - Number(a.equipment === o.equipment));
    return sorted.map((_, i) => sorted[(i + shift) % sorted.length]);
  };
  const order: Exercise["focus"][] =
    focus === "full" ? ["legs", "push", "pull", "core", "cardio"]
    : focus === "cardio" ? ["cardio", "cardio", "cardio", "core"]
    : focus === "core" ? ["core", "core", "core", "cardio"]
    : [focus, focus, focus, focus, "core"];
  const picked: Exercise[] = [];
  const queues = new Map<string, Exercise[]>();
  for (let i = 0; picked.length < size + 3 && i < size * 6; i++) {
    const f = order[i % order.length];
    if (!queues.has(f)) queues.set(f, pool(f));
    const next = queues.get(f)!.shift();
    if (next) picked.push(next);
  }
  const trim = o.level === "beginner" ? 1 : 0;
  const items = picked.map((e) => {
    const item = defaultItem(e, o.goal);
    return { ...item, sets: Math.max(1, item.sets - trim) };
  });
  const spare = items.splice(size).filter((x) => x.reps < 300);
  return { title: FOCUS_LABEL[focus], focus, items: fitTo(items, MINUTES[o.length], spare) };
};

export const draftPlan = (o: DraftOptions): Plan => {
  const plan = emptyPlan();
  const days = DAYS.filter((d) => o.days.includes(d));
  const seen: Partial<Record<Focus, number>> = {};
  splitFor(days.length, o.goal, o.level).forEach((focus, i) => {
    const n = seen[focus] ?? 0;
    seen[focus] = n + 1;
    plan[days[i]] = draftDay(focus, o, n);
  });
  return plan;
};

/** Spread a number of sessions across the week with rest between them. */
export const spreadDays = (n: number): Day[] =>
  (({ 1: ["mon"], 2: ["mon", "thu"], 3: ["mon", "wed", "fri"], 4: ["mon", "tue", "thu", "fri"],
     5: ["mon", "tue", "wed", "fri", "sat"], 6: ["mon", "tue", "wed", "thu", "fri", "sat"] }) as Record<number, Day[]>)[n]
  ?? [...DAYS];

/** Working time plus rests, and a minute to move from one exercise to the next. */
export const estimateMinutes = (day: PlanDay) =>
  Math.max(1, Math.round(day.items.reduce((t, i) => {
    const work = getExercise(i.ex)?.mode === "time" ? i.reps : i.reps * 3.5;
    return t + i.sets * (work + i.rest);
  }, 0) / 60) + Math.max(0, day.items.length - 1));

const clamp = (v: unknown, lo: number, hi: number, fallback: number) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : fallback;
};

/** Accept a day from storage or from the coach, dropping anything that is not valid. */
export const cleanDay = (raw: any): PlanDay | null => {
  if (!raw || !Array.isArray(raw.items)) return null;
  const items = raw.items.slice(0, 15).flatMap((i: any): PlanItem[] => {
    const e = getExercise(String(i?.ex ?? ""));
    if (!e) return [];
    const d = defaultItem(e);
    return [{
      ex: e.id,
      sets: Math.round(clamp(i.sets, 1, 12, d.sets)),
      reps: Math.round(clamp(i.reps, 1, e.mode === "time" ? 14400 : 200, d.reps)),
      kg: e.weighted ? clamp(i.kg, 0, 500, d.kg) : 0,
      rest: Math.round(clamp(i.rest, 0, 600, d.rest)),
    }];
  });
  if (!items.length) return null;
  const focus: Focus = raw.focus in FOCUS_LABEL ? raw.focus : "full";
  // Earlier versions used gym shorthand as the default name.
  const title = raw.title === "Push" || raw.title === "Pull" ? FOCUS_LABEL[focus] : raw.title;
  return { title: String(title || FOCUS_LABEL[focus]).slice(0, 40), focus, items };
};

export const cleanPlan = (raw: any): Plan => {
  const plan = emptyPlan();
  for (const d of DAYS) plan[d] = cleanDay(raw?.[d]);
  return plan;
};
export const planDays = (plan: Plan) => DAYS.filter((d) => plan[d]);
