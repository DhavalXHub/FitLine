import { useState } from "react";
import { Check, Plus, ScanLine } from "lucide-react";
import { canUse, EXERCISES, FOCUS_LABEL, type Equipment } from "@/lib/exercises";
import { CHECKS } from "@/lib/form";
import { KIT } from "@/lib/options";
import { MOVES, type Muscle } from "@/lib/moves";
import ExerciseSheet from "./ExerciseSheet";
import { Thumb } from "./Video";

const MUSCLES = [...new Set(EXERCISES.flatMap((e) => MOVES[e.id].muscles))].sort() as Muscle[];

/** Every exercise, filtered by muscle and equipment. With onAdd it also works as a picker. */
export default function Library({ added = [], onAdd, kit: first }: { added?: string[]; onAdd?: (id: string) => void; kit?: Equipment }) {
  const [query, setQuery] = useState(""), [muscle, setMuscle] = useState(""), [kit, setKit] = useState<Equipment>(first ?? "gym"), [checked, setChecked] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const list = EXERCISES.filter((e) => canUse(e, kit) && (!checked || CHECKS[e.id]) && (!muscle || [...MOVES[e.id].muscles, ...(MOVES[e.id].also ?? [])].includes(muscle as Muscle))
    && `${e.name} ${FOCUS_LABEL[e.focus]} ${MOVES[e.id].muscles.join(" ")}`.toLowerCase().includes(query.trim().toLowerCase()))
    .sort((a, b) => Number(MOVES[b.id].muscles.includes(muscle as Muscle)) - Number(MOVES[a.id].muscles.includes(muscle as Muscle)));
  const isIn = !!open && added.includes(open);
  return (
    <div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)_auto] lg:items-end">
        <label className="field">Search<input className="input" type="search" placeholder="Squat, back, cardio" value={query} onChange={(e) => setQuery(e.target.value)} /></label>
        <label className="field">Muscle<select className="input cap" value={muscle} onChange={(e) => setMuscle(e.target.value)}><option value="">Any muscle</option>{MUSCLES.map((m) => <option key={m} value={m}>{m[0].toUpperCase() + m.slice(1)}</option>)}</select></label>
        <label className="field">I have<select className="input" value={kit} onChange={(e) => setKit(e.target.value as Equipment)}>{KIT.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
        <label className="choice"><input type="checkbox" checked={checked} onChange={(e) => setChecked(e.target.checked)} /><span>Form check only</span></label>
      </div>
      <p className="quiet small my-4" role="status">{list.length} {list.length === 1 ? "exercise" : "exercises"}</p>
      <ul className="grid grid-cols-2 gap-x-4 gap-y-7 md:grid-cols-3 lg:grid-cols-4">
        {list.map((e) => (
          <li key={e.id} className="relative">
            <button type="button" className="card group block w-full text-left" onClick={() => setOpen(e.id)}>
              <span className="block overflow-hidden"><Thumb id={e.id} className="w-full" /></span>
              <strong className="mt-3 block leading-snug">{e.name}</strong>
              <span className="quiet small cap block">{MOVES[e.id].muscles.join(", ")}</span>
              {CHECKS[e.id] && <span className="small mt-1 flex items-center gap-1.5 text-brand"><ScanLine size={14} aria-hidden />Form check</span>}
            </button>
            {onAdd && <button type="button" className="btn btn-icon absolute right-2 top-2 !border-0 !bg-chalk" aria-label={added.includes(e.id) ? `${e.name} is added` : `Add ${e.name}`} disabled={added.includes(e.id)} onClick={() => onAdd(e.id)}>{added.includes(e.id) ? <Check /> : <Plus />}</button>}
          </li>
        ))}
      </ul>
      {!list.length && <p className="py-10">Nothing matches. Try another word or muscle.</p>}
      <ExerciseSheet id={open} onClose={() => setOpen(null)}>
        {onAdd && <button type="button" className="btn btn-main" disabled={isIn} onClick={() => onAdd(open!)}>{isIn ? <Check aria-hidden /> : <Plus aria-hidden />}{isIn ? "Added" : "Add to workout"}</button>}
      </ExerciseSheet>
    </div>
  );
}
