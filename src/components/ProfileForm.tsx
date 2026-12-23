import { useState, type FormEvent, type ReactNode } from "react";
import type { Equipment } from "@/lib/exercises";
import { DAY_NAME, DAYS, spreadDays, type Day, type Goal, type Length, type Level } from "@/lib/plan";
import { GOALS, KIT, LENGTHS, LEVELS, type Option } from "@/lib/options";
import type { Profile } from "@/lib/store";

function Choice<T extends string>({ legend, name, options, value, onChange }: { legend: string; name: string; options: Option<T>[]; value: T; onChange: (v: T) => void }) {
  return (
    <fieldset>
      <legend className="mb-2 font-semibold">{legend}</legend>
      <div className="choices">
        {options.map(([v, label]) => (
          <label key={v} className="choice"><input type="radio" name={name} checked={value === v} onChange={() => onChange(v)} /><span>{label}</span></label>
        ))}
      </div>
    </fieldset>
  );
}

export interface FormResult { profile: Partial<Profile>; days: Day[] }
interface Props { initial: Profile; initialDays?: Day[]; submit: string; onSubmit: (r: FormResult) => void; children?: ReactNode }

export default function ProfileForm({ initial: p, initialDays, submit, onSubmit, children }: Props) {
  const [goal, setGoal] = useState<Goal>(p.fitnessGoal ?? "stay-fit");
  const [level, setLevel] = useState<Level>(p.experienceLevel ?? "beginner");
  const [kit, setKit] = useState<Equipment>(p.equipment ?? "none");
  const [length, setLength] = useState<Length>(p.preferredWorkoutTime ?? "classic");
  const [days, setDays] = useState<Day[]>(initialDays?.length ? initialDays : spreadDays(p.workoutDays ?? 3));
  const [error, setError] = useState("");

  const save = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!days.length) return setError("Pick at least one training day.");
    const f = new FormData(e.currentTarget);
    const num = (k: string) => (f.get(k) ? Number(f.get(k)) : null);
    setError("");
    onSubmit({
      days,
      profile: {
        displayName: String(f.get("name")).trim() || null, age: num("age"), height: num("height"), weight: num("weight"),
        gender: (f.get("gender") || null) as Profile["gender"],
        fitnessGoal: goal, experienceLevel: level, equipment: kit, preferredWorkoutTime: length, workoutDays: days.length,
      },
    });
  };

  return (
    <form onSubmit={save} className="grid gap-8">
      <Choice<Goal> legend="My goal" name="goal" options={GOALS} value={goal} onChange={setGoal} />
      <Choice<Level> legend="My experience" name="level" options={LEVELS} value={level} onChange={setLevel} />
      <Choice<Equipment> legend="What I can use" name="kit" options={KIT} value={kit} onChange={setKit} />
      <Choice<Length> legend="Time for each workout" name="length" options={LENGTHS} value={length} onChange={setLength} />
      <fieldset>
        <legend className="mb-2 font-semibold">Days I can work out</legend>
        <div className="choices">
          {DAYS.map((d) => (
            <label key={d} className="choice">
              <input type="checkbox" checked={days.includes(d)} aria-label={DAY_NAME[d]} onChange={(e) => setDays(e.target.checked ? [...days, d] : days.filter((x) => x !== d))} />
              <span>{DAY_NAME[d].slice(0, 3)}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <fieldset className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <legend className="mb-3 font-semibold">About you <span className="quiet font-normal">(used to estimate calories)</span></legend>
        <label className="field col-span-2">Name<input className="input" name="name" autoComplete="name" maxLength={60} defaultValue={p.displayName ?? ""} /></label>
        <label className="field">Age<input className="input" name="age" type="number" min={13} max={110} defaultValue={p.age ?? ""} /></label>
        <label className="field">Sex
          <select className="input" name="gender" defaultValue={p.gender ?? ""}>
            <option value="">Not set</option><option value="female">Female</option><option value="male">Male</option><option value="other">Other</option>
          </select>
        </label>
        <label className="field col-span-1 sm:col-span-2">Height, cm<input className="input" name="height" type="number" min={90} max={250} defaultValue={p.height ?? ""} /></label>
        <label className="field col-span-1 sm:col-span-2">Weight, kg<input className="input" name="weight" type="number" min={25} max={350} step="0.1" defaultValue={p.weight ?? ""} /></label>
      </fieldset>
      {error && <p role="alert" className="font-semibold text-danger">{error}</p>}
      <div className="flex flex-wrap gap-3"><button className="btn btn-main btn-big">{submit}</button>{children}</div>
    </form>
  );
}
