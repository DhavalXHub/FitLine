import { lazy, Suspense, useEffect, useState } from "react";
import { ScanLine, Volume2, VolumeX } from "lucide-react";
import { Link } from "react-router-dom";
import Guide from "@/components/Guide";
import Logo from "@/components/Logo";
import { useAwake } from "@/lib/awake";
import { exerciseName, getExercise } from "@/lib/exercises";
import { CHECKS, score, type SetForm } from "@/lib/form";
import { topFaults } from "@/lib/progress";
import { useStore } from "@/lib/store";
import { hush, setVoiceOn, speak, voiceOn } from "@/lib/voice";

const FormCamera = lazy(() => import("@/components/FormCamera"));
const PICKS: [id: string, target: number][] = [["squat", 5], ["push-up", 5], ["lunge", 5], ["plank", 20]];

/** One set with the camera, before making an account. Nothing here is stored. */
export default function TryForm() {
  const { signedIn } = useStore();
  const [[id, target], setPick] = useState(PICKS[0]);
  const [on, setOn] = useState(false);
  const [round, setRound] = useState(0);
  const [result, setResult] = useState<SetForm | null>(null);
  const [voice, setVoice] = useState(voiceOn);
  const check = CHECKS[id], held = getExercise(id)!.mode === "time";
  useAwake();
  useEffect(() => hush, []);
  const start = () => { setResult(null); setRound(round + 1); setOn(true); window.scrollTo(0, 0); };

  return (
    <div className="min-h-screen">
      <header className="wrap wide flex items-center justify-between gap-3 border-b border-line py-2.5">
        <Link to="/" aria-label="FitLine home"><Logo /></Link>
        <button className="btn btn-icon" aria-label={voice ? "Turn voice off" : "Turn voice on"} onClick={() => { setVoiceOn(!voice); setVoice(!voice); }}>{voice ? <Volume2 /> : <VolumeX />}</button>
      </header>
      <main className="wrap wide grid gap-8 py-8 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)] lg:gap-12">
        <section aria-label="Camera and guide" className={`grid content-start gap-px overflow-hidden rounded-[var(--r)] bg-line ${on ? "md:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]" : ""}`}>
          {on && (
            <Suspense fallback={<p className="bg-paper p-6" role="status">Loading</p>}>
              <FormCamera exercise={id} setKey={`${id}-${round}`} target={target} resting={!!result} say={(t) => voice && speak(t)} onSet={(_, f) => setResult(f)} onClose={() => setOn(false)} />
            </Suspense>
          )}
          <Guide id={id} className={on ? "min-h-[260px] bg-paper" : "h-[44vh] min-h-[290px] bg-paper lg:h-[min(64vh,600px)]"} />
        </section>
        <section className="grid content-start gap-7" aria-label="Your set">
          {result ? (
            <div role="status">
              <h1>{score(result)}% clean</h1>
              <p className="mt-4 text-lg">{result.good} of {result.total} {held ? "seconds" : "reps"} in good form.</p>
              <p className="quiet mt-2">{topFaults(result).length ? `Work on: ${topFaults(result).slice(0, 2).map(([k]) => k.toLowerCase()).join(", ")}.` : "No mistakes seen."}</p>
              <div className="mt-8 flex flex-wrap gap-3">
                <Link className="btn btn-main btn-big" to={signedIn ? "/dashboard" : "/auth?mode=signup"}>{signedIn ? "Go to my plan" : "Make my plan"}</Link>
                <button className="btn btn-big" onClick={start}>Try again</button>
              </div>
            </div>
          ) : (
            <>
              <div>
                <h1>Try the form check</h1>
                <p className="mt-4 text-lg">{held ? `Hold a ${exerciseName(id).toLowerCase()} for ${target} seconds.` : `Do ${target} ${exerciseName(id).toLowerCase()}s.`} The camera counts the good ones and tells you what to fix.</p>
              </div>
              <fieldset>
                <legend className="mb-2 font-semibold">Exercise</legend>
                <div className="choices">{PICKS.map((p) => <label key={p[0]} className="choice"><input type="radio" name="exercise" checked={p[0] === id} onChange={() => setPick(p)} /><span>{exerciseName(p[0])}</span></label>)}</div>
              </fieldset>
              <p>{check.setup}</p>
              {!on && <button className="btn btn-main btn-big justify-self-start" onClick={start}><ScanLine aria-hidden />Turn on my camera</button>}
              <p className="quiet small">Your video stays on this device and is never saved. The check is a guide, not a replacement for a trainer. Stop if anything hurts.</p>
            </>
          )}
        </section>
      </main>
    </div>
  );
}
