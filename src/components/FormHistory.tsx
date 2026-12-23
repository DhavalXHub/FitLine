import { useState } from "react";
import { Link } from "react-router-dom";
import { exerciseName } from "@/lib/exercises";
import { niceDate } from "@/lib/format";
import { formHistory, topFaults, type Log } from "@/lib/progress";

/** Form score for one exercise, session by session. */
export default function FormHistory({ logs }: { logs: Log[] }) {
  const all = formHistory(logs);
  const [ex, setEx] = useState(""), [on, setOn] = useState<number | null>(null);
  const shown = all.find((h) => h.ex === ex) ?? all[0];
  if (!shown) return (
    <section aria-labelledby="form"><h2 id="form">Your form</h2><p className="mt-3 max-w-[56ch]">Turn on “Check my form” during a workout and your score for each exercise appears here. <Link className="link" to="/dashboard">Go to today</Link></p></section>
  );
  const pts = shown.points.slice(-12), at = Math.min(on ?? pts.length - 1, pts.length - 1), now = pts[at], first = pts[0], faults = topFaults(now.form).slice(0, 3);
  const change = pts.at(-1)!.score - first.score, W = 640, H = 200;
  const x = (i: number) => (pts.length === 1 ? W / 2 : 14 + (i / (pts.length - 1)) * (W - 28)), y = (s: number) => 12 + (1 - s / 100) * (H - 24);
  return (
    <section aria-labelledby="form">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div><h2 id="form">Your form</h2><p className="quiet mt-2">{pts.length > 1 ? `${change >= 0 ? "Up" : "Down"} ${Math.abs(change)} points since ${niceDate(first.dateKey)}` : "First session checked"}</p></div>
        <label className="field small">Exercise<select className="input" value={shown.ex} onChange={(e) => { setEx(e.target.value); setOn(null); }}>{all.map((h) => <option key={h.ex} value={h.ex}>{exerciseName(h.ex)}</option>)}</select></label>
      </div>
      <div className="grid gap-10 md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div>
          <div className="relative" onMouseLeave={() => setOn(null)}>
            <svg viewBox={`0 0 ${W} ${H}`} className="block w-full overflow-visible" role="img" aria-label={`Form score by session: ${pts.map((p) => `${niceDate(p.dateKey)} ${p.score}%`).join(", ")}`}>
              {[0, 50, 100].map((s) => <line key={s} x1={0} x2={W} y1={y(s)} y2={y(s)} stroke="var(--line)" />)}
              <polyline points={pts.map((p, i) => `${x(i)},${y(p.score)}`).join(" ")} fill="none" stroke="var(--brand)" strokeWidth={2} strokeLinejoin="round" />
              {pts.map((p, i) => <circle key={i} cx={x(i)} cy={y(p.score)} r={i === at ? 7 : 4} fill="var(--brand)" stroke="var(--chalk)" strokeWidth={2} />)}
            </svg>
            <div className="absolute inset-0 flex">{pts.map((p, i) => <button key={i} className="flex-1" aria-label={`${niceDate(p.dateKey)}: ${p.score}%`} onMouseEnter={() => setOn(i)} onFocus={() => setOn(i)} onClick={() => setOn(i)} />)}</div>
          </div>
          <div className="quiet small mt-2 flex justify-between"><span>{niceDate(first.dateKey)}</span><span>{niceDate(pts.at(-1)!.dateKey)}</span></div>
        </div>
        <div aria-live="polite">
          <p className="figure !text-6xl">{now.score}%</p>
          <p className="quiet mt-2">{niceDate(now.dateKey)}, {now.form.good} of {now.form.total} clean</p>
          {faults.length ? <><h3 className="mb-2 mt-6">Work on</h3><ul className="rows">{faults.map(([k, n]) => <li key={k} className="flex justify-between gap-4 py-2"><span>{k}</span><span className="quiet">{n}×</span></li>)}</ul></> : <p className="mt-6">No mistakes seen in this session.</p>}
        </div>
      </div>
    </section>
  );
}
