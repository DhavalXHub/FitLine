import { useEffect, useRef, useState } from "react";
import { Pause, Play, SkipForward } from "lucide-react";
import Guide from "@/components/Guide";
import { clock } from "@/lib/format";
import { DRILLS, otherSide } from "@/lib/warmup";

interface Props { title: string; steps: string[]; say: (text: string) => void; doneLabel: string; onDone: () => void }

/** A short guided warm-up or cool-down that moves on by itself. */
export default function Routine({ title, steps, say, doneLabel, onDone }: Props) {
  const [at, setAt] = useState(0);
  const [left, setLeft] = useState(DRILLS[steps[0]].seconds);
  const [paused, setPaused] = useState(false);
  const drill = DRILLS[steps[at]];
  const second = !!drill.sided && left <= drill.seconds / 2;
  const [flipped] = useState(() => new Map(steps.map((id) => [id, otherSide(DRILLS[id])])));
  const speak = useRef(say);
  speak.current = say;

  const go = (i: number) => { if (i >= steps.length) return onDone(); setAt(i); setLeft(DRILLS[steps[i]].seconds); };
  useEffect(() => {
    if (paused) return;
    let last = Date.now();
    const t = setInterval(() => { const now = Date.now(), gone = (now - last) / 1000; last = now; setLeft((l) => l - gone); }, 200);
    return () => clearInterval(t);
  }, [paused, at]);
  useEffect(() => { if (left <= 0) go(at + 1); });
  useEffect(() => { speak.current(`${drill.name}. ${drill.cue}`); }, [drill]);
  useEffect(() => { if (second) speak.current("Switch sides."); }, [second]);

  return (
    <main className="wrap wide grid gap-8 py-6 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)] lg:gap-12">
      <Guide id={steps[at]} move={second ? flipped.get(steps[at]) : drill} className="h-[42vh] min-h-[290px] rounded-[var(--r)] bg-paper lg:h-[min(62vh,600px)]" />
      <section className="grid content-start gap-7" aria-label={title}>
        <div>
          <p className="quiet">{title}, {at + 1} of {steps.length}</p>
          <h1 className="mt-3">{drill.name}</h1>
          <p className="mt-3 text-lg">{drill.cue}</p>
          {drill.sided && <p className="mt-2 text-brand" role="status">{second ? "Now the other side" : "First side. Switch halfway."}</p>}
        </div>
        <p className="figure !text-[clamp(5rem,16vw,8rem)] text-brand" role="timer">{clock(Math.max(0, Math.ceil(left)))}</p>
        <div className="flex flex-wrap gap-3">
          <button className="btn btn-big" onClick={() => setPaused(!paused)}>{paused ? <Play aria-hidden /> : <Pause aria-hidden />}{paused ? "Continue" : "Pause"}</button>
          {at < steps.length - 1 && <button className="btn btn-big" onClick={() => go(at + 1)}><SkipForward aria-hidden />Next</button>}
          <button className="btn btn-big btn-main" onClick={onDone}>{doneLabel}</button>
        </div>
        {at < steps.length - 1 && <p className="quiet">Next: {DRILLS[steps[at + 1]].name}</p>}
      </section>
    </main>
  );
}
