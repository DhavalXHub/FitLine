import { useRef, useState } from "react";
import { ArrowRight, Plus } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import photo from "@/assets/hero-fitness.jpg";
import Guide from "@/components/Guide";
import CoachDemo from "@/components/landing/CoachDemo";
import FormDemo from "@/components/landing/FormDemo";
import GuidePreview from "@/components/landing/GuidePreview";
import PlanBuilder from "@/components/landing/PlanBuilder";
import Progression from "@/components/landing/Progression";
import Logo from "@/components/Logo";
import { EXERCISES } from "@/lib/exercises";
import { CHECKS } from "@/lib/form";
import { useStore } from "@/lib/store";

const LINKS = [["#form", "Form check"], ["#guide", "Exercises"], ["#plan", "Your plan"], ["#coach", "Coach"], ["#questions", "Questions"]];
const QUESTIONS = [
  ["How does the form check work?", `Your camera finds your joints and measures their angles many times a second. It works for ${Object.keys(CHECKS).length} of the ${EXERCISES.length} exercises, the ones a single camera can judge well. The others have a 3D guide and a video.`],
  ["Is it as good as a trainer?", "No. One camera can miss things, especially in poor light or from a bad angle. It cannot see whether your back is rounded. Use it as a guide, and ask a trainer before lifting heavy."],
  ["Does anyone see my camera?", "No. The form check runs inside your browser, and the video is never uploaded or saved."],
  ["Do I need equipment?", "No. Choose “No equipment” and every exercise uses only your body. You can switch to dumbbells or a gym at any time."],
  ["Do I need an account?", "No. You can start without one, and your plan is kept in your browser. If you sign up later, your plan and history move with you."],
  ["Where do the coach’s answers come from?", "Your question and training data go to Google Gemini, which writes the answer. It can be wrong, so see a doctor about pain or injury."],
];

