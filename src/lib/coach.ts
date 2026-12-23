import { auth } from "./firebase";
import { EXERCISES, exerciseName, FOCUS_LABEL, getExercise, type Focus } from "./exercises";
import { addDays, cleanDay, DAY_NAME, DAYS, dateKey, dayOf, planDays, type Day, type Plan, type PlanDay } from "./plan";
import { bmi, dailyNeeds, estimateCalories, formHistory, topFaults, isDone, missedDays, personalBests, suggestTarget, totals, weeklySeries, weekStreak, type Log } from "./progress";
import type { Profile } from "./store";

export interface CoachData { profile: Profile; plan: Plan; logs: Log[] }
type Part = { text?: string; thought?: boolean; functionCall?: { id?: string; name: string; args?: any }; functionResponse?: unknown };
export type Content = { role: "user" | "model"; parts: Part[] };
export type Change =
  | { kind: "plan"; day: Day; to: PlanDay | null }
  | { kind: "log"; log: Omit<Log, "id"> };

const amount = (ex: string, reps: number) => (getExercise(ex)?.mode === "time" ? `${reps}s` : `${reps}`);
const describeDay = (d: PlanDay) => `${d.title}: ${d.items.map((i) => `${i.ex} ${i.sets}x${amount(i.ex, i.reps)}${i.kg ? ` @${i.kg}kg` : ""}`).join(", ")}`;
const describeLog = (l: Log) => `${l.dateKey} ${l.title}, ${l.minutes} min, ${l.calories} kcal${l.sets.length ? `: ${l.sets.map((s) => `${s.ex} ${amount(s.ex, s.reps)}${s.kg ? `@${s.kg}kg` : ""}`).join(", ")}` : ""}`;

export const buildContext = ({ profile: p, plan, logs }: CoachData, now = new Date()) => {
  const all = totals(logs), week = weeklySeries(logs, 4, now), today = dayOf(now);
  const tomorrow = dayOf(addDays(now, 1)), planned = (d: Day) => (plan[d] ? `${plan[d]!.title}, a training day` : "rest day");
  return [
    `Today: ${DAY_NAME[today]} ${dateKey(now)}`,
    `Planned for today: ${planned(today)}${plan[today] ? (isDone(plan, logs, today, now) ? ". Already done this week" : ". Not done yet") : ""}`,
    `Planned for tomorrow, ${DAY_NAME[tomorrow]}: ${planned(tomorrow)}`,
    `Profile: ${JSON.stringify({ name: p.displayName?.split(" ")[0], age: p.age, gender: p.gender, height_cm: p.height, weight_kg: p.weight, goal: p.fitnessGoal, level: p.experienceLevel, equipment: p.equipment })}`,
    `BMI ${bmi(p.weight, p.height)?.toFixed(1) ?? "unknown"}, estimated daily energy need ${dailyNeeds(p, planDays(plan).length) ?? "unknown"} kcal`,
    `Body weight history: ${p.weights?.slice(-12).map((w) => `${w.d} ${w.kg}kg`).join(", ") || "none"}`,
    `Weekly plan:\n${DAYS.map((d) => `${d}${isDone(plan, logs, d, now) ? " (done this week)" : ""}: ${plan[d] ? describeDay(plan[d]!) : "rest"}`).join("\n")}`,
    `Missed this week: ${missedDays(plan, logs, now, p.planSince).join(", ") || "none"}`,
    `All time: ${all.workouts} workouts, ${all.minutes} min, ${all.calories} kcal burned, ${Math.round(all.volume)} kg lifted. Week streak: ${weekStreak(logs, planDays(plan).length, now)}`,
    `Last 4 weeks, oldest first: ${JSON.stringify(week)}`,
    `Personal bests: ${personalBests(logs).slice(0, 8).map((b) => `${b.ex} ${b.kg}kg x${b.reps} on ${b.dateKey}`).join(", ") || "none"}`,
    `Camera form scores, newest last: ${formHistory(logs).slice(0, 6).map((h) => `${h.ex} ${h.points.slice(-4).map((p) => `${p.score}%`).join(" ")}${topFaults(h.points.at(-1)!.form)[0] ? ` (main mistake: ${topFaults(h.points.at(-1)!.form)[0][0]})` : ""}`).join("; ") || "none"}`,
    `Recent sessions:\n${logs.slice(0, 6).map(describeLog).join("\n") || "none"}`,
    `Exercise ids: ${EXERCISES.map((e) => `${e.id} (${e.focus}, ${e.equipment}${e.mode === "time" ? ", timed" : ""})`).join("; ")}`,
  ].join("\n");
};

/** Turn a model's tool call into a change the user can approve, or an error for the model. */
export const parseChange = (name: string, a: any, d: CoachData, now = new Date()): Change | { error: string } => {
  if (name === "log_workout") {
    const minutes = Math.round(Number(a?.minutes));
    if (!(minutes >= 1 && minutes <= 600)) return { error: "minutes must be 1 to 600" };
    const key = a?.date ?? dateKey(now);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(key) || Number.isNaN(Date.parse(key)) || key > dateKey(now)) return { error: "date must be a past day or today" };
    const focus: Focus = a?.focus in FOCUS_LABEL ? a.focus : "full";
    return { kind: "log", log: { dateKey: key, title: String(a?.title || FOCUS_LABEL[focus]).slice(0, 40), focus, planDay: null, minutes, calories: estimateCalories(minutes, d.profile.weight, [], focus), sets: [] } };
  }
  if (!DAYS.includes(a?.day)) return { error: "unknown day" };
  if (name === "clear_plan_day") return { kind: "plan", day: a.day, to: null };
  const unknown = (a.items ?? []).map((i: any) => i?.ex).filter((id: string) => !getExercise(id));
  if (unknown.length) return { error: `unknown exercise ids: ${unknown.join(", ")}` };
  const to = cleanDay(a);
  return to ? { kind: "plan", day: a.day, to } : { error: "a training day needs at least one exercise" };
};

