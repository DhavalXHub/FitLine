import { useState, type CSSProperties } from "react";
import { Trash2 } from "lucide-react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { exerciseName } from "@/lib/exercises";
import { amount, duration, niceDate, num } from "@/lib/format";
import { addDays, DAY_NAME, DAYS, dateKey, startOfWeek } from "@/lib/plan";
import { personalBests, totals, weeklySeries, type Log, type WeekPoint } from "@/lib/progress";
import FocusIcon from "@/components/FocusIcon";
import FormHistory from "@/components/FormHistory";
import { useStore } from "@/lib/store";

const MEASURES: { key: Exclude<keyof WeekPoint, "start">; label: string; unit: string }[] = [
  { key: "calories", label: "Calories burned", unit: "kcal" }, { key: "minutes", label: "Minutes", unit: "min" }, { key: "volume", label: "Weight lifted", unit: "kg" }, { key: "workouts", label: "Workouts", unit: "" },
];

function WeeklyChart({ logs }: { logs: Log[] }) {
  const [m, setM] = useState(MEASURES[0]);
  const [on, setOn] = useState<number | null>(null);
  const data = weeklySeries(logs, 12);
  const max = Math.max(1, ...data.map((d) => d[m.key]));
  const shown = on ?? data.length - 1;
  const short = (k: string) => new Date(`${k}T12:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
  return (
    <figure>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
        <figcaption>
          <h2>{m.label} by week</h2>
          <p className="mt-1" aria-live="polite"><strong>{num(data[shown][m.key])} {m.unit}</strong> <span className="quiet">in the week of {short(data[shown].start)}</span></p>
        </figcaption>
        <label className="field small">Show
          <select className="input" value={m.key} onChange={(e) => setM(MEASURES.find((x) => x.key === e.target.value)!)}>{MEASURES.map((x) => <option key={x.key} value={x.key}>{x.label}</option>)}</select>
        </label>
      </div>
      <div className="grid h-[220px] grid-cols-12 border-b border-line" onMouseLeave={() => setOn(null)}>
        {data.map((d, i) => (
          <button key={d.start} className="flex h-full items-end justify-center px-[1px]" onMouseEnter={() => setOn(i)} onFocus={() => setOn(i)} onBlur={() => setOn(null)} onClick={() => setOn(i)} aria-label={`Week of ${short(d.start)}: ${num(d[m.key])} ${m.unit}`}>
            <span className="block w-full max-w-[24px] rounded-t-[2px]" style={{ height: `${(d[m.key] / max) * 100}%`, background: i === shown ? "var(--brand)" : "var(--line-strong)" }} />
          </button>
        ))}
      </div>
      <div className="quiet small mt-2 flex justify-between"><span>{short(data[0].start)}</span><span>This week</span></div>
      <details className="mt-3"><summary className="link inline-block py-2">Show as a table</summary>
        <table className="mt-2 w-full text-left"><thead><tr><th>Week of</th>{MEASURES.map((x) => <th key={x.key} className="text-right">{x.label}</th>)}</tr></thead>
          <tbody>{[...data].reverse().map((d) => <tr key={d.start} className="border-t border-line"><td className="py-1.5">{short(d.start)}</td>{MEASURES.map((x) => <td key={x.key} className="text-right">{num(d[x.key])}</td>)}</tr>)}</tbody>
        </table>
      </details>
    </figure>
  );
}

function Calendar({ logs }: { logs: Log[] }) {
  const start = addDays(startOfWeek(new Date()), -11 * 7), today = dateKey(new Date());
  const byDay = new Map<string, Log>();
  logs.forEach((l) => byDay.set(l.dateKey, l));
  return (
    <section aria-labelledby="cal">
      <h2 id="cal" className="mb-5">Last 12 weeks</h2>
      <div className="grid gap-1" role="img" aria-label={`${[...byDay.keys()].filter((k) => k >= dateKey(start)).length} training days in the last 12 weeks`}>
        {DAYS.map((d, r) => (
          <div key={d} className="grid grid-cols-[2.5rem_repeat(12,minmax(0,1fr))] items-center gap-1">
            <span className="quiet small">{DAY_NAME[d].slice(0, 3)}</span>
            {Array.from({ length: 12 }, (_, w) => {
              const key = dateKey(addDays(start, w * 7 + r)), l = byDay.get(key);
              return <span key={w} title={l ? `${niceDate(key)}: ${l.title}` : niceDate(key)} className="h-6 rounded-[2px]"
                style={(key > today ? {} : l ? { background: "var(--brand)" } : { background: "var(--paper)" }) as CSSProperties} />;
            })}
          </div>
        ))}
      </div>
    </section>
  );
}

function Weight() {
  const { profile, saveProfile } = useStore();
  const [kg, setKg] = useState("");
  const list = [...(profile.weights ?? [])].sort((a, b) => a.d.localeCompare(b.d));
  const first = list[0], last = list.at(-1);
  const change = first && last ? last.kg - first.kg : 0;
  return (
    <section aria-labelledby="bw">
      <h2 id="bw" className="mb-5">Body weight</h2>
      {last ? <p className="mb-5"><span className="figure">{last.kg} kg</span>{list.length > 1 && <span className="mt-2 block">{change === 0 ? "No change" : `${Math.abs(change).toFixed(1)} kg ${change < 0 ? "lighter" : "heavier"}`} since {niceDate(first.d)}</span>}</p> : <p className="mb-5">Add your weight to follow it over time.</p>}
      <form className="flex items-end gap-3" onSubmit={(e) => {
        e.preventDefault();
        const d = dateKey(new Date()), v = Math.round(Number(kg) * 10) / 10;
        saveProfile({ weight: v, weights: [...list.filter((x) => x.d !== d), { d, kg: v }].slice(-300) });
        setKg(""); toast.success("Weight saved");
      }}>
        <label className="field flex-1">Today's weight, kg<input className="input" type="number" inputMode="decimal" step="0.1" min={25} max={350} required value={kg} onChange={(e) => setKg(e.target.value)} /></label>
        <button className="btn">Save</button>
      </form>
      {list.length > 1 && <ul className="rows mt-5">{list.slice(-5).reverse().map((w) => <li key={w.d} className="flex justify-between py-2"><span>{niceDate(w.d)}</span><span>{w.kg} kg</span></li>)}</ul>}
    </section>
  );
}

export default function Progress() {
  const { logs, addLog, removeLog } = useStore();
  const [count, setCount] = useState(10);
  const all = totals(logs), bests = personalBests(logs);
  if (!logs.length) return (
    <div className="grid justify-items-start gap-5">
      <h1>Your progress</h1><p className="text-lg">Finish your first workout and your calories, records and history appear here.</p>
      <Link className="btn btn-main btn-big" to="/dashboard">Go to today</Link><div className="mt-8 w-full max-w-[420px]"><Weight /></div>
    </div>
  );
  return (
    <div className="grid gap-20">
      <div>
        <h1>Your progress</h1>
        <dl className="stats mt-10 grid grid-cols-2 lg:grid-cols-4">
          {[["Total weight lifted", `${num(all.volume)} kg`], ["Workouts done", num(all.workouts)], ["Hours of exercise", (all.minutes / 60).toFixed(1)], ["Calories burned", num(all.calories)]].map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
        </dl>
      </div>
      <FormHistory logs={logs} />
      <WeeklyChart logs={logs} />
      <div className="grid gap-14 md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]"><Calendar logs={logs} /><Weight /></div>
      <section aria-labelledby="best">
        <h2 id="best" className="mb-5">Personal bests</h2>
        {bests.length ? (
          <table className="w-full text-left">
            <thead className="quiet"><tr><th className="py-2 font-normal">Exercise</th><th className="font-normal">Best set</th><th className="hidden font-normal sm:table-cell">Date</th><th className="text-right font-normal">Could lift once</th></tr></thead>
            <tbody>{bests.map((b) => <tr key={b.ex} className="border-t border-line"><td className="py-3 font-semibold">{exerciseName(b.ex)}</td><td>{b.kg} kg × {b.reps}</td><td className="hidden sm:table-cell">{niceDate(b.dateKey)}</td><td className="text-right">{num(b.oneRep)} kg</td></tr>)}</tbody>
          </table>
        ) : <p>Log a weighted set of 12 reps or fewer to set your first best.</p>}
      </section>
      <section aria-labelledby="hist">
        <h2 id="hist" className="mb-5">Past workouts</h2>
        <ul className="rows">
          {logs.slice(0, count).map((l) => (
            <li key={l.id} className="flex items-start gap-3 py-3">
              <FocusIcon focus={l.focus} small />
              <details className="min-w-0 flex-1">
                <summary className="cursor-pointer"><strong>{l.title}</strong>, {niceDate(l.dateKey)} <span className="quiet">({duration(l.minutes)}, {num(l.calories)} kcal)</span></summary>
                {l.sets.length ? <ul className="quiet mt-2">{[...new Set(l.sets.map((s) => s.ex))].map((ex) => <li key={ex}>{exerciseName(ex)}: {l.sets.filter((s) => s.ex === ex).map((s) => `${amount(ex, s.reps)}${s.kg ? ` at ${s.kg} kg` : ""}`).join(", ")}</li>)}</ul> : <p className="quiet mt-2">No sets were recorded for this session.</p>}
              </details>
              <button className="btn btn-icon" aria-label={`Delete ${l.title} on ${niceDate(l.dateKey)}`} onClick={() => { const { id, ...rest } = l; removeLog(id); toast("Session deleted", { action: { label: "Undo", onClick: () => addLog(rest) } }); }}><Trash2 /></button>
            </li>
          ))}
        </ul>
        {logs.length > count && <button className="btn mt-5" onClick={() => setCount(count + 20)}>Show more</button>}
      </section>
    </div>
  );
}
