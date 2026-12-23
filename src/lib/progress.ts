import { getExercise, type Focus } from "./exercises";
import { score, type SetForm } from "./form";
import { addDays, DAYS, dateKey, dayOf, planDays, startOfWeek, type Day, type Plan, type PlanItem } from "./plan";

export interface LoggedSet { ex: string; reps: number; kg: number; at?: number; /** What the camera saw, when it was on. */ form?: SetForm }
/** A set as it is stored: no timestamps, and no empty fields. */
export const storedSet = ({ ex, reps, kg, form }: LoggedSet): LoggedSet => ({ ex, reps, kg, ...(form && { form }) });
export interface Log {
  id: string;
  dateKey: string;
  title: string;
  focus: Focus;
  /** The plan day this session fulfils, which can differ from the day it was done. */
  planDay: Day | null;
  minutes: number;
  calories: number;
  sets: LoggedSet[];
}

const midpoint = (v: unknown): number => {
  if (typeof v === "number") return Number.isFinite(v) ? v : 0;
  const n = String(v ?? "").match(/\d+(\.\d+)?/g)?.slice(0, 2).map(Number) ?? [];
  return n.length ? Math.round(n.reduce((a, b) => a + b, 0) / n.length) : 0;
};

/** Read any stored session, including the text durations older versions saved. */
export const normalizeLog = (id: string, raw: any): Log => {
  const key = /^\d{4}-\d{2}-\d{2}/.exec(String(raw?.dateKey ?? id))?.[0] ?? dateKey(new Date(0));
  return {
    id,
    dateKey: key,
    title: String(raw?.title ?? raw?.workoutType ?? "Workout"),
    focus: raw?.focus ?? "full",
    planDay: DAYS.includes(raw?.planDay) ? raw.planDay : null,
    minutes: raw?.minutes ?? midpoint(raw?.duration),
    calories: midpoint(raw?.calories),
    sets: Array.isArray(raw?.sets) ? raw.sets.map((s: any) => storedSet({ ex: String(s.ex), reps: Number(s.reps) || 0, kg: Number(s.kg) || 0, form: s.form && { good: Number(s.form.good) || 0, total: Number(s.form.total) || 0, faults: s.form.faults ?? {} } })) : [],
  };
};

const FOCUS_MET: Record<Focus, number> = { push: 5, pull: 5, legs: 5.5, full: 5.5, cardio: 7.5, core: 3.5 };

/** Estimated energy use: MET x 3.5 x body weight / 200, per minute. */
export const estimateCalories = (minutes: number, bodyKg: number | null | undefined, sets: LoggedSet[], focus: Focus) => {
  const mets = sets.map((s) => getExercise(s.ex)?.met).filter((m): m is number => !!m);
  const met = mets.length ? mets.reduce((a, b) => a + b, 0) / mets.length : FOCUS_MET[focus];
  return Math.round((minutes * met * 3.5 * (bodyKg || 70)) / 200);
};

/** Time spent training, ignoring any gap over ten minutes such as a phone call. */
export const activeMinutes = (start: number, stamps: number[]) => {
  let prev = start, total = 0;
  for (const t of [...stamps].sort((a, b) => a - b)) {
    total += Math.min(Math.max(0, t - prev), 600_000);
    prev = t;
  }
  return Math.max(1, Math.round(total / 60_000));
};

export interface Target { kg: number; reps: number; note: string | null }

/** Double progression: move up after a full success, back off after two misses. */
export const suggestTarget = (item: PlanItem, logs: Log[]): Target => {
  const e = getExercise(item.ex);
  const past = [...logs].sort((a, b) => b.dateKey.localeCompare(a.dateKey) || b.id.localeCompare(a.id))
    .map((l) => l.sets.filter((s) => s.ex === item.ex)).filter((s) => s.length);
  const last = past[0];
  if (!e || !last) return { kg: item.kg, reps: item.reps, note: null };
  const top = (s: LoggedSet[]) => Math.max(...s.map((x) => x.kg));
  const low = (s: LoggedSet[]) => Math.min(...s.map((x) => x.reps));

  if (!e.weighted) {
    const best = low(last);
    if (last.length < item.sets || best < item.reps) return { kg: 0, reps: item.reps, note: null };
    if (e.id === "run" || e.id === "brisk-walk" || e.id === "cycle" || e.id === "row-erg")
      return { kg: 0, reps: best + 60, note: "One minute more than last time" };
    return e.mode === "time"
      ? { kg: 0, reps: best + 5, note: "5 seconds more than last time" }
      : { kg: 0, reps: best + 1, note: "One more rep than last time" };
  }
  const hit = (s: LoggedSet[]) => s.length >= item.sets && low(s) >= item.reps;
  const kg = top(last);
  if (hit(last)) {
    const step = e.equipment === "dumbbell" ? 1 : e.focus === "legs" ? 5 : 2.5;
    return { kg: kg + step, reps: item.reps, note: `Up ${step} kg: you hit every rep last time` };
  }
  if (past[1] && !hit(past[1]) && top(past[1]) >= kg) {
    const step = e.equipment === "dumbbell" ? 1 : 2.5;
    const eased = Math.max(0, Math.floor((kg * 0.9) / step) * step);
    return { kg: eased, reps: item.reps, note: "Eased 10% after two hard sessions" };
  }
  return { kg, reps: item.reps, note: "Same weight: finish every rep to move up" };
};

