import { useEffect, useRef, type ReactNode } from "react";
import { X } from "lucide-react";
import { getExercise } from "@/lib/exercises";
import { CHECKS } from "@/lib/form";
import { KIT } from "@/lib/options";
import { MOVES } from "@/lib/moves";
import Guide from "./Guide";
import Video from "./Video";

/** Everything about one exercise: the moving guide, the video, the muscles and what the camera checks. */
export default function ExerciseSheet({ id, onClose, children }: { id: string | null; onClose: () => void; children?: ReactNode }) {
  const box = useRef<HTMLDialogElement>(null);
  useEffect(() => { if (id && !box.current?.open) box.current?.showModal(); }, [id]);
  if (!id) return null;
  const e = getExercise(id)!, m = MOVES[id], check = CHECKS[id];
  return (
    <dialog ref={box} aria-labelledby="sheet" onClose={onClose} onClick={(ev) => { if (ev.target === box.current) box.current.close(); }} className="sheet w-[min(96vw,1040px)]">
      <div className="flex items-start justify-between gap-4 p-5 sm:p-7">
        <div><h2 id="sheet" className="!text-3xl">{e.name}</h2><p className="quiet mt-1">{KIT.find(([k]) => k === e.equipment)![1]}</p></div>
        <button type="button" className="btn btn-icon" aria-label="Close" onClick={() => box.current?.close()}><X /></button>
      </div>
      <div className="grid gap-px bg-line md:grid-cols-2">
        <Guide id={id} className="min-h-[340px] bg-paper" />
        <div className="grid content-start gap-6 bg-chalk p-5 sm:p-7">
          <Video id={id} />
          <p className="text-lg">{e.cue}</p>
          <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-6 gap-y-2">
            <dt className="quiet">Works</dt><dd className="cap">{m.muscles.join(", ")}</dd>
            {m.also && <><dt className="quiet">Also</dt><dd className="cap">{m.also.join(", ")}</dd></>}
            <dt className="quiet">Camera</dt><dd>{check ? `Checks ${check.looks.join(", ").toLowerCase()}` : "Not checked. Follow the guide and video."}</dd>
          </dl>
          {children && <div className="flex flex-wrap gap-3">{children}</div>}
        </div>
      </div>
    </dialog>
  );
}
