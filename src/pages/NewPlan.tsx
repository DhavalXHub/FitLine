import { useState, type FormEvent } from "react";
import { ArrowRight } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { dayOf, emptyPlan } from "@/lib/plan";
import { useStore } from "@/lib/store";

export default function NewPlan() {
  const { addPlan, plans } = useStore();
  const go = useNavigate();
  const [name, setName] = useState("");
  const build = (e: FormEvent) => { e.preventDefault(); addPlan(name || `Plan ${plans.length + 1}`, emptyPlan()); go(`/week?day=${dayOf(new Date())}&add=1`); };
  return (
    <div>
      <h1>New plan</h1>
      {plans.length > 0 && <p className="quiet mt-3 text-lg">Your other plans stay saved. You can switch back at any time.</p>}
      <div className="mt-10 grid gap-px overflow-hidden rounded-[var(--r)] bg-line md:grid-cols-2">
        <form onSubmit={build} className="panel !rounded-none grid content-start gap-5">
          <h2>Build my own</h2>
          <p className="quiet">Choose every day, exercise, set, rep, weight and rest yourself.</p>
          <label className="field">Plan name<input className="input" maxLength={40} placeholder={`Plan ${plans.length + 1}`} value={name} onChange={(e) => setName(e.target.value)} /></label>
          <button className="btn btn-main btn-big justify-self-start">Start building<ArrowRight aria-hidden /></button>
        </form>
        <div className="panel !rounded-none grid content-start gap-5">
          <h2>Make one for me</h2>
          <p className="quiet">Answer six questions and get a full week. You can still change anything afterwards.</p>
          <Link className="btn btn-big justify-self-start" to="/setup">Answer the questions<ArrowRight aria-hidden /></Link>
        </div>
      </div>
    </div>
  );
}
