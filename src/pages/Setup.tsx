import { useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowLeft, Check } from "lucide-react";
import { useNavigate } from "react-router-dom";
import Logo from "@/components/Logo";
import { clearDraft, readDraft } from "@/lib/draft";
import type { Equipment } from "@/lib/exercises";
import { GOALS, KIT, LENGTHS, LEVELS, type Option } from "@/lib/options";
import { DAY_NAME, DAYS, draftPlan, emptyPlan, planDays, spreadDays, type Day, type Goal, type Length, type Level } from "@/lib/plan";
import { NAME_KEY, useStore, type Profile } from "@/lib/store";

function Cards<T extends string>({ name, options, value, onPick }: { name: string; options: Option<T>[]; value: T | null; onPick: (v: T) => void }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {options.map(([v, label, help]) => (
        <button key={v} type="button" name={name} aria-pressed={value === v} onClick={() => onPick(v)}
          className="pick">
          <span className="flex-1"><strong className="block text-lg">{label}</strong><span className="quiet">{help}</span></span>
          {value === v && <Check size={20} className="text-brand" aria-hidden />}
        </button>
      ))}
    </div>
  );
}

const TITLES = ["What is your goal?", "How active are you now?", "What can you work out with?", "How long is each workout?", "Which days suit you?", "Tell us about you"];
const HELP = ["We choose your exercises to match.", "Be honest. We start you at the right level.", "We only pick exercises you can do.", "You can change this any time.", "Leave some days free so your body can rest.", "Optional. We use this to estimate the calories you burn."];

export default function Setup() {
  const { profile, plan, hasPlan, addPlan } = useStore();
  const go = useNavigate();
  const [draft] = useState(readDraft);
  const [step, setStep] = useState(draft ? 1 : 0);
  const [goal, setGoal] = useState<Goal | null>(draft?.goal ?? profile.fitnessGoal ?? null);
  const [level, setLevel] = useState<Level | null>(profile.experienceLevel ?? null);
  const [kit, setKit] = useState<Equipment | null>(draft?.equipment ?? profile.equipment ?? null);
  const [length, setLength] = useState<Length | null>(draft?.length ?? profile.preferredWorkoutTime ?? null);
  const [days, setDays] = useState<Day[]>(draft?.days ?? (planDays(plan).length ? planDays(plan) : spreadDays(profile.workoutDays ?? 3)));
  const heading = useRef<HTMLHeadingElement>(null);
  const first = useRef(true);
  useEffect(() => { if (first.current) first.current = false; else heading.current?.focus(); }, [step]);

  const answered = [goal, level, kit, length, days.length, true][step];
  const pick = <T,>(set: (v: T) => void) => (v: T) => { set(v); setStep((s) => s + 1); };
  const finish = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (step < 5) return answered ? setStep(step + 1) : undefined;
    const f = new FormData(e.currentTarget), num = (k: string) => (f.get(k) ? Number(f.get(k)) : null);
    const answers = { goal: goal!, level: level!, equipment: kit!, length: length! };
    addPlan(`${GOALS.find(([g]) => g === goal)![1]}, ${days.length} ${days.length === 1 ? "day" : "days"}`, draftPlan({ days, ...answers }), {
      displayName: String(f.get("name")).trim() || null, age: num("age"), height: num("height"), weight: num("weight"), gender: (f.get("gender") || null) as Profile["gender"],
      fitnessGoal: goal, experienceLevel: level, equipment: kit, preferredWorkoutTime: length, workoutDays: days.length,
    });
    sessionStorage.removeItem(NAME_KEY);
    clearDraft();
    go("/dashboard");
  };

  return (
    <div className="min-h-screen">
      <main className="wrap max-w-[760px] py-6">
        <div className="flex items-center justify-between"><Logo />{hasPlan && <button className="btn" onClick={() => go("/dashboard")}>Cancel</button>}</div>
        <form onSubmit={finish} className="mt-12">
          <p className="quiet">Question {step + 1} of 6</p>
          <progress className="bar mt-3" value={step + 1} max={6} aria-label="Setup progress" />
          <h1 ref={heading} tabIndex={-1} className="mt-8 outline-none">{TITLES[step]}</h1>
          <p className="quiet mb-6 mt-2 text-lg">{HELP[step]}</p>
          {step === 0 && <Cards name="goal" options={GOALS} value={goal} onPick={pick<Goal>(setGoal)} />}
          {step === 1 && <Cards name="level" options={LEVELS} value={level} onPick={pick<Level>(setLevel)} />}
          {step === 2 && <Cards name="kit" options={KIT} value={kit} onPick={pick<Equipment>(setKit)} />}
          {step === 3 && <Cards name="length" options={LENGTHS} value={length} onPick={pick<Length>(setLength)} />}
          {step === 4 && (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {DAYS.map((d) => { const on = days.includes(d); return (
                <button key={d} type="button" aria-pressed={on} onClick={() => setDays(on ? days.filter((x) => x !== d) : [...days, d])}
                  className="pick !min-h-[60px] justify-between !py-2 font-medium">{DAY_NAME[d]}{on && <Check size={18} aria-hidden />}</button>
              ); })}
            </div>
          )}
          {step === 5 && (
            <div className="grid grid-cols-2 gap-4">
              <label className="field col-span-2">Your name<input className="input" name="name" autoComplete="name" maxLength={60} defaultValue={profile.displayName ?? sessionStorage.getItem(NAME_KEY) ?? ""} /></label>
              <label className="field">Age<input className="input" name="age" type="number" min={13} max={110} defaultValue={profile.age ?? ""} /></label>
              <label className="field">Sex<select className="input" name="gender" defaultValue={profile.gender ?? ""}><option value="">Prefer not to say</option><option value="female">Female</option><option value="male">Male</option><option value="other">Other</option></select></label>
              <label className="field">Height in cm<input className="input" name="height" type="number" min={90} max={250} defaultValue={profile.height ?? ""} /></label>
              <label className="field">Weight in kg<input className="input" name="weight" type="number" min={25} max={350} step="0.1" defaultValue={profile.weight ?? ""} /></label>
            </div>
          )}
          <div className="mt-8 flex justify-between gap-3">
            {step > 0 ? <button type="button" className="btn btn-big" onClick={() => setStep(step - 1)}><ArrowLeft aria-hidden />Back</button> : <span />}
            <button className="btn btn-main btn-big" disabled={!answered}>{step === 5 ? "Create my plan" : "Next"}</button>
          </div>
        </form>
        {!hasPlan && <p className="mt-6 text-center">Know what you want? <button className="link" onClick={() => { addPlan("My plan", emptyPlan()); go("/week?add=1"); }}>Build a plan from scratch</button></p>}
      </main>
    </div>
  );
}
