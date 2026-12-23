import { useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowUp, Plus, Trash2, X } from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import ExerciseSheet from "@/components/ExerciseSheet";
import FocusIcon from "@/components/FocusIcon";
import Library from "@/components/Library";
import { Thumb } from "@/components/Video";
import WeekCards from "@/components/WeekCards";
import { FOCUS_LABEL, getExercise, type Focus } from "@/lib/exercises";
import { DAY_NAME, DAYS, dayOf, defaultItem, draftDay, emptyPlan, estimateMinutes, type Day, type PlanDay, type PlanItem } from "@/lib/plan";
import { useStore } from "@/lib/store";

/** A number box that can be emptied while typing and only reports valid values. */
function NumberBox({ label, value, min, max, step = 1, onChange }: { label: string; value: number; min: number; max: number; step?: number; onChange: (n: number) => void }) {
  const [text, setText] = useState(String(value));
  useEffect(() => setText(String(value)), [value]);
  return (
    <label className="field small">{label}
      <input className="input" type="number" inputMode="decimal" min={min} max={max} step={step} value={text}
        onChange={(e) => setText(e.target.value)}
        onBlur={() => {
          const n = text === "" ? value : Math.min(max, Math.max(min, Number(text)));
          const v = step === 1 ? Math.round(n) : n;
          setText(String(v));
          if (v !== value) onChange(v);
        }} />
    </label>
  );
}

