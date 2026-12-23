import { useMemo, useState } from "react";
import { localAnswer } from "@/lib/coach";
import { demoState } from "@/lib/demo";
import { cleanPlan } from "@/lib/plan";

const ASK = ["How many calories did I burn this week?", "What are my best lifts?", "What is my workout tomorrow?", "How long is my streak?"];

export default function CoachDemo() {
  const data = useMemo(() => {
    const d = demoState();
    return { profile: d.profile, plan: cleanPlan(d.profile.plan), logs: [...d.logs].reverse() };
  }, []);
  const [q, setQ] = useState(ASK[1]);
  return (
    <div className="grid items-start gap-10 md:grid-cols-2">
      <div>
        <h2 className="landing-h2">Ask a coach that knows you</h2>
        <p className="quiet mt-5 max-w-[44ch] text-lg">It reads your plan, every set you logged and your form scores. It can move a workout too, and always checks with you first.</p>
        <div className="mt-6 grid gap-2">
          {ASK.map((x) => <button key={x} aria-pressed={x === q} onClick={() => setQ(x)} className="pick !min-h-[54px] !py-2 font-medium">{x}</button>)}
        </div>
      </div>
      <div className="panel">
        <div className="grid min-h-[300px] content-start gap-4">
          <p className="max-w-[85%] justify-self-end rounded-[var(--r)] bg-ink px-4 py-3 text-chalk">{q}</p>
          <div className="max-w-[92%] whitespace-pre-line justify-self-start rounded-[var(--r)] bg-raised px-4 py-3" aria-live="polite">{localAnswer(q, data).replace(/^- /gm, "• ")}</div>
        </div>
        <p className="quiet small mt-4">Answers here come from sample data.</p>
      </div>
    </div>
  );
}
