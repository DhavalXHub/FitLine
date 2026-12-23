import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { Minus, Plus, Repeat2, ScanLine, Volume2, VolumeX, X } from "lucide-react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import Guide from "@/components/Guide";
import Video from "@/components/Video";
import { getExercise } from "@/lib/exercises";
import { CHECKS, score, type SetForm } from "@/lib/form";
import { MOVES, swapsFor } from "@/lib/moves";
import { amount, clock, duration, num } from "@/lib/format";
import { cleanDay, defaultItem, DAYS, dateKey, dayOf, type Day, type PlanDay } from "@/lib/plan";
import { activeMinutes, estimateCalories, mergeForm, suggestTarget, topFaults, volume, type LoggedSet, type Target } from "@/lib/progress";
import { useStore } from "@/lib/store";

const FormCamera = lazy(() => import("@/components/FormCamera"));
const KEY = "fitline:session";

interface Saved { day: Day; date: string; plan: PlanDay; targets: Target[]; start: number; at: number; sets: LoggedSet[]; restUntil: number }
const load = (day: Day): Saved | null => {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? "null") as Saved | null;
    return s && s.day === day && s.date === dateKey(new Date()) && cleanDay(s.plan) && Array.isArray(s.sets) && Array.isArray(s.targets) ? s : null;
  } catch { return null; }
};

function Stepper({ label, value, step, min, onChange }: { label: string; value: number; step: number; min: number; onChange: (n: number) => void }) {
  return (
    <div className="grid gap-2">
      <span className="font-semibold" aria-hidden>{label}</span>
      <div className="grid grid-cols-[56px_minmax(0,1fr)_56px] items-center rounded-[var(--r)] border bg-paper" style={{ borderColor: "var(--line-strong)" }}>
        <button className="btn btn-icon !h-16 !w-14" aria-label={`Less: ${label}`} onClick={() => onChange(Math.max(min, value - step))}><Minus /></button>
        <input className="figure w-full min-w-0 bg-transparent py-3 text-center [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none" aria-label={label} type="number" inputMode="decimal" min={min} step="any" value={value} onChange={(e) => onChange(Math.max(min, Math.min(14400, Number(e.target.value))))} />
        <button className="btn btn-icon !h-16 !w-14" aria-label={`More: ${label}`} onClick={() => onChange(value + step)}><Plus /></button>
      </div>
    </div>
  );
}

