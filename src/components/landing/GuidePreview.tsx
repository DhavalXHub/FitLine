import { useState } from "react";
import Guide from "@/components/Guide";
import Video from "@/components/Video";
import { getExercise } from "@/lib/exercises";
import { MOVES } from "@/lib/moves";

const PICKS = ["push-up", "deadlift", "db-shoulder-press", "lunge", "barbell-row", "bicycle-crunch"];

export default function GuidePreview() {
  const [id, setId] = useState(PICKS[1]);
  const e = getExercise(id)!;
  return (
    <div>
      <div className="mb-6 flex gap-x-7 gap-y-1 overflow-x-auto overflow-y-hidden border-b border-line" role="group" aria-label="Choose an exercise">
        {PICKS.map((x) => <button key={x} type="button" aria-pressed={x === id} className={`min-h-[48px] shrink-0 border-b font-medium ${x === id ? "border-brand" : "quiet border-transparent hover:text-ink"}`} onClick={() => setId(x)}>{getExercise(x)!.name}</button>)}
      </div>
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <Guide id={id} className="h-[min(80vw,520px)] rounded-[var(--r)] bg-paper" />
        <div className="grid content-between gap-8">
          <div><h3 className="!text-3xl">{e.name}</h3><p className="mt-4 text-lg">{e.cue}</p><p className="mt-4 text-brand"><span className="cap block">{MOVES[id].muscles.join(", ")}</span></p></div>
          <Video id={id} className="rounded-[var(--r)]" />
        </div>
      </div>
    </div>
  );
}