export default function Week() {
  const { plan, logs, profile, savePlan, plans, planId, switchPlan, renamePlan, removePlan } = useStore();
  const active = plans.find((p) => p.id === planId);
  const [params, setParams] = useSearchParams();
  const asked = params.get("day") as Day;
  const day: Day = DAYS.includes(asked) ? asked : dayOf(new Date());
  const current = plan[day];
  const [open, setOpen] = useState<string | null>(null);
  const picker = useRef<HTMLDialogElement>(null);
  const editor = useRef<HTMLElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const goal = profile.fitnessGoal ?? "stay-fit";
  const kit = profile.equipment ?? "none";
  const options = { goal, equipment: kit, level: profile.experienceLevel ?? "beginner", length: profile.preferredWorkoutTime ?? "classic" } as const;

  const set = (d: PlanDay | null) => savePlan({ ...plan, [day]: d });
  const setItems = (items: PlanItem[]) => current && set({ ...current, items });
  const edit = (i: number, p: Partial<PlanItem>) => setItems(current!.items.map((x, n) => (n === i ? { ...x, ...p } : x)));
  const move = (i: number, by: number) => {
    const items = [...current!.items];
    [items[i], items[i + by]] = [items[i + by], items[i]];
    setItems(items);
  };
  const withUndo = (message: string, next: typeof plan) => {
    const before = plan;
    savePlan(next);
    toast(message, { action: { label: "Undo", onClick: () => savePlan(before) } });
  };
  // On a phone the week is a tall list, so bring the chosen day's editor into view.
  const showEditor = () => { if (window.innerWidth < 1024) requestAnimationFrame(() => editor.current?.scrollIntoView()); };
  useEffect(() => { if (params.has("add")) { picker.current?.showModal(); setParams({ day }, { replace: true }); } else if (params.has("day")) showEditor();
    // Only when the page opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const add = (id: string) => {
    const e = getExercise(id)!, item = defaultItem(e, goal);
    set(current ? { ...current, items: [...current.items, item] } : { title: FOCUS_LABEL[e.focus], focus: e.focus, items: [item] });
    toast.success(`${e.name} added to ${DAY_NAME[day]}`);
  };

  return (
    <div className="grid gap-10">
      <div>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <h1>{active?.name ?? "My plan"}</h1>
          <div className="flex flex-wrap items-end gap-3">
            {plans.length > 1 && <label className="field small">Plan in use<select className="input" value={planId} onChange={(e) => { switchPlan(e.target.value); toast.success(`Now using ${plans.find((p) => p.id === e.target.value)!.name}`); }}>{plans.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>}
            <Link className="btn btn-main" to="/new-plan"><Plus aria-hidden />New plan</Link>
            <button className="btn" onClick={() => dialog.current?.showModal()}>Plan settings</button>
          </div>
        </div>
        <p className="quiet mt-4">Choose a day, then change anything below. Your plan repeats every week and saves by itself.</p>
        <div className="mt-8"><WeekCards plan={plan} logs={logs} since={profile.planSince} selected={day} onSelect={(d) => { setParams({ day: d }, { replace: true }); showEditor(); }} /></div>
      </div>

      <section ref={editor} className="scroll-mt-4" aria-labelledby="day">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <h2 id="day" className="!text-4xl">{DAY_NAME[day]}{current ? "" : ": rest day"}</h2>
          {current && (
            <div className="flex flex-wrap gap-2">
              <Link className="btn btn-main" to={`/workout-session?day=${day}`}>Start workout</Link>
              <button className="btn" onClick={() => withUndo(`${DAY_NAME[day]} is now a rest day`, { ...plan, [day]: null })}>Make it a rest day</button>
            </div>
          )}
        </div>

        {current ? (
          <>
            <div className="mb-8 grid gap-4 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)]">
              <label className="field">Name
                <input key={day + current.title} className="input" maxLength={40} defaultValue={current.title} onBlur={(e) => e.target.value.trim() !== current.title && set({ ...current, title: e.target.value.trim() || FOCUS_LABEL[current.focus] })} />
              </label>
              <label className="field">Type
                <select className="input" value={current.focus} onChange={(e) => {
                  const focus = e.target.value as Focus;
                  set({ ...current, focus, title: current.title === FOCUS_LABEL[current.focus] ? FOCUS_LABEL[focus] : current.title });
                }}>
                  {Object.entries(FOCUS_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </select>
              </label>
              <label className="field">Copy to another day
                <select className="input" value="" onChange={(e) => { const d = e.target.value as Day; withUndo(`Copied to ${DAY_NAME[d]}`, { ...plan, [d]: current }); }}>
                  <option value="">Choose a day</option>
                  {DAYS.filter((d) => d !== day).map((d) => <option key={d} value={d}>{DAY_NAME[d]}{plan[d] ? " (replaces it)" : ""}</option>)}
                </select>
              </label>
            </div>
            <ul className="rows">
              {current.items.map((it, i) => {
                const e = getExercise(it.ex)!, timed = e.mode === "time";
                return (
                  <li key={it.ex} className="grid gap-3 py-4 lg:grid-cols-[minmax(0,1fr)_auto_auto] lg:items-end">
                    <button type="button" className="group flex items-center gap-4 self-center text-left" onClick={() => setOpen(e.id)}><span className="w-24 shrink-0 overflow-hidden"><Thumb id={e.id} className="w-full" /></span><span><strong className="block text-lg leading-snug">{e.name}</strong><span className="quiet small">Watch the guide</span></span></button>
                    <div className={`grid gap-2 ${e.weighted ? "grid-cols-4" : "grid-cols-3"} lg:w-[23rem]`}>
                      <NumberBox label="Sets" value={it.sets} min={1} max={12} onChange={(sets) => edit(i, { sets })} />
                      <NumberBox label={timed ? "Seconds" : "Reps"} value={it.reps} min={1} max={timed ? 14400 : 200} onChange={(reps) => edit(i, { reps })} />
                      {e.weighted && <NumberBox label="Weight, kg" value={it.kg} min={0} max={500} step={0.5} onChange={(kg) => edit(i, { kg })} />}
                      <NumberBox label="Rest, sec" value={it.rest} min={0} max={600} onChange={(rest) => edit(i, { rest })} />
                    </div>
                    <div className="flex">
                      <button className="btn btn-icon" aria-label={`Move ${e.name} up`} disabled={i === 0} onClick={() => move(i, -1)}><ArrowUp /></button>
                      <button className="btn btn-icon" aria-label={`Move ${e.name} down`} disabled={i === current.items.length - 1} onClick={() => move(i, 1)}><ArrowDown /></button>
                      <button className="btn btn-icon" aria-label={`Remove ${e.name}`} onClick={() => {
                        const items = current.items.filter((_, n) => n !== i);
                        withUndo(`${e.name} removed`, { ...plan, [day]: items.length ? { ...current, items } : null });
                      }}><Trash2 /></button>
                    </div>
                  </li>
                );
              })}
            </ul>
            <p className="quiet mt-3">About {estimateMinutes(current)} minutes with rest</p>
          </>
        ) : (
          <div>
            <p className="mb-4 max-w-[60ch] text-lg">Add exercises one by one, or start from a ready-made workout and change it.</p>
            <div className="choices">
              {(Object.keys(FOCUS_LABEL) as Focus[]).map((f) => (
                <button key={f} className="btn" onClick={() => set(draftDay(f, options))}><FocusIcon focus={f} small />{FOCUS_LABEL[f]}</button>
              ))}
            </div>
          </div>
        )}

        <div className="mt-6">
          <button className={`btn ${current ? "" : "btn-main btn-big"}`} onClick={() => picker.current?.showModal()} disabled={(current?.items.length ?? 0) >= 15}><Plus aria-hidden />Add exercises</button>
        </div>
      </section>

      <ExerciseSheet id={open} onClose={() => setOpen(null)} />

      <dialog ref={picker} aria-labelledby="pick" className="sheet w-[min(96vw,1120px)]">
        <div className="sticky top-0 z-10 flex items-center justify-between gap-4 border-b border-line bg-chalk p-5">
          <h2 id="pick" className="!text-2xl">Add to {DAY_NAME[day]} <span className="quiet">{current?.items.length ?? 0} chosen</span></h2>
          <div className="flex gap-2"><button className="btn btn-main" onClick={() => picker.current?.close()}>Done</button><button className="btn btn-icon hidden sm:inline-flex" aria-label="Close" onClick={() => picker.current?.close()}><X /></button></div>
        </div>
        <div className="p-5"><Library kit={kit} added={current?.items.map((i) => i.ex)} onAdd={(id) => (current?.items.length ?? 0) < 15 && add(id)} /></div>
      </dialog>

      <dialog ref={dialog} aria-labelledby="dt" className="sheet w-[min(92vw,480px)] p-6">
        <h2 id="dt">Plan settings</h2>
        <form className="my-6 flex items-end gap-3" onSubmit={(e) => { e.preventDefault(); renamePlan(planId, String(new FormData(e.currentTarget).get("name"))); toast.success("Name saved"); }}>
          <label className="field flex-1">Name<input key={planId} className="input" name="name" maxLength={40} required defaultValue={active?.name} /></label>
          <button className="btn">Save</button>
        </form>
        <div className="flex flex-wrap gap-3 border-t border-line pt-6">
          <button className="btn" onClick={() => { withUndo("Every day is cleared", emptyPlan()); dialog.current?.close(); }}>Clear every day</button>
          {plans.length > 1 && <button className="btn" onClick={() => { if (confirm(`Delete “${active?.name}”? Your workout history stays.`)) { removePlan(planId); dialog.current?.close(); } }}>Delete this plan</button>}
          <button className="btn btn-main" onClick={() => dialog.current?.close()}>Close</button>
        </div>
      </dialog>
    </div>
  );
}
