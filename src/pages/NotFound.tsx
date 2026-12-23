import { Link } from "react-router-dom";
import Logo from "@/components/Logo";
import { useStore } from "@/lib/store";

export default function NotFound() {
  const { signedIn } = useStore();
  return (
    <div className="wrap py-5">
      <header><Link to="/" aria-label="FitLine home"><Logo /></Link></header>
      <main className="grid min-h-[70vh] content-center justify-items-start gap-5">
        <h1>This page does not exist</h1>
        <p className="quiet text-lg">The address may be old or mistyped. Nothing of yours is lost.</p>
        <div className="mt-3 flex flex-wrap gap-3">
          {signedIn && <Link className="btn btn-main btn-big" to="/dashboard">Go to today</Link>}
          <Link className={`btn btn-big ${signedIn ? "" : "btn-main"}`} to="/">Go to the home page</Link>
        </div>
      </main>
    </div>
  );
}