export default function Session() {
  const [params] = useSearchParams();
  const { plan, logs, profile, addLog } = useStore();
  const go = useNavigate();
  const asked = params.get("day") as Day;
  const day: Day = DAYS.includes(asked) ? asked : dayOf(new Date());

  const [s, setS] = useState<Saved | null>(() => {
    const old = load(day);
    if (old) return old;
    const p = plan[day];
    // Targets are fixed when the session starts, so logging a set cannot move them mid-workout.
    return p && { day, date: dateKey(new Date()), plan: p, targets: p.items.map((i) => suggestTarget(i, logs)), start: Date.now(), at: 0, sets: [], restUntil: 0 };
  });
  const [now, setNow] = useState(Date.now());
  const [voice, setVoice] = useState(() => localStorage.getItem("fitline:voice") !== "off");
  const [camera, setCamera] = useState(false);
  const [view, setView] = useState<"guide" | "video">("guide");
  const swap = useRef<HTMLDialogElement>(null);
  const [holdUntil, setHoldUntil] = useState(0);
  const [kg, setKg] = useState(0);
  const [reps, setReps] = useState(0);
  const [saved, setSaved] = useState<{ minutes: number; calories: number; sets: LoggedSet[] } | null>(null);
  const [leaving, setLeaving] = useState(false);
  const spoken = useRef("");

  const item = s?.plan.items[s.at];
  const ex = item && getExercise(item.ex);
  const doneSets = useMemo(() => s?.sets.filter((x) => x.ex === item?.ex) ?? [], [s, item]);
  const resting = !!s && s.restUntil > now;
  const holding = holdUntil > now;

  const say = (text: string) => {
    if (!voice || !("speechSynthesis" in window)) return;
    speechSynthesis.cancel();
    speechSynthesis.speak(new SpeechSynthesisUtterance(text));
  };
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 250); return () => { clearInterval(t); window.speechSynthesis?.cancel(); }; }, []);
  useEffect(() => { if (s && !saved && s.sets.length) localStorage.setItem(KEY, JSON.stringify(s)); }, [s, saved]);
  useEffect(() => {
    if (!s || !item) return;
    const last = s.sets.filter((x) => x.ex === item.ex).at(-1);
    setKg(last?.kg ?? s.targets[s.at].kg);
    setReps(s.targets[s.at].reps);
    setHoldUntil(0);
    // Only moving to another exercise resets the inputs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s?.at, item?.ex]);
  useEffect(() => {
    if (!s || !ex || saved) return;
    const key = resting ? "" : `${s.at}-${s.sets.length}`;
    if (key && spoken.current !== key) {
      spoken.current = key;
      say(`${ex.name}. Set ${Math.min(doneSets.length + 1, item!.sets)}. ${doneSets.length || camera ? "" : ex.cue}`);
    }
  });
  useEffect(() => {
    if (holdUntil && !holding) { setHoldUntil(0); logSet(reps); }
  });

  if (!s) return (
    <main className="wrap grid justify-items-start gap-5 py-20"><h1>No workout here</h1><p>That day has no exercises yet.</p><Link className="btn btn-main" to={`/week?day=${day}`}>Plan this day</Link></main>
  );

  const next = (sets: LoggedSet[]) => {
    const open = (i: number) => sets.filter((x) => x.ex === s.plan.items[i].ex).length < s.plan.items[i].sets;
    const all = s.plan.items.map((_, i) => i);
    return [...all.slice(s.at), ...all.slice(0, s.at)].find(open) ?? -1;
  };
  function logSet(count: number, form?: SetForm) {
    if (!item || count < 1) return;
    const sets = [...s!.sets, { ex: item.ex, reps: Math.round(count), kg: ex!.weighted ? kg : 0, at: Date.now(), ...(form && { form }) }];
    const at = next(sets);
    if (at === -1) return finish(sets);
    if (item.rest) say(`Rest ${item.rest} seconds.`);
    setNow(Date.now());
    setS({ ...s!, sets, at, restUntil: Date.now() + item.rest * 1000 });
  }
  /** Trades the current exercise for another. Sets already done stay in the log. */
  function swapTo(id: string) {
    const old = s!.plan.items[s!.at], fresh = defaultItem(getExercise(id)!, profile.fitnessGoal ?? "stay-fit");
    const it = { ...fresh, sets: Math.max(1, old.sets - doneSets.length), rest: old.rest };
    const items = [...s!.plan.items], targets = [...s!.targets];
    // An exercise that already has sets keeps its place, so its progress stays visible.
    if (doneSets.length) { items[s!.at] = { ...old, sets: doneSets.length }; items.splice(s!.at + 1, 0, it); targets.splice(s!.at + 1, 0, suggestTarget(it, logs)); }
    else { items[s!.at] = it; targets[s!.at] = suggestTarget(it, logs); }
    setS({ ...s!, plan: { ...s!.plan, items }, targets, at: doneSets.length ? s!.at + 1 : s!.at, restUntil: 0 });
    swap.current?.close();
  }
  function finish(sets = s!.sets) {
    const minutes = activeMinutes(s!.start, sets.map((x) => x.at ?? Date.now()));
    const calories = estimateCalories(minutes, profile.weight, sets, s!.plan.focus);
    addLog({ dateKey: s!.date, title: s!.plan.title, focus: s!.plan.focus, planDay: s!.day, minutes, calories, sets });
    localStorage.removeItem(KEY);
    say("Session saved.");
    setSaved({ minutes, calories, sets });
  }

  if (saved) {
    const all = mergeForm(saved.sets);
    return (
      <main className="wrap grid max-w-[820px] gap-12 py-16">
        <h1>{s.plan.title}, done</h1>
        <dl className="stats grid grid-cols-2 sm:grid-cols-4">
          {[["Time", duration(saved.minutes)], ["Sets", saved.sets.length], ["Lifted", `${num(volume([{ sets: saved.sets } as any]))} kg`], ["Burned, estimate", `${num(saved.calories)} kcal`]].map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
        </dl>
        {all && (
          <section>
            <h2>Your form: {score(all)}%</h2>
            <ul className="rows mt-5">
              {[...new Set(saved.sets.map((x) => x.ex))].map((id) => { const f = mergeForm(saved.sets.filter((x) => x.ex === id)); return f && (
                <li key={id} className="grid gap-1 py-4 sm:grid-cols-[minmax(0,1fr)_5rem_minmax(0,1.4fr)] sm:items-baseline"><strong>{getExercise(id)!.name}</strong><span className="text-brand">{score(f)}%</span><span className="quiet">{topFaults(f).length ? `Work on: ${topFaults(f).slice(0, 2).map(([k]) => k.toLowerCase()).join(", ")}` : "No mistakes seen"}</span></li>
              ); })}
            </ul>
          </section>
        )}
        {!profile.weight && <p className="notice">Calories assume 70 kg. <Link className="link" to="/profile">Add your weight</Link> for a better estimate.</p>}
        <div className="flex flex-wrap gap-3"><Link className="btn btn-main btn-big" to="/dashboard">Back to today</Link><Link className="btn btn-big" to="/progress">See progress</Link></div>
      </main>
    );
  }

  const total = s.plan.items.reduce((t, i) => t + i.sets, 0);
  const target = s.targets[s.at];
  const timed = ex!.mode === "time";
  const left = Math.ceil((s.restUntil - now) / 1000);

  const check = CHECKS[ex!.id];
  const form = mergeForm(doneSets);

  return (
    <div className="min-h-screen">
      <header className="wrap wide flex items-center justify-between gap-3 py-3">
        <button className="btn btn-icon" aria-label="Leave session" onClick={() => (s.sets.length ? setLeaving(true) : go("/dashboard"))}><X /></button>
        <p>{s.plan.title}, {s.sets.length} of {total} sets</p>
        <button className="btn btn-icon" aria-label={voice ? "Turn voice off" : "Turn voice on"} onClick={() => { if (voice) window.speechSynthesis?.cancel(); localStorage.setItem("fitline:voice", voice ? "off" : "on"); setVoice(!voice); }}>{voice ? <Volume2 /> : <VolumeX />}</button>
      </header>
      <progress className="bar" aria-label="Session progress" value={s.sets.length} max={total} />

      <main className="wrap wide grid gap-8 py-6 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)] lg:gap-12">
        <section aria-label="Guide" className="grid content-start gap-4">
          <div className={`grid gap-px overflow-hidden rounded-[var(--r)] bg-line ${camera ? "md:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]" : ""}`}>
            {camera && <Suspense fallback={<p className="bg-paper p-6" role="status">Loading</p>}><FormCamera exercise={ex!.id} setKey={`${s.at}-${ex!.id}-${s.sets.length}`} target={target.reps} resting={resting} say={say} onSet={(n, f) => logSet(n, f)} onClose={() => setCamera(false)} /></Suspense>}
            {view === "guide" ? <Guide id={ex!.id} className={camera ? "min-h-[260px] bg-paper" : "h-[40vh] min-h-[290px] bg-paper lg:h-[min(56vh,540px)]"} /> : <div className="grid items-center bg-paper"><Video id={ex!.id} /></div>}
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <div className="seg" role="group" aria-label="Show">{(["guide", "video"] as const).map((x) => <button key={x} aria-pressed={view === x} onClick={() => setView(x)}>{x === "guide" ? "3D guide" : "Video"}</button>)}</div>
            <button className={`btn ${camera ? "" : "btn-gold"}`} onClick={() => setCamera(!camera)}><ScanLine aria-hidden />{camera ? "Turn camera off" : "Check my form"}</button>
            <button className="btn" onClick={() => swap.current?.showModal()}><Repeat2 aria-hidden />Swap exercise</button>
          </div>
          <p className="quiet small max-w-[70ch]">{check ? `The camera checks: ${check.looks.join(", ").toLowerCase()}. ${check.setup} ` : "The camera cannot judge this exercise yet. "}{check && "Video stays on this device. It is a guide, not a replacement for a trainer."}</p>
        </section>

        <section className="grid content-start gap-7" aria-label="This set">
          {leaving && (
            <div className="notice" role="alert">
              <p className="mb-4 font-semibold">Save the {s.sets.length} {s.sets.length === 1 ? "set" : "sets"} you did?</p>
              <div className="flex flex-wrap gap-3">
                <button className="btn btn-main" onClick={() => { setLeaving(false); finish(); }}>Save and finish</button>
                <button className="btn" onClick={() => go("/dashboard")}>Leave, continue later today</button>
                <button className="btn" onClick={() => { localStorage.removeItem(KEY); go("/dashboard"); }}>Discard</button>
                <button className="btn" onClick={() => setLeaving(false)}>Keep going</button>
              </div>
            </div>
          )}
          {resting ? (
            <div className="grid gap-5">
              <h1>Rest</h1>
              <p className="figure !text-[clamp(5rem,16vw,8rem)] text-brand" role="timer">{clock(left)}</p>
              <p className="text-lg">Next: <strong>{ex!.name}</strong>, set {doneSets.length + 1} of {item!.sets}</p>
              {s.sets.at(-1)?.form && <p>Last set: {score(s.sets.at(-1)!.form!)}% form{topFaults(s.sets.at(-1)!.form!)[0] && `. Work on: ${topFaults(s.sets.at(-1)!.form!)[0][0].toLowerCase()}`}</p>}
              <div className="flex flex-wrap gap-3">
                <button className="btn btn-main" onClick={() => setS({ ...s, restUntil: 0 })}>Skip rest</button>
                <button className="btn" onClick={() => setS({ ...s, restUntil: s.restUntil + 30_000 })}>Add 30 sec</button>
              </div>
            </div>
          ) : (
            <>
              <div>
                <h1>{ex!.name}</h1>
                <p className="mt-3 text-lg">Set {Math.min(doneSets.length + 1, item!.sets)} of {item!.sets}. Aim for {amount(ex!.id, target.reps)}{target.kg > 0 && ` at ${target.kg} kg`}.</p>
                {target.note && <p className="text-brand">{target.note}</p>}
                <p className="quiet mt-3">{ex!.cue}</p>
                <p className="quiet small cap mt-2">Works {MOVES[ex!.id].muscles.join(", ")}</p>
                {form && <p className="mt-3">Form so far: <strong>{score(form)}%</strong></p>}
              </div>
              {holding ? (
                <div className="grid justify-items-start gap-5">
                  <p className="figure !text-[clamp(5rem,16vw,8rem)] text-brand" role="timer">{clock(Math.ceil((holdUntil - now) / 1000))}</p>
                  <button className="btn" onClick={() => { const did = Math.max(1, reps - Math.ceil((holdUntil - now) / 1000)); setHoldUntil(0); logSet(did); }}>Stop here</button>
                </div>
              ) : (
                <>
                  {camera && check && <p className="notice">Hands-free: the set ends by itself when you reach {amount(ex!.id, target.reps)} in good form, or when you stop.</p>}
                  <div className="grid gap-4">
                    {ex!.weighted && <Stepper label="Weight in kg" value={kg} step={ex!.equipment === "dumbbell" ? 1 : 2.5} min={0} onChange={setKg} />}
                    <Stepper label={timed ? "Seconds" : "How many did you do?"} value={reps} step={timed ? 5 : 1} min={0} onChange={setReps} />
                  </div>
                  <div className="flex flex-wrap gap-3">
                    {timed && <button className="btn btn-main btn-big" disabled={reps < 1} onClick={() => { setNow(Date.now()); setHoldUntil(Date.now() + reps * 1000); say("Go."); }}>Start timer</button>}
                    <button className={`btn btn-big ${timed ? "" : "btn-main"}`} disabled={reps < 1} onClick={() => logSet(reps)}>{timed ? "I already did it" : "Done, next set"}</button>
                  </div>
                </>
              )}
            </>
          )}

          <div>
            <h2 id="list" className="mb-3 !text-xl">Your exercises</h2>
            <ol className="rows">
              {s.plan.items.map((it, i) => {
                const did = s.sets.filter((x) => x.ex === it.ex);
                return (
                  <li key={it.ex}>
                    <button className="flex min-h-[52px] w-full items-center justify-between gap-4 py-2 text-left hover:text-brand" aria-current={i === s.at ? "step" : undefined} onClick={() => setS({ ...s, at: i, restUntil: 0 })}>
                      <span className={i === s.at ? "font-semibold" : "quiet"}>{getExercise(it.ex)!.name}
                        {did.length > 0 && <span className="quiet small block font-normal">{did.map((x) => `${x.reps}${x.kg ? ` × ${x.kg} kg` : ""}`).join(", ")}</span>}
                      </span>
                      <span className="shrink-0">{did.length} / {it.sets}</span>
                    </button>
                  </li>
                );
              })}
            </ol>
            <div className="mt-5 flex flex-wrap gap-3">
              <button className="btn" disabled={!s.sets.length} onClick={() => setS({ ...s, sets: s.sets.slice(0, -1), restUntil: 0, at: s.plan.items.findIndex((i) => i.ex === s.sets.at(-1)!.ex) })}>Undo last set</button>
              <button className="btn" disabled={!s.sets.length} onClick={() => finish()}>Finish early</button>
            </div>
          </div>
        </section>
      </main>

      <dialog ref={swap} aria-labelledby="swap" className="sheet w-[min(94vw,520px)] p-6" onClick={(e) => { if (e.target === swap.current) swap.current.close(); }}>
        <h2 id="swap">Swap {ex!.name.toLowerCase()}</h2>
        <p className="quiet mb-5 mt-2">These work the same muscles. The change is for today only.</p>
        <ul className="rows max-h-[50vh] overflow-y-auto">
          {swapsFor(ex!.id, profile.equipment ?? "none", s.plan.items.map((i) => i.ex)).map((x) => <li key={x.id}><button className="flex min-h-[60px] w-full items-center justify-between gap-4 py-2 text-left hover:text-brand" onClick={() => swapTo(x.id)}><span><strong className="block">{x.name}</strong><span className="quiet small cap">{MOVES[x.id].muscles.join(", ")}</span></span>{CHECKS[x.id] && <ScanLine size={18} aria-label="Form check available" />}</button></li>)}
        </ul>
        {!swapsFor(ex!.id, profile.equipment ?? "none", s.plan.items.map((i) => i.ex)).length && <p>No other exercise with your equipment works these muscles. You can change your equipment in your profile.</p>}
        <button className="btn mt-5" onClick={() => swap.current?.close()}>Keep this one</button>
      </dialog>
    </div>
  );
}
