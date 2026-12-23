import { BarChart3, CalendarDays, Dumbbell, Home, MessageSquare, User } from "lucide-react";
import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import { useStore } from "@/lib/store";
import Logo from "./Logo";

const links = [
  ["/dashboard", "Today", Home], ["/week", "My plan", CalendarDays], ["/exercises", "Exercises", Dumbbell], ["/progress", "Progress", BarChart3],
  ["/coach", "Coach", MessageSquare], ["/profile", "Profile", User],
] as const;

export default function Shell() {
  const { demo, local, unsynced, logout } = useStore();
  const go = useNavigate();
  return (
    <div className="min-h-screen pb-28 md:pb-16">
      <a href="#main" className="btn btn-main sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50">Skip to content</a>
      <header className="border-b border-line">
        {local && (
          <p className="small border-b border-line bg-paper px-4 py-2 text-center">
            {demo ? "This is a demo with sample data. " : "Your plan is saved only in this browser. "}
            <Link className="link" to="/auth?mode=signup">{demo ? "Create your own plan" : "Create an account to keep it"}</Link>
            {demo && <>{" "}or <button className="link" onClick={async () => { await logout(); go("/"); }}>leave the demo</button></>}
          </p>
        )}
        {unsynced && (
          <p role="status" className="small border-b border-line bg-raised px-4 py-2 text-center">
            Your changes are saved on this device, but not to your online account yet.{" "}
            <button className="link" onClick={() => location.reload()}>Try again</button>
          </p>
        )}
        <div className="wrap flex items-center justify-between py-3">
          <Link to="/dashboard" aria-label="FitLine, today"><Logo /></Link>
          <nav aria-label="Main" className="tabs hidden gap-1 md:flex">{links.map(([to, label, Icon]) => <NavLink key={to} to={to}><Icon size={18} aria-hidden />{label}</NavLink>)}</nav>
        </div>
      </header>
      <main id="main" className="wrap pt-6 md:pt-10"><Outlet /></main>
      <nav aria-label="Main" className="tabs fixed inset-x-0 bottom-0 z-40 grid grid-cols-6 border-t border-line bg-chalk p-1 pb-[max(4px,env(safe-area-inset-bottom))] md:hidden">
        {links.map(([to, label, Icon]) => <NavLink key={to} to={to} className="!min-h-[58px] flex-col !gap-1 !px-0 text-[0.6875rem]"><Icon size={22} aria-hidden />{label}</NavLink>)}
      </nav>
    </div>
  );
}
