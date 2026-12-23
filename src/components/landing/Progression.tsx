import { useState } from "react";
import { Check, RotateCcw, X } from "lucide-react";
import type { PlanItem } from "@/lib/plan";
import { suggestTarget, type Log } from "@/lib/progress";

const ITEM: PlanItem = { ex: "bench-press", sets: 3, reps: 10, kg: 40, rest: 90 };
const session = (n: number, kg: number, hit: boolean): Log => {
  const dateKey = `2026-01-${String(n + 1).padStart(2, "0")}`;
  return { id: dateKey, dateKey, title: "", focus: "push", planDay: null, minutes: 30, calories: 0, sets: [10, 10, hit ? 10 : 7].map((reps) => ({ ex: ITEM.ex, reps, kg })) };
};
const play = (results: boolean[]) => results.reduce<Log[]>((logs, hit, i) => [...logs, session(i, suggestTarget(ITEM, logs).kg, hit)], []);
const START = [true, true, false, true];
const MAX = 12;

/** Runs the app's own progression rule on sessions the visitor makes up. */
export default function Progression() {
  const [results, setResults] = useState(START);
  const logs = play(results), next = suggestTarget(ITEM, logs), full = results.length >= MAX;
  const bars = [...logs.map((l, i) => ({ kg: l.sets[0].kg, hit: results[i] })), { kg: next.kg, hit: null }];
  const top = Math.max(60, ...bars.map((b) => b.kg));
  return (
    <div className="grid items-end gap-10 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
      <div>
        <p className="text-lg">Bench press, next session</p>
        <p className="mt-1 whitespace-nowrap text-[clamp(3.5rem,8vw,5.5rem)] font-medium leading-none tracking-[-0.05em] text-brand">{next.kg} kg</p>
        <p className="mt-3 min-h-[3.2em] text-lg" aria-live="polite">{next.note}</p>
        <p className="mb-3 mt-4 font-medium">How did that session go?</p>
        <div className="flex flex-wrap gap-3">
          <button className="btn btn-main" disabled={full} onClick={() => setResults([...results, true])}><Check aria-hidden />Hit every rep</button>
          <button className="btn" disabled={full} onClick={() => setResults([...results, false])}><X aria-hidden />Missed some</button>
          <button className="btn btn-icon" aria-label="Start again" onClick={() => setResults(START)}><RotateCcw aria-hidden /></button>
        </div>
      </div>
      <div className="flex h-[300px] items-end gap-1.5 sm:gap-2.5" role="img" aria-label={`Weight each session: ${bars.map((b) => `${b.kg} kg`).join(", ")}`}>
        {bars.map((b, i) => (
          <div key={i} className="flex h-full min-w-0 max-w-[72px] flex-1 flex-col justify-end text-center">
            <span className="small mb-1">{b.kg}</span>
            <span className={`block rounded-t-[2px] transition-[height] duration-300 ${b.hit === null ? "border border-b-0 border-dashed border-brand" : b.hit ? "bg-brand" : "bg-raised"}`} style={{ height: `${(b.kg / top) * 78}%` }} />
            <span className="mt-2 grid h-5 place-items-center">{b.hit === null ? <span className="small">Next</span> : b.hit ? <Check size={16} /> : <X size={16} />}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
