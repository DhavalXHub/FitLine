import { useMemo, useState } from "react";
import { ArrowRight } from "lucide-react";
import { useNavigate } from "react-router-dom";
import WeekCards from "@/components/WeekCards";
import { saveDraft } from "@/lib/draft";
import { exerciseName, type Equipment } from "@/lib/exercises";
import { amount } from "@/lib/format";
import { GOALS, KIT, LENGTHS, type Option } from "@/lib/options";
import { DAY_NAME, dateKey, draftPlan, planDays, spreadDays, type Day, type Goal, type Length } from "@/lib/plan";
import { useStore } from "@/lib/store";

function Pick<T extends string>({ legend, name, options, value, onPick }: { legend: string; name: string; options: Option<T>[]; value: T; onPick: (v: T) => void }) {
  return (
    <fieldset>
      <legend className="mb-3 font-medium">{legend}</legend>
      <div className="choices">{options.map(([v, label]) => <label key={v} className="choice"><input type="radio" name={name} checked={v === value} onChange={() => onPick(v)} /><span>{label}</span></label>)}</div>
    </fieldset>
  );
}

/** The same planner the app uses, so what a visitor sees here is what they get. */
export default function PlanBuilder() {
  const { signedIn } = useStore();
  const go = useNavigate();
  const [goal, setGoal] = useState<Goal>("build-muscle");
  const [equipment, setEquipment] = useState<Equipment>("dumbbell");
  const [length, setLength] = useState<Length>("classic");
  const [count, setCount] = useState(4);
  const [picked, setPicked] = useState<Day>("mon");
  const plan = useMemo(() => draftPlan({ goal, equipment, length, days: spreadDays(count), level: "intermediate" }), [goal, equipment, length, count]);
  const day = plan[picked] ? picked : planDays(plan)[0];
  const shown = plan[day]!;
  const start = () => { saveDraft({ goal, equipment, length, days: spreadDays(count) }); go(signedIn ? "/setup" : "/auth?mode=signup"); };

  return (
    <div>
      <div className="grid gap-6 md:grid-cols-2">
        <Pick<Goal> legend="My goal" name="l-goal" options={GOALS} value={goal} onPick={setGoal} />
        <Pick<Equipment> legend="I have" name="l-kit" options={KIT} value={equipment} onPick={setEquipment} />
        <Pick<Length> legend="Each workout" name="l-length" options={LENGTHS} value={length} onPick={setLength} />
        <label className="block font-medium">Days a week: {count}
          <input type="range" min={1} max={7} value={count} onChange={(e) => setCount(Number(e.target.value))} className="mt-2 block h-11 w-full max-w-[420px] cursor-pointer" />
        </label>
      </div>
      <div className="mt-10"><WeekCards plan={plan} logs={[]} since={dateKey(new Date())} selected={day} onSelect={(d) => plan[d] && setPicked(d)} /></div>
      <div className="mt-10">
        <h3 className="!text-2xl" aria-live="polite">{DAY_NAME[day]}: {shown.title}</h3>
        <ul className="mt-5 grid gap-x-14 sm:grid-cols-2">
          {shown.items.map((i) => <li key={i.ex} className="flex justify-between gap-4 border-t border-line py-3"><span>{exerciseName(i.ex)}</span><strong className="shrink-0">{i.sets} × {amount(i.ex, i.reps)}</strong></li>)}
        </ul>
      </div>
      <div className="mt-10 flex flex-wrap items-center gap-x-6 gap-y-3">
        <button className="btn btn-main btn-big" onClick={start}>Use this week<ArrowRight aria-hidden /></button>
        <p className="quiet">We ask how active you are next, then adjust the sets.</p>
      </div>
    </div>
  );
}
