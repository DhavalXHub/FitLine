import { getExercise } from "./exercises";
import { CHECKS } from "./form";
import { addDays, DAYS, dateKey, dayOf, draftPlan, startOfWeek } from "./plan";
import { estimateCalories, type Log } from "./progress";

/** Sample data for trying the app without an account. The interface labels it as sample data. */
export const demoState = (now = new Date()) => {
  const plan = draftPlan({ days: ["mon", "tue", "thu", "fri"], goal: "build-muscle", level: "intermediate", equipment: "gym", length: "classic" });
  const logs: Log[] = [];
  const weeks = 7;
  for (let w = weeks; w >= 0; w--)
    DAYS.forEach((day, i) => {
      const date = addDays(startOfWeek(now), -7 * w + i);
      const p = plan[day];
      // Leave gaps so missed sessions, streaks and today's workout all have something to show.
      if (!p || (w === 0 && i >= DAYS.indexOf(dayOf(now))) || (w === 5 && day === "fri") || (w === 0 && day === "mon" && i < DAYS.indexOf(dayOf(now)) - 1)) return;
      const up = weeks - w;
      const sets = p.items.flatMap((it) => Array.from({ length: it.sets }, (_, s) => ({
        ex: it.ex,
        kg: getExercise(it.ex)?.weighted ? it.kg * 1.5 + up * 2.5 : 0,
        reps: it.reps - (s === it.sets - 1 && (up + i) % 3 === 0 ? 2 : 0),
        ...(CHECKS[it.ex]?.rep && { form: { good: Math.min(it.reps, 5 + Math.round(up * 0.6) + ((s + i) % 2)), total: it.reps, faults: up < 6 ? { [CHECKS[it.ex].rep!.short]: 2, [CHECKS[it.ex].rules[0].say]: 1 } : { [CHECKS[it.ex].rep!.short]: 1 } } }),
      })));
      const minutes = 38 + ((up * 5 + i * 3) % 14);
      logs.push({ id: `${dateKey(date)}_demo`, dateKey: dateKey(date), title: p.title, focus: p.focus, planDay: day, minutes, calories: estimateCalories(minutes, 74, sets, p.focus), sets });
    });
  return {
    sample: true,
    profile: {
      displayName: "Sample athlete", age: 27, gender: "other" as const, height: 174, weight: 74, fitnessGoal: "build-muscle" as const,
      experienceLevel: "intermediate" as const, preferredWorkoutTime: "classic" as const, workoutDays: 4, equipment: "gym" as const, plan,
      weights: Array.from({ length: 8 }, (_, i) => ({ d: dateKey(addDays(now, -7 * (7 - i))), kg: [75.6, 75.3, 75.4, 74.9, 74.7, 74.8, 74.3, 74][i] })),
    },
    logs,
  };
};
