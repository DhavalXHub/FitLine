import { Download } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import ProfileForm from "@/components/ProfileForm";
import { num } from "@/lib/format";
import { isInstalled, useInstall } from "@/lib/install";
import { DAY_NAME, dateKey, planDays } from "@/lib/plan";
import { bmi, dailyNeeds } from "@/lib/progress";
import { useStore } from "@/lib/store";

export default function Profile() {
  const { profile, plan, saveProfile, logout, user, demo } = useStore();
  const go = useNavigate(), install = useInstall();
  const days = planDays(plan), index = bmi(profile.weight, profile.height), needs = dailyNeeds(profile, days.length);
  // No calorie targets for under-18s, and never below a commonly used safe minimum.
  const goalKcal = needs && profile.age! >= 18 && Math.max(1500, { "lose-weight": needs - 400, "build-muscle": needs + 250, "stay-fit": needs, "improve-endurance": needs }[profile.fitnessGoal ?? "stay-fit"]);
  return (
    <div className="grid gap-14 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
      <div>
        <h1 className="mb-8">Your profile</h1>
        <ProfileForm key={`${profile.weight}`} initial={profile} submit="Save profile" onSubmit={({ profile: p }) => {
          const today = dateKey(new Date());
          const weighed = p.weight && p.weight !== profile.weight ? { weights: [...(profile.weights ?? []).filter((w) => w.d !== today), { d: today, kg: p.weight }].slice(-300) } : {};
          saveProfile({ ...p, ...weighed });
          toast.success("Profile saved", { description: "Your plan stays the same. Change its days and exercises in My plan." });
        }} />
      </div>
      <aside className="grid content-start gap-10">
        <section>
          <h2 className="mb-4">Your body numbers</h2>
          {needs ? (
            <dl className="rows">
              {[["BMI", index!.toFixed(1)], ["Calories you use a day", `${num(needs)} kcal`], ...(goalKcal ? [["Calories to eat for your goal", `${num(goalKcal)} kcal`]] : [])].map(([k, v]) => <div key={k} className="flex justify-between gap-4 py-3"><dt>{k}</dt><dd className="shrink-0 font-bold">{v}</dd></div>)}
            </dl>
          ) : <p>Add your age, height and weight to see your daily energy estimate.</p>}
          <p className="quiet small mt-3">Estimates for healthy adults, from the Mifflin-St Jeor formula and your planned training days.</p>
        </section>
        <section className="grid justify-items-start gap-3">
          <h2>Training days</h2>
          <p>{days.length ? days.map((d) => DAY_NAME[d]).join(", ") : "None yet"}</p>
          <Link className="btn" to="/week">Change my days</Link>
        </section>
        {!isInstalled() && (
          <section className="grid justify-items-start gap-3">
            <h2>FitLine on your phone</h2>
            {install ? <><p>Install it to open FitLine from your home screen, full screen.</p><button className="btn" onClick={install}><Download aria-hidden />Install FitLine</button></>
              : <p>Open this site on your phone. On iPhone, press Share, then “Add to Home Screen”. On Android, open the browser menu and press “Install app”.</p>}
          </section>
        )}
        <section className="grid justify-items-start gap-3">
          <h2>Account</h2>
          <p className="[overflow-wrap:anywhere]">{user?.email ?? (demo ? "Demo with sample data" : "No account. Your plan is saved only in this browser.")}</p>
          {!user && <Link className="btn btn-main" to="/auth?mode=signup">Create an account</Link>}
          <button className="btn" onClick={async () => { if (!user && !demo && !confirm("Delete your plan and history from this browser? This cannot be undone.")) return; await logout(); go("/"); }}>{user ? "Sign out" : demo ? "Leave the demo" : "Delete my plan from this browser"}</button>
        </section>
      </aside>
    </div>
  );
}
