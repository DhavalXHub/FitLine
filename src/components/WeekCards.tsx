import { Check } from "lucide-react";
import { DAY_NAME, DAYS, dayOf, estimateMinutes, type Day, type Plan } from "@/lib/plan";
import { isDone, missedDays, type Log } from "@/lib/progress";
import FocusIcon from "./FocusIcon";

/** Seven days, one card each: a row on desktop, a list on a phone. */
export default function WeekCards({ plan, logs, since, selected, onSelect }: { plan: Plan; logs: Log[]; since?: string; selected?: Day; onSelect: (d: Day) => void }) {
  const today = dayOf(new Date()), missed = missedDays(plan, logs, new Date(), since);
  return (
    <div className="grid gap-px overflow-hidden rounded-[var(--r)] bg-line lg:grid-cols-7" role="group" aria-label="Your week">
      {DAYS.map((d) => {
        const p = plan[d], done = isDone(plan, logs, d);
        const state = done ? "Done" : missed.includes(d) ? "Missed" : d === today ? "Today" : "";
        return (
          <button key={d} type="button" className={`day ${p ? "" : "rest"} ${done ? "done" : ""} ${d === today ? "today" : ""}`} aria-pressed={selected ? selected === d : undefined} onClick={() => onSelect(d)}>
            {p ? <FocusIcon focus={p.focus} /> : <span className="badge" aria-hidden />}
            <span className="min-w-0 flex-1 lg:flex-none">
              <span className="quiet small block">{DAY_NAME[d]}</span>
              <span className="block font-medium leading-snug">{p ? p.title : "Rest"}</span>
              {p && <span className="quiet small mt-1 block">{estimateMinutes(p)} min</span>}
            </span>
            {state && <span className="state small flex items-center gap-1 font-medium">{done && <Check size={15} aria-hidden />}{state}</span>}
          </button>
        );
      })}
    </div>
  );
}