const readTool = (name: string, a: any, { logs }: CoachData) => {
  if (name === "get_history") {
    const from = dateKey(addDays(new Date(), -Math.min(400, Math.max(1, Number(a?.days) || 30))));
    const found = logs.filter((l) => l.dateKey >= from);
    return { ...totals(found), sessions: found.slice(0, 60).map(describeLog) };
  }
  const id = String(a?.exercise_id);
  if (!getExercise(id)) return { error: "unknown exercise id" };
  return {
    best: personalBests(logs).find((b) => b.ex === id) ?? null,
    sessions: logs.filter((l) => l.sets.some((s) => s.ex === id)).slice(0, 40)
      .map((l) => `${l.dateKey}: ${l.sets.filter((s) => s.ex === id).map((s) => `${amount(id, s.reps)}${s.kg ? `@${s.kg}kg` : ""}`).join(", ")}`),
  };
};

export class CoachError extends Error { constructor(message: string, public code?: string) { super(message); } }

export const askCoach = async (
  history: Content[], question: string, data: () => CoachData, approve: (c: Change) => Promise<boolean>,
): Promise<{ text: string; history: Content[] }> => {
  const contents: Content[] = [...history.slice(-30), { role: "user", parts: [{ text: question }] }];
  // A trimmed history must still open with a typed question, not half of a tool exchange.
  while (contents.length > 1 && !(contents[0].role === "user" && contents[0].parts[0].text)) contents.shift();

  for (let step = 0; step < 6; step++) {
    const token = await auth.currentUser?.getIdToken();
    const res = await fetch("/api/coach", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(token && { Authorization: `Bearer ${token}` }) },
      body: JSON.stringify({ contents, context: buildContext(data()) }),
    }).catch(() => { throw new CoachError("You appear to be offline.", "offline"); });
    const body = await res.json().catch(() => null);
    if (!res.ok || !body) throw new CoachError(body?.error ?? "The coach is not available.", body?.code ?? (res.status === 401 ? "auth" : "upstream"));

    const content: Content = body.content;
    contents.push(content);
    const calls = content.parts.flatMap((p) => (p.functionCall ? [p.functionCall] : []));
    if (!calls.length) return { text: content.parts.filter((p) => !p.thought).map((p) => p.text ?? "").join("").trim() || "I have no answer for that.", history: contents };

    const parts: Part[] = [];
    for (const c of calls) {
      let response: unknown;
      if (c.name.startsWith("get_")) response = readTool(c.name, c.args, data());
      else {
        const change = parseChange(c.name, c.args, data());
        response = "error" in change ? change : { result: (await approve(change)) ? "approved and saved" : "the user declined" };
      }
      parts.push({ functionResponse: { ...(c.id && { id: c.id }), name: c.name, response } });
    }
    contents.push({ role: "user", parts });
  }
  throw new CoachError("That took too many steps. Try asking for one thing at a time.");
};

/** Answers common questions straight from the data when the AI service cannot be reached. */
export const localAnswer = (q: string, { profile, plan, logs }: CoachData, now = new Date()): string => {
  const t = q.toLowerCase(), all = totals(logs);
  const [prev, week] = weeklySeries(logs, 2, now);
  if (/plan|today|next|tomorrow/.test(t)) {
    const day = /tomorrow/.test(t) ? dayOf(addDays(now, 1)) : dayOf(now);
    const p = plan[day];
    return p ? `${DAY_NAME[day]} is ${p.title}:\n${p.items.map((i) => { const x = suggestTarget(i, logs); return `- ${exerciseName(i.ex)}, ${i.sets} x ${amount(i.ex, x.reps)}${x.kg ? ` at ${x.kg} kg` : ""}`; }).join("\n")}` : `${DAY_NAME[day]} is a rest day.`;
  }
  if (/calor|burn|kcal/.test(t)) return `You burned about ${week.calories} kcal in training this week and ${prev.calories} last week. All time: ${all.calories}.`;
  if (/streak/.test(t)) return `Your streak is ${weekStreak(logs, planDays(plan).length, now)} weeks at your planned number of sessions.`;
  if (/best|record|strong|\bpr\b/.test(t)) {
    const b = personalBests(logs).slice(0, 5);
    return b.length ? `Your best sets:\n${b.map((x) => `- ${exerciseName(x.ex)}, ${x.kg} kg for ${x.reps}`).join("\n")}` : "No weighted sets logged yet.";
  }
  if (/last|recent|history|done/.test(t)) return logs[0] ? `Your last session was ${logs[0].title} on ${logs[0].dateKey}: ${logs[0].minutes} minutes, about ${logs[0].calories} kcal.` : "You have not logged a workout yet.";
  if (/weigh|bmi/.test(t)) return profile.weight ? `You are listed at ${profile.weight} kg${bmi(profile.weight, profile.height) ? `, a BMI of ${bmi(profile.weight, profile.height)!.toFixed(1)}` : ""}.` : "Your weight is not in your profile yet.";
  return `This week: ${week.workouts} workouts, ${week.minutes} minutes, about ${week.calories} kcal. I can answer questions about today's plan, calories, streaks, bests and recent sessions while the AI is unavailable.`;
};
