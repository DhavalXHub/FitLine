import { ArrowRight, Check } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import ExerciseSheet from "@/components/ExerciseSheet";
import Guide from "@/components/Guide";
import { Thumb } from "@/components/Video";
import WeekCards from "@/components/WeekCards";
import { exerciseName } from "@/lib/exercises";
import { amount, duration, num } from "@/lib/format";
import { DAY_NAME, DAYS, dayOf, estimateMinutes, planDays } from "@/lib/plan";
import { isDone, missedDays, suggestTarget, weeklySeries, weekStreak } from "@/lib/progress";
import { openSessions } from "@/lib/saved";
import { useStore } from "@/lib/store";

export default function Today() {
  const { plan, logs, profile, demo } = useStore();
  const go = useNavigate();
  const [open, setOpen] = useState<string | null>(null);
  const today = dayOf(new Date());
  const session = plan[today], done = isDone(plan, logs, today), missed = missedDays(plan, logs, new Date(), profile.planSince);
  const [prev, week] = weeklySeries(logs, 2);
  const target = planDays(plan).length, streak = weekStreak(logs, target);
  const next = [...DAYS, ...DAYS].slice(DAYS.indexOf(today) + 1).find((d) => plan[d]);
  const name = !demo && profile.displayName?.split(" ")[0];
  const catchUp = !done && missed.length > 0 && missed[0];
  const [unfinished] = useState(openSessions);
  const resume = unfinished.find((s) => s.day === today), other = unfinished.find((s) => s.day !== today);
  const lead = session ?? (next ? plan[next] : null);

  return (
    <div className="grid gap-16">
      <div>
        <section className="grid gap-px overflow-hidden rounded-[var(--r)] bg-line md:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
          <div className="panel !rounded-none flex min-h-[380px] flex-col justify-between gap-10">
            <p className="quiet text-lg">{name ? `${name}, it is ${DAY_NAME[today]}` : DAY_NAME[today]}</p>
            <div>
              <h1>{session ? session.title : "Rest day"}</h1>
              <p className="quiet mt-4 text-lg">{session ? `${done ? "Finished today. " : ""}${estimateMinutes(session)} minutes, ${session.items.length} exercises` : next ? `Next is ${plan[next]!.title} on ${DAY_NAME[next]}.` : "Your plan is empty. Add your first workout."}</p>
              <div className="mt-8 flex flex-wrap gap-3">
                {session ? <Link className="btn btn-big btn-main" to={`/workout-session?day=${today}`}>{resume ? "Continue workout" : done ? "Do it again" : "Start workout"}{done && !resume ? <Check aria-hidden /> : <ArrowRight aria-hidden />}</Link>
                  : <Link className="btn btn-big btn-main" to={`/week?day=${today}`}>{next ? "Add a workout today" : "Make my plan"}</Link>}
                {session && <Link className="btn btn-big" to={`/week?day=${today}`}>Edit</Link>}
              </div>
            </div>
          </div>
          {lead && <Guide id={lead.items[0].ex} className="min-h-[340px] bg-paper" />}
        </section>
        {other && (
          <div className="notice mt-3 flex flex-wrap items-center justify-between gap-4">
            <p>You started {other.plan.title} and did {other.sets.length} of {other.plan.items.reduce((t, i) => t + i.sets, 0)} sets.</p>
            <Link className="btn" to={`/workout-session?day=${other.day}`}>Continue it</Link>
          </div>
        )}
        {catchUp && catchUp !== other?.day && (
          <div className="notice mt-3 flex flex-wrap items-center justify-between gap-4">
            <p>You missed {plan[catchUp]!.title} on {DAY_NAME[catchUp]}. You can still do it.</p>
            <Link className="btn" to={`/workout-session?day=${catchUp}`}>Catch up now</Link>
          </div>
        )}
      </div>

      <section aria-labelledby="week">
        <div className="mb-6 flex items-end justify-between gap-4"><h2 id="week">This week</h2><Link className="link" to="/week">Edit my plan</Link></div>
        <WeekCards plan={plan} logs={logs} since={profile.planSince} onSelect={(d) => go(`/week?day=${d}`)} />
      </section>

      <dl className="stats grid grid-cols-2 lg:grid-cols-4">
        {([
          ["Workouts this week", target ? `${week.workouts} of ${target}` : `${week.workouts}`, `${prev.workouts} last week`],
          ["Calories burned", num(week.calories), `${num(prev.calories)} last week`],
          ["Time exercising", duration(week.minutes), `${duration(prev.minutes)} last week`],
          ["Streak", `${streak} ${streak === 1 ? "week" : "weeks"}`, "finishing every workout"],
        ] as const).map(([k, v, sub]) => <div key={k}><dt>{k}<span className="small block">{sub}</span></dt><dd>{v}</dd></div>)}
      </dl>

      {session && (
        <section aria-labelledby="ex">
          <h2 id="ex">Today’s exercises</h2>
          <details className="mb-6 mt-2"><summary className="link inline-block py-1">What do sets and reps mean?</summary><p className="quiet mt-1 max-w-[60ch]">A rep is one full movement, like one squat. A set is a group of reps before you rest. “3 sets of 10 reps” means 10 squats, rest, and do that three times.</p></details>
          <ul className="rows">
            {session.items.map((i) => { const t = suggestTarget(i, logs); return (
              <li key={i.ex}>
                <button className="group flex w-full items-center gap-5 py-4 text-left" onClick={() => setOpen(i.ex)}>
                  <span className="w-28 shrink-0 overflow-hidden sm:w-36"><Thumb id={i.ex} className="w-full" /></span>
                  <span className="min-w-0 flex-1"><strong className="block text-lg">{exerciseName(i.ex)}</strong>{t.note && <span className="small block text-brand">{t.note}</span>}<span className="quiet sm:hidden">{i.sets} × {amount(i.ex, t.reps)}{t.kg > 0 && `, ${t.kg} kg`}</span></span>
                  <span className="hidden shrink-0 text-right sm:block">{i.sets} × {amount(i.ex, t.reps)}{t.kg > 0 && <span className="quiet block">{t.kg} kg</span>}</span>
                </button>
              </li>
            ); })}
          </ul>
        </section>
      )}
      <ExerciseSheet id={open} onClose={() => setOpen(null)} />
    </div>
  );
}
