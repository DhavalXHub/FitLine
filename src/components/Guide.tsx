import { useEffect, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";
import { exerciseName } from "@/lib/exercises";
import { MOVES } from "@/lib/moves";
import { DRILLS } from "@/lib/warmup";
import type { Joint, Stage } from "@/lib/figure";
import type { Move } from "@/lib/rig";

interface Props { id: string; /** Draw joints and bones over the figure. */ marks?: boolean; wrong?: Joint[]; /** Play this instead of the exercise's own movement. */ move?: Move; className?: string; controls?: boolean; onRound?: (n: number) => void }

/** A 3D figure doing the exercise. Drag to look from another side. */
export default function Guide({ id, marks, wrong, move, className = "", controls = true, onRound }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const stage = useRef<Stage | null>(null);
  const [playing, setPlaying] = useState(() => !matchMedia("(prefers-reduced-motion: reduce)").matches);
  const [state, setState] = useState<"loading" | "ready" | "failed">("loading");
  const live = useRef({ playing, wrong, move, onRound });
  live.current = { playing, wrong, move, onRound };
  const info = MOVES[id] ?? DRILLS[id];

  useEffect(() => {
    let stop = false, frame = 0, seen = true, clock = 0, last = 0, round = 0;
    const el = canvas.current!;
    const sight = new IntersectionObserver(([e]) => { seen = e.isIntersecting; });
    const size = new ResizeObserver(() => { stage.current?.resize(); stage.current?.draw(clock, live.current.wrong); });
    setState("loading");
    import("@/lib/figure").then(({ createStage }) => {
      if (stop) return;
      const s = (stage.current = createStage(el, info, marks));
      if (live.current.move) s.setMove(live.current.move);
      sight.observe(el); size.observe(el);
      s.draw(info.time * 0.36, live.current.wrong); clock = info.time * 0.36;
      setState("ready");
      const tick = (now: number) => {
        frame = requestAnimationFrame(tick);
        const step = Math.min(0.1, (now - (last || now)) / 1000); last = now;
        if (!live.current.playing || !seen) return;
        clock += step; s.draw(clock, live.current.wrong);
        const n = Math.floor(clock / (live.current.move ?? info).time);
        if (n !== round) { round = n; live.current.onRound?.(n); }
      };
      frame = requestAnimationFrame(tick);
    }).catch((e) => { console.error(e); if (!stop) setState("failed"); });
    return () => { stop = true; cancelAnimationFrame(frame); sight.disconnect(); size.disconnect(); stage.current?.dispose(); stage.current = null; };
  }, [id, info, marks]);
  useEffect(() => { if (move) stage.current?.setMove(move); }, [move]);

  const drag = useRef<number | null>(null);
  return (
    <div className={`relative overflow-hidden ${className}`}>
      {/* A canvas keeps its WebGL context for life, so each exercise gets a new one. */}
      <canvas key={`${id}${marks}`} ref={canvas} role="img" aria-label={`Animated guide: ${DRILLS[id]?.name ?? exerciseName(id)}`} className={`absolute inset-0 h-full w-full cursor-grab touch-pan-y active:cursor-grabbing ${state === "ready" ? "opacity-100" : "opacity-0"}`}
        onPointerDown={(e) => { drag.current = e.clientX; e.currentTarget.setPointerCapture(e.pointerId); }}
        onPointerMove={(e) => { if (drag.current === null) return; stage.current?.turn((drag.current - e.clientX) * 0.5); drag.current = e.clientX; if (!playing) stage.current?.draw(info.time * 0.36, wrong); }}
        onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }} />
      {state === "failed" && <p className="quiet absolute inset-0 grid place-items-center p-6 text-center">The 3D guide needs WebGL, which is off in this browser. The video still works.</p>}
      {controls && state === "ready" && <button type="button" className="btn btn-icon absolute bottom-3 right-3" aria-label={playing ? "Pause the guide" : "Play the guide"} onClick={() => setPlaying(!playing)}>{playing ? <Pause /> : <Play />}</button>}
    </div>
  );
}