export default function Landing() {
  const { signedIn, startDemo } = useStore();
  const go = useNavigate();
  const [reps, setReps] = useState(1);
  const from = useRef(0);
  const start = signedIn ? "/dashboard" : "/auth?mode=signup";
  const cta = signedIn ? "Open my plan" : "Start training";

  return (
    <div className="landing">
      <header className="sticky top-0 z-40 border-b border-line bg-chalk">
        <div className="wrap wide flex items-center justify-between gap-3 py-2.5">
          <Logo />
          <nav className="tabs hidden lg:flex" aria-label="On this page">{LINKS.map(([to, t]) => <a key={to} href={to}>{t}</a>)}</nav>
          {signedIn ? <Link className="btn btn-main" to="/dashboard">Open my plan</Link> : (
            <nav className="flex gap-1" aria-label="Account">
              <Link className="btn !border-transparent" to="/auth?mode=signin">Sign in</Link>
              <Link className="btn btn-main hidden sm:inline-flex" to="/auth?mode=signup">Create account</Link>
            </nav>
          )}
        </div>
      </header>

      <main>
        <section className="relative overflow-hidden">
          <div className="wrap wide grid items-center lg:min-h-[calc(100svh-66px)] lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
            <div className="relative z-10 pb-4 pt-12 lg:py-16">
              <h1 className="!text-[clamp(3rem,7.4vw,6.75rem)] !leading-[0.95] !tracking-[-0.045em]">A trainer that watches your form</h1>
              <p className="quiet mt-7 max-w-[40ch] text-xl">Build your own plan, follow a guide for every exercise, and get corrected as you move.</p>
              <div className="mt-9 flex flex-wrap gap-3">
                <Link className="btn btn-big btn-main" to={start}>{cta}</Link>
                {!signedIn && <button className="btn btn-big" onClick={() => { startDemo(); go("/dashboard"); }}>See a demo</button>}
              </div>
            </div>
            <div className="relative h-[min(105vw,560px)] lg:h-[calc(100svh-66px)] lg:max-h-[860px]">
              <div aria-hidden className="absolute inset-0 bg-[radial-gradient(closest-side,#2c2621,transparent)]" />
              <Guide id="goblet-squat" marks className="h-full" onRound={(n) => { if (!from.current) from.current = n; setReps(((n - from.current + 1) % 12) + 1); }} />
              <div className="absolute left-0 top-[12%] sm:left-6" aria-hidden><p className="text-6xl font-medium leading-none tracking-[-0.05em] lg:text-7xl">{reps}</p><p className="mt-1 text-good">Good rep</p></div>
            </div>
          </div>
        </section>

        <section id="form" className="wrap wide py-16 md:py-24"><FormDemo /></section>

        <section className="relative">
          <img src={photo} width={1280} height={720} alt="People training on mats in a studio with tall windows" className="photo h-[72vh] min-h-[460px] w-full object-cover" />
          <div className="absolute inset-0 bg-gradient-to-t from-chalk to-transparent" aria-hidden />
          <dl className="wrap wide stats absolute inset-x-0 bottom-0 grid gap-x-10 pb-8 sm:grid-cols-3">
            {[[`${EXERCISES.length}`, "exercises, each with a 3D guide and a video"], [`${Object.keys(CHECKS).length}`, "checked by your camera as you move"], ["0", "seconds of video leave your device"]].map(([n, t]) => <div key={t} className="!py-4"><dt className="!text-ink">{t}</dt><dd className="!text-[clamp(2.25rem,6vw,5rem)]">{n}</dd></div>)}
          </dl>
        </section>

        <section id="guide" className="wrap wide py-20 md:py-32">
          <h2 className="landing-h2">See exactly how it is done</h2>
          <p className="quiet mb-12 mt-5 max-w-[52ch] text-lg">Turn the figure to look from any side. The muscles you should feel are lit.</p>
          <GuidePreview />
        </section>

        <section id="plan" className="border-y border-line bg-paper">
          <div className="wrap wide py-20 md:py-32">
            <h2 className="landing-h2">A plan that is yours</h2>
            <p className="quiet mb-12 mt-5 max-w-[56ch] text-lg">Start from a week like this one and change any exercise, set or day. Or build everything from an empty page.</p>
            <PlanBuilder />
          </div>
        </section>

        <section className="wrap wide py-20 md:py-32">
          <h2 className="landing-h2 max-w-[16ch]">Harder only when you are ready</h2>
          <p className="quiet mb-12 mt-5 max-w-[52ch] text-lg">Finish every rep and the weight goes up. Struggle twice in a row and it eases off.</p>
          <Progression />
        </section>

        <section id="coach" className="border-y border-line"><div className="wrap wide py-20 md:py-32"><CoachDemo /></div></section>

        <section id="questions" className="wrap wide grid gap-10 py-20 md:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)] md:py-32">
          <h2 className="landing-h2">Questions</h2>
          <div className="rows">
            {QUESTIONS.map(([q, a]) => (
              <details key={q} className="group">
                <summary className="flex min-h-[68px] cursor-pointer list-none items-center justify-between gap-4 py-3 text-lg font-medium hover:text-brand [&::-webkit-details-marker]:hidden">{q}<Plus className="shrink-0 transition-transform group-open:rotate-45" strokeWidth={1.5} aria-hidden /></summary>
                <p className="quiet max-w-[62ch] pb-6">{a}</p>
              </details>
            ))}
          </div>
        </section>

        <section className="border-t border-line bg-paper">
          <div className="wrap wide flex flex-wrap items-end justify-between gap-10 py-20 md:py-28">
            <h2 className="!text-[clamp(2.5rem,7vw,6rem)] !leading-[0.97] !tracking-[-0.045em]">Your first set can be today</h2>
            <Link className="btn btn-big btn-main" to={start}>{cta}<ArrowRight aria-hidden /></Link>
          </div>
        </section>
      </main>
      <footer className="border-t border-line"><div className="wrap wide flex flex-wrap items-center justify-between gap-4 py-8"><Logo /><p className="quiet small">Calories and form scores are estimates. FitLine is not medical advice. <Link className="link" to="/privacy">Privacy</Link></p></div></footer>
    </div>
  );
}