export const isDone = (plan: Plan, logs: Log[], day: Day, now = new Date()) => {
  const from = dateKey(startOfWeek(now)), to = dateKey(addDays(startOfWeek(now), 6));
  return !!plan[day] && logs.some((l) => l.dateKey >= from && l.dateKey <= to && l.planDay === day);
};

/** Sessions planned earlier this week and not done. Days before the plan existed (since, a date key) do not count. */
export const missedDays = (plan: Plan, logs: Log[], now = new Date(), since = ""): Day[] =>
  planDays(plan).filter((d) => {
    const i = DAYS.indexOf(d);
    return i < DAYS.indexOf(dayOf(now)) && dateKey(addDays(startOfWeek(now), i)) >= since && !isDone(plan, logs, d, now);
  });

const sum = (logs: Log[], k: "minutes" | "calories") => logs.reduce((t, l) => t + l[k], 0);
export const volume = (logs: Log[]) => logs.reduce((t, l) => t + l.sets.reduce((v, s) => v + s.kg * s.reps, 0), 0);

export interface WeekPoint { start: string; workouts: number; minutes: number; calories: number; volume: number }
export const weeklySeries = (logs: Log[], weeks: number, now = new Date()): WeekPoint[] =>
  Array.from({ length: weeks }, (_, i) => {
    const start = addDays(startOfWeek(now), -7 * (weeks - 1 - i));
    const from = dateKey(start), to = dateKey(addDays(start, 6));
    const w = logs.filter((l) => l.dateKey >= from && l.dateKey <= to);
    return { start: from, workouts: w.length, minutes: sum(w, "minutes"), calories: sum(w, "calories"), volume: volume(w) };
  });

/** Weeks in a row that reached the target. The current week never breaks a streak while it is still running. */
export const weekStreak = (logs: Log[], target: number, now = new Date()) => {
  const need = Math.max(1, target);
  const count = (offset: number) => {
    const start = addDays(startOfWeek(now), -7 * offset);
    const from = dateKey(start), to = dateKey(addDays(start, 6));
    return logs.filter((l) => l.dateKey >= from && l.dateKey <= to).length;
  };
  let streak = count(0) >= need ? 1 : 0;
  for (let i = 1; i < 520 && count(i) >= need; i++) streak++;
  return streak;
};

export interface Best { ex: string; kg: number; reps: number; dateKey: string; oneRep: number }
/** Best estimated one-rep max per weighted exercise (Epley). Sets above 12 reps are too long to estimate from. */
export const personalBests = (logs: Log[]): Best[] => {
  const best = new Map<string, Best>();
  for (const l of [...logs].sort((a, b) => a.dateKey.localeCompare(b.dateKey)))
    for (const s of l.sets) {
      if (s.kg <= 0 || s.reps < 1 || s.reps > 12) continue;
      const oneRep = s.reps === 1 ? s.kg : s.kg * (1 + s.reps / 30);
      if (oneRep > (best.get(s.ex)?.oneRep ?? 0)) best.set(s.ex, { ex: s.ex, kg: s.kg, reps: s.reps, dateKey: l.dateKey, oneRep });
    }
  return [...best.values()].sort((a, b) => b.oneRep - a.oneRep);
};

export const totals = (logs: Log[]) => ({
  workouts: logs.length, minutes: sum(logs, "minutes"), calories: sum(logs, "calories"), volume: volume(logs),
});

export const bmi = (kg?: number | null, cm?: number | null) => (kg && cm ? kg / (cm / 100) ** 2 : null);

/** Daily energy needs: Mifflin-St Jeor, scaled by training days. */
export const dailyNeeds = (p: { weight?: number | null; height?: number | null; age?: number | null; gender?: string | null }, days: number) => {
  if (!p.weight || !p.height || !p.age) return null;
  const offset = p.gender === "male" ? 5 : p.gender === "female" ? -161 : -78;
  const factor = days >= 6 ? 1.725 : days >= 3 ? 1.55 : days >= 1 ? 1.375 : 1.2;
  return Math.round((10 * p.weight + 6.25 * p.height - 5 * p.age + offset) * factor);
};

/** Adds up what the camera saw over several sets. */
export const mergeForm = (sets: LoggedSet[]): SetForm | null => {
  const seen = sets.flatMap((s) => (s.form?.total ? [s.form] : []));
  if (!seen.length) return null;
  const faults: Record<string, number> = {};
  seen.forEach((f) => Object.entries(f.faults).forEach(([k, n]) => (faults[k] = (faults[k] ?? 0) + n)));
  return { good: seen.reduce((t, f) => t + f.good, 0), total: seen.reduce((t, f) => t + f.total, 0), faults };
};
export const topFaults = (f: SetForm) => Object.entries(f.faults).sort((a, b) => b[1] - a[1]);

export interface FormPoint { dateKey: string; score: number; form: SetForm }
/** Form score by session for each exercise the camera has checked, oldest first. Most practised exercise first. */
export const formHistory = (logs: Log[]): { ex: string; points: FormPoint[] }[] => {
  const by = new Map<string, FormPoint[]>();
  [...logs].sort((a, b) => a.dateKey.localeCompare(b.dateKey) || a.id.localeCompare(b.id)).forEach((l) =>
    [...new Set(l.sets.map((s) => s.ex))].forEach((ex) => {
      const form = mergeForm(l.sets.filter((s) => s.ex === ex));
      if (form) by.set(ex, [...(by.get(ex) ?? []), { dateKey: l.dateKey, score: score(form), form }]);
    }));
  return [...by].map(([ex, points]) => ({ ex, points })).sort((a, b) => b.points.length - a.points.length);
};
