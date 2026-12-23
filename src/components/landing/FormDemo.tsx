import { useState } from "react";
import { Check, ScanLine, X } from "lucide-react";
import { Link } from "react-router-dom";
import Guide from "@/components/Guide";
import type { Joint } from "@/lib/figure";
import { SQUATS } from "@/lib/moves";

const CASES: { key: keyof typeof SQUATS; tab: string; ok: boolean; say: string; why: string; wrong: Joint[] }[] = [
  { key: "good", tab: "Clean squat", ok: true, say: "Good rep", why: "Hips level with the knees and chest up. This one counts.", wrong: [] },
  { key: "shallow", tab: "Too shallow", ok: false, say: "Go deeper", why: "The hips stop well above the knees, so the rep is not counted.", wrong: ["hip", "knee"] },
  { key: "chest", tab: "Chest drops", ok: false, say: "Lift your chest", why: "The back leans too far forward and takes load off the legs.", wrong: ["shoulder", "hip"] },
];

/** Shows what the camera looks for, using the same mistakes the checker is tested on. */
export default function FormDemo() {
  const [at, setAt] = useState(1);
  const c = CASES[at];
  return (
    <div className="grid gap-px overflow-hidden rounded-[var(--r)] bg-line lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
      <div className="relative bg-paper">
        <Guide id="squat" marks move={SQUATS[c.key]} wrong={c.wrong} className="h-[min(78vw,560px)]" />
        <p role="status" className="flex items-center gap-3 px-6 py-4 text-xl font-semibold text-chalk" style={{ background: c.ok ? "var(--good)" : "var(--danger)" }}>{c.ok ? <Check aria-hidden /> : <X aria-hidden />}{c.say}</p>
      </div>
      <div className="panel !rounded-none flex flex-col justify-between gap-10">
        <div>
          <h2 className="landing-h2">It sees what a mirror misses</h2>
          <p className="quiet mt-5 text-lg">Your camera follows each joint while you train. Clean reps are counted. Mistakes are called out, on screen and out loud, while you can still fix them.</p>
        </div>
        <div>
          <div className="grid gap-2" role="group" aria-label="Choose an example">
            {CASES.map((x, i) => <button key={x.key} type="button" aria-pressed={i === at} className="pick !min-h-[56px] justify-between !py-2 font-medium" onClick={() => setAt(i)}>{x.tab}</button>)}
          </div>
          <p className="mt-5 min-h-[3.2em]">{c.why}</p>
          <Link className="btn btn-gold btn-big mt-5" to="/try"><ScanLine aria-hidden />Try it with your camera</Link>
        </div>
      </div>
    </div>
  );
}
