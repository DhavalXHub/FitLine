import { useEffect, useRef, useState } from "react";
import { Check, X } from "lucide-react";
import type { PoseLandmarker } from "@mediapipe/tasks-vision";
import { exerciseName } from "@/lib/exercises";
import { CHECKS, checkSetup, FormChecker, MARK, pickSide, score, type Check as FormCheck, type Issue, type JointName, type Point, type SetForm, type SetupItem } from "@/lib/form";

const VERSION = "1.5.0";
const MODEL = "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task";
const GOOD = "#8fd6a8", BAD = "#f0705c";
const LINKS: [JointName, JointName][] = [["shoulder", "elbow"], ["elbow", "wrist"], ["shoulder", "hip"], ["hip", "knee"], ["knee", "ankle"]];
/** With no movement for this long, the set is taken to be over. */
const IDLE = 9000;

const createPose = async (): Promise<PoseLandmarker> => {
  const { FilesetResolver, PoseLandmarker } = await import("@mediapipe/tasks-vision");
  const files = await FilesetResolver.forVisionTasks(`https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${VERSION}/wasm`);
  const make = (delegate: "GPU" | "CPU") => PoseLandmarker.createFromOptions(files, { baseOptions: { modelAssetPath: MODEL, delegate }, runningMode: "VIDEO", numPoses: 1 });
  return make("GPU").catch(() => make("CPU"));
};

const draw = (ctx: CanvasRenderingContext2D, pts: Point[], bad: Set<JointName>, sides: number[]) => {
  const { width: w, height: h } = ctx.canvas, seen = (p?: Point) => p && (p.visibility ?? 1) > 0.5;
  ctx.lineWidth = Math.max(3, w / 200); ctx.lineCap = "round";
  for (const s of sides) {
    for (const [a, b] of LINKS) {
      const p = pts[MARK[a][s]], q = pts[MARK[b][s]];
      if (!seen(p) || !seen(q)) continue;
      ctx.strokeStyle = bad.has(a) && bad.has(b) ? BAD : "rgba(244,239,231,.85)";
      ctx.beginPath(); ctx.moveTo(p.x * w, p.y * h); ctx.lineTo(q.x * w, q.y * h); ctx.stroke();
    }
    for (const j of ["shoulder", "elbow", "wrist", "hip", "knee", "ankle"] as const) {
      const p = pts[MARK[j][s]];
      if (!seen(p)) continue;
      ctx.fillStyle = bad.has(j) ? BAD : GOOD;
      ctx.beginPath(); ctx.arc(p.x * w, p.y * h, bad.has(j) ? w / 55 : w / 90, 0, Math.PI * 2); ctx.fill();
    }
  }
};

/** From the side only the near half of the body is judged, so only that half is drawn. */
const sides = (c: FormCheck, pts: Point[]) => (c.view === "front" ? [0, 1] : [pickSide(pts, c) ?? 0]);

interface Props {
  exercise: string;
  /** Changes with every set, which starts a fresh count. */
  setKey: string;
  /** Clean reps, or clean seconds for a hold, that finish the set. */
  target: number;
  resting: boolean;
  say: (text: string) => void;
  onSet: (count: number, form: SetForm) => void;
  onClose: () => void;
}

