import { cleanDay, DAYS, type Day, type PlanDay } from "./plan";
import type { LoggedSet, Target } from "./progress";

/** Workouts that were started and not finished yet, one for each day of the plan. */
export interface Saved { day: Day; date: string; plan: PlanDay; targets: Target[]; start: number; at: number; sets: LoggedSet[]; restUntil: number }

const key = (day: Day) => `fitline:session:${day}`;
/** Long enough to come back to later in the day, or to train past midnight. */
const KEEP = 14 * 3600_000;
const last = (s: Saved) => s.sets.at(-1)?.at ?? s.start;

export const readSaved = (day: Day, now = Date.now()): Saved | null => {
  try {
    const s = JSON.parse(localStorage.getItem(key(day)) ?? "null") as Saved | null;
    if (!s || s.day !== day || !cleanDay(s.plan) || !Array.isArray(s.sets) || !Array.isArray(s.targets) || s.targets.length !== s.plan.items.length || !s.plan.items[s.at]) return null;
    return now - last(s) < KEEP ? s : null;
  } catch { return null; }
};
export const writeSaved = (s: Saved) => localStorage.setItem(key(s.day), JSON.stringify(s));
export const clearSaved = (day: Day) => localStorage.removeItem(key(day));
export const clearAllSaved = () => { DAYS.forEach(clearSaved); localStorage.removeItem("fitline:session"); };
/** Most recent first. */
export const openSessions = (): Saved[] => DAYS.flatMap((d) => readSaved(d) ?? []).filter((s) => s.sets.length).sort((a, b) => last(b) - last(a));
