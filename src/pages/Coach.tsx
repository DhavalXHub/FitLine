import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { askCoach, CoachError, localAnswer, type Change, type CoachData, type Content } from "@/lib/coach";
import { exerciseName } from "@/lib/exercises";
import { amount, niceDate } from "@/lib/format";
import { DAY_NAME } from "@/lib/plan";
import { useStore } from "@/lib/store";

interface Message { from: "you" | "coach"; text: string; offline?: string }
const STARTERS = ["How many calories did I burn this week?", "What should I do today?", "Which exercise have I improved most?", "Swap one of my days for easy cardio"];

/** Shows bold and bullets as elements. Everything else stays plain text, so nothing in an answer can run as HTML. */
const Rich = ({ text }: { text: string }) => (
  <>
    {text.split("\n").filter((l) => l.trim()).map((line, i) => {
      const bullet = /^\s*([-*•]|\d+\.)\s+/.test(line);
      const body = line.replace(/^\s*([-*•]|\d+\.)\s+/, "").replace(/^#+\s*/, "");
      return <p key={i} className={bullet ? "ml-4 list-item list-disc" : "mt-2 first:mt-0"}>{body.split(/\*\*(.+?)\*\*/g).map((p, n) => (n % 2 ? <strong key={n}>{p}</strong> : p))}</p>;
    })}
  </>
);

export default function Coach() {
  const store = useStore();
  const data = useRef<CoachData>(store);
  data.current = { profile: store.profile, plan: store.plan, logs: store.logs };
  const [messages, setMessages] = useState<Message[]>([]);
  const [history, setHistory] = useState<Content[]>([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [change, setChange] = useState<{ c: Change; answer: (ok: boolean) => void } | null>(null);
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => { if (messages.length) end.current?.scrollIntoView({ block: "end" }); }, [messages, change, busy]);

  const ask = async (q: string) => {
    if (!q.trim() || busy) return;
    setText(""); setBusy(true);
    setMessages((m) => [...m, { from: "you", text: q }]);
    try {
      const r = await askCoach(history, q, () => data.current, (c) => new Promise<boolean>((resolve) => setChange({ c, answer: (ok) => {
        setChange(null);
        if (ok && c.kind === "plan") { const plan = { ...data.current.plan, [c.day]: c.to }; data.current = { ...data.current, plan }; store.savePlan(plan); }
        if (ok && c.kind === "log") store.addLog(c.log);
        resolve(ok);
      } })));
      setHistory(r.history);
      setMessages((m) => [...m, { from: "coach", text: r.text }]);
    } catch (e) {
      const known = e instanceof CoachError;
      if (!known) console.error(e);
      const why = known ? e.message : "The coach is not available.";
      setMessages((m) => [...m, { from: "coach", text: known && e.code ? localAnswer(q, data.current) : why, offline: known && e.code ? why : undefined }]);
    } finally { setBusy(false); setChange(null); }
  };
  const submit = (e: FormEvent) => { e.preventDefault(); ask(text); };

  return (
    <div className="mx-auto grid max-w-[760px] gap-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1>Ask your coach</h1>
        {messages.length > 0 && <button className="btn" disabled={busy} onClick={() => { setMessages([]); setHistory([]); }}>New chat</button>}
      </div>
      {!messages.length && (
        <div>
          <p className="mb-6 text-lg">Ask anything about your workouts, calories or plan. I can change your plan too, and I always check with you first.</p>
          <ul className="grid gap-3 sm:grid-cols-2">{STARTERS.map((q) => <li key={q}><button className="pick h-full w-full" onClick={() => ask(q)}>{q}</button></li>)}</ul>
        </div>
      )}
      <div className="grid gap-6" role="log" aria-live="polite">
        {messages.map((m, i) => (
          <div key={i} className={m.from === "you" ? "max-w-[85%] justify-self-end rounded-[var(--r)] bg-ink px-4 py-3 text-chalk" : "max-w-[65ch] rounded-[var(--r)] bg-paper px-4 py-3"}>
            <span className="sr-only">{m.from === "you" ? "You: " : "Coach: "}</span>
            {m.offline && <p className="quiet small mb-2">{m.offline} This answer comes straight from your data.</p>}
            <Rich text={m.text} />
          </div>
        ))}
        {change && (
          <div className="notice">
            <h3 className="mb-2">{change.c.kind === "log" ? `Log ${change.c.log.title}` : change.c.to ? `Change ${DAY_NAME[change.c.day]} to ${change.c.to.title}` : `Make ${DAY_NAME[change.c.day]} a rest day`}</h3>
            {change.c.kind === "log" ? <p>{niceDate(change.c.log.dateKey)}, {change.c.log.minutes} minutes, about {change.c.log.calories} kcal</p>
              : change.c.to && <ul>{change.c.to.items.map((i, n) => <li key={n}>{exerciseName(i.ex)}, {i.sets} × {amount(i.ex, i.reps)}{i.kg > 0 && ` at ${i.kg} kg`}</li>)}</ul>}
            <div className="mt-4 flex gap-3"><button className="btn btn-main" onClick={() => change.answer(true)}>Apply</button><button className="btn" onClick={() => change.answer(false)}>No thanks</button></div>
          </div>
        )}
        {busy && !change && <p className="quiet" role="status">Reading your training</p>}
      </div>
      <form onSubmit={submit} className="sticky bottom-20 flex gap-3 bg-chalk py-3 md:bottom-0">
        <input className="input !min-h-[56px]" aria-label="Your question" placeholder="Ask about your training" maxLength={1000} value={text} onChange={(e) => setText(e.target.value)} />
        <button className="btn btn-main btn-big" disabled={busy || !text.trim()}>Ask</button>
      </form>
      <p className="quiet small">Your question and training data go to Google Gemini. Answers can be wrong. See a doctor about pain or injury. <Link className="link" to="/profile">Edit your details</Link></p>
      <div ref={end} className="scroll-mb-40" />
    </div>
  );
}