/** Stays on for the whole workout: checks the setup, counts clean reps, corrects mistakes and ends each set by itself. */
export default function FormCamera({ exercise, setKey, target, resting, say, onSet, onClose }: Props) {
  const video = useRef<HTMLVideoElement>(null), overlay = useRef<HTMLCanvasElement>(null);
  const [status, setStatus] = useState("Starting the camera");
  const [error, setError] = useState("");
  const [setup, setSetup] = useState<SetupItem[] | null>(null);
  const [form, setForm] = useState<SetForm>({ good: 0, total: 0, faults: {} });
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);
  const check = CHECKS[exercise];
  const live = useRef({ check, setKey, target, resting, say, onSet });
  live.current = { check, setKey, target, resting, say, onSet };
  const finish = useRef<() => void>(() => {});
  const skip = useRef(false);

  useEffect(() => {
    let stop = false, frame = 0, stream: MediaStream | null = null, pose: PoseLandmarker | null = null;
    const tiny = document.createElement("canvas"); tiny.width = 32; tiny.height = 24;
    const tinyCtx = tiny.getContext("2d", { willReadFrequently: true })!;
    let light = 120, lightAt = 0, key = "", checker: FormChecker | null = null, active = 0, ended = "", spoken = { text: "", at: 0 }, toldTip = 0, shown = "", okFor = 0, lastFrame = 0, badSince = 0, resetting = false;
    // The tracker can lock on to a wrong first guess and never let go. Setting an option makes it look again from scratch.
    const lookAgain = (bad: boolean, now: number) => {
      if (!bad) { badSince = 0; return; }
      badSince ||= now;
      if (now - badSince < 2500 || resetting) return;
      badSince = now; resetting = true;
      pose!.setOptions({ minPoseDetectionConfidence: 0.5 }).catch(console.error).finally(() => { resetting = false; });
    };
    const speak = (text: string, now: number, every = 5000) => {
      if (now - spoken.at < 1800 || (text === spoken.text && now - spoken.at < every)) return;
      spoken = { text, at: now }; live.current.say(text);
    };
    const end = () => {
      if (!checker || ended === key || checker.form.good < 1) return;
      ended = key;
      const f = { ...checker.form, faults: { ...checker.form.faults } };
      live.current.onSet(f.good, f);
    };
    finish.current = end;
    const show = (id: string, f: () => void) => { if (shown !== id) { shown = id; f(); } };

    const step = (v: HTMLVideoElement, now: number) => {
      const gap = Math.min(200, now - lastFrame); lastFrame = now;
      if (resetting) return;
      const { check: c, resting: rest, setKey: k, target: goal } = live.current;
      const ctx = overlay.current?.getContext("2d");
      if (ctx) { if (ctx.canvas.width !== v.videoWidth) { ctx.canvas.width = v.videoWidth; ctx.canvas.height = v.videoHeight; } ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height); }
      if (k !== key) { key = k; checker = null; okFor = 0; skip.current = false; toldTip = now; active = now; shown = ""; setForm({ good: 0, total: 0, faults: {} }); setNote(null); }
      if (!c || rest || ended === k) { show("idle", () => { setSetup(null); setStatus(""); }); return; }
      if (now - lightAt > 500) {
        lightAt = now; tinyCtx.drawImage(v, 0, 0, 32, 24);
        const d = tinyCtx.getImageData(0, 0, 32, 24).data; let t = 0;
        for (let i = 0; i < d.length; i += 4) t += d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11;
        light = t / (d.length / 4);
      }
      const pts = pose!.detectForVideo(v, now).landmarks[0] as Point[] | undefined, aspect = v.videoWidth / v.videoHeight;

      if (!checker) {
        const list = checkSetup(pts, light, aspect, c), wrong = list.find((x) => !x.ok);
        if (ctx && pts) draw(ctx, pts, new Set(), sides(c, pts));
        show(list.map((x) => +x.ok).join(""), () => { setSetup(list); setStatus(wrong ? wrong.tip : "Hold still"); });
        lookAgain(!!wrong && wrong.id !== "light", now);
        // A flicker for a picture or two only slows this down. It does not start over.
        okFor = wrong ? Math.max(0, okFor - gap * 1.5) : okFor + gap;
        if (okFor > 1200 || (skip.current && pts)) { checker = new FormChecker(c); active = now; setSetup(null); setStatus("Checking your form"); shown = "go"; spoken.at = 0; speak("Ready. Begin.", now, 0); }
        else if (wrong && now - toldTip > 5000) { toldTip = now + 5000; speak(wrong.tip, now, 0); }
        return;
      }
      const r = checker.push(pts, aspect, now), f = checker.form;
      if (ctx && pts) draw(ctx, pts, new Set(r.issues.flatMap((i: Issue) => i.joints)), sides(c, pts));
      lookAgain(!r.visible, now);
      if (!r.visible) { show("lost", () => setStatus("Move so the camera can see you")); }
      else show("go", () => setStatus("Checking your form"));
      if (r.event) {
        active = now;
        setForm({ ...f, faults: { ...f.faults } });
        if (r.event.kind === "good") { setNote({ ok: true, text: "Good rep" }); spoken = { text: "", at: now }; live.current.say(String(f.good)); }
        else { setNote({ ok: false, text: r.event.faults[0].say }); speak(r.event.faults[0].say, now, 3000); }
      } else if (r.issues[0]) { setNote({ ok: false, text: r.issues[0].say }); speak(r.issues[0].say, now); }
      if (!c.rep) {
        if (!r.issues.length && r.visible) { active = now; setNote({ ok: true, text: "Good position" }); }
        if (r.visible) show(`t${f.good}-${f.total}`, () => setForm({ ...f }));
      }
      if (f.good >= goal) { speak("Set done.", now, 0); end(); }
      else if (f.good > 0 && now - active > IDLE) { speak("Set saved.", now, 0); end(); }
    };

    (async () => {
      try {
        if (!navigator.mediaDevices) throw new DOMException("", "NotFoundError");
        stream = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 960 }, height: { ideal: 720 }, facingMode: "user" }, audio: false });
        if (stop) return stream.getTracks().forEach((t) => t.stop());
        const v = video.current!;
        v.srcObject = stream; await v.play();
        setStatus("Loading the form checker");
        pose = await createPose();
        if (stop) return pose.close();
        let last = -1;
        const tick = () => {
          if (stop) return;
          if (v.currentTime !== last && v.videoWidth) { last = v.currentTime; try { step(v, performance.now()); } catch (e) { console.error(e); setError("The form checker stopped. Close the camera and open it again."); return; } }
          frame = requestAnimationFrame(tick);
        };
        tick();
      } catch (e: any) {
        console.error(e);
        if (!stop) setError(e?.name === "NotAllowedError" ? "Camera access is blocked. Allow it in your browser's site settings, then try again." : e?.name === "NotFoundError" ? "No camera was found." : "The form checker could not start. Check your connection.");
      }
    })();
    return () => { stop = true; cancelAnimationFrame(frame); stream?.getTracks().forEach((t) => t.stop()); pose?.close(); };
  }, []);

  const counting = !!check && !resting && !setup && !error;
  return (
    <div className="relative h-[min(62vh,600px)] min-h-[400px] overflow-hidden bg-black">
      <video ref={video} muted playsInline aria-label="Your camera" className="absolute inset-0 h-full w-full -scale-x-100 object-contain" />
      <canvas ref={overlay} aria-hidden className="absolute inset-0 h-full w-full -scale-x-100 object-contain" />
      <button type="button" className="btn btn-icon absolute right-3 top-3 !bg-chalk" aria-label="Turn the camera off" onClick={onClose}><X /></button>

      {error ? <p role="alert" className="absolute inset-x-5 bottom-5 bg-chalk p-4 font-medium">{error}</p>
        : !check ? <p className="absolute inset-x-5 bottom-5 bg-chalk p-4">The camera cannot judge {exerciseName(exercise).toLowerCase()} yet. Follow the guide and log your set by hand.</p>
        : setup && !resting ? (
          <div className="absolute inset-x-5 bottom-5 bg-chalk p-4">
            <ul className="mb-3 grid grid-cols-2 gap-x-4 gap-y-1.5">{setup.map((s) => <li key={s.id} className={`flex items-center gap-2 ${s.ok ? "" : "quiet"}`}>{s.ok ? <Check size={18} color={GOOD} aria-label="Ready:" /> : <span className="mx-[5px] h-2 w-2 rounded-full border border-current" aria-label="Not ready:" />}{s.label}</li>)}</ul>
            <div className="flex flex-wrap items-center justify-between gap-3"><p role="status" className="min-w-0 flex-1 font-medium">{status}</p><button type="button" className="btn" onClick={() => { skip.current = true; }}>Start anyway</button></div>
          </div>
        ) : (
          <>
            {counting && (
              <div className="absolute left-4 top-3 [text-shadow:0_1px_12px_#000]">
                <p className="text-[4.5rem] font-semibold leading-none">{form.good}<span className="ml-1 text-2xl font-normal">/ {target}</span></p>
                <p>{check.rep ? "good reps" : "good seconds"}{form.total > 0 && `, ${score(form)}% form`}</p>
              </div>
            )}
            {counting && (note
              ? <p role="status" className="absolute inset-x-0 bottom-0 flex items-center gap-3 px-5 py-4 text-xl font-semibold text-[#14110f]" style={{ background: note.ok ? GOOD : BAD }}>{note.ok ? <Check aria-hidden /> : <X aria-hidden />}{note.text}</p>
              : <p role="status" className="absolute inset-x-5 bottom-5 bg-chalk p-4">{status}</p>)}
            {counting && form.good > 0 && <button type="button" className="btn absolute bottom-[72px] right-3 !bg-chalk" onClick={() => finish.current()}>End set</button>}
          </>
        )}
    </div>
  );
}
