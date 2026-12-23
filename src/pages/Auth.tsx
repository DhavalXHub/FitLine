import { useState, type FormEvent, type ReactNode } from "react";
import { createUserWithEmailAndPassword, GithubAuthProvider, GoogleAuthProvider, OAuthProvider, sendPasswordResetEmail, signInWithEmailAndPassword, signInWithPopup, type AuthProvider } from "firebase/auth";
import { Eye, EyeOff, Github } from "lucide-react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import photo from "@/assets/hero-fitness.jpg";
import Logo from "@/components/Logo";
import { auth, firebaseReady } from "@/lib/firebase";
import { NAME_KEY, useStore } from "@/lib/store";

const NOT_READY = "is not switched on for this site yet. You can start without an account below, and keep your progress when you sign up later.";
const MESSAGES: Record<string, string> = {
  "auth/invalid-credential": "That email and password do not match. Try again, or create an account.",
  "auth/user-not-found": "That email and password do not match. Try again, or create an account.",
  "auth/wrong-password": "That email and password do not match. Try again, or create an account.",
  "auth/email-already-in-use": "That email already has an account. Choose “Sign in” above.",
  "auth/weak-password": "Use at least 6 characters for the password.",
  "auth/invalid-email": "Check the email address.",
  "auth/too-many-requests": "Too many tries. Wait a few minutes, or reset your password.",
  "auth/network-request-failed": "No connection. Check your internet and try again.",
  "auth/popup-blocked": "Your browser blocked the sign-in window. Allow pop-ups and try again.",
  "auth/account-exists-with-different-credential": "That email already has an account made another way. Use the way you signed up with first.",
};
const OFF = ["auth/operation-not-allowed", "auth/configuration-not-found", "auth/admin-restricted-operation", "auth/unauthorized-domain"];

const GoogleLogo = () => (
  <svg viewBox="0 0 48 48" aria-hidden><path fill="#FFC107" d="M43.6 20.1H42V20H24v8h11.3A12 12 0 1 1 24 12c3 0 5.8 1.2 7.9 3l5.7-5.7A20 20 0 1 0 44 24c0-1.300-.1-2.700-.4-3.900z"/><path fill="#FF3D00" d="m6.300 14.700 6.600 4.800A12 12 0 0 1 24 12c3 0 5.800 1.200 7.900 3l5.700-5.700A20 20 0 0 0 6.300 14.700z"/><path fill="#4CAF50" d="M24 44c5.200 0 9.900-2 13.400-5.200l-6.200-5.200A12 12 0 0 1 12.700 28l-6.500 5A20 20 0 0 0 24 44z"/><path fill="#1976D2" d="M43.600 20.100H42V20H24v8h11.300a12 12 0 0 1-4.100 5.600l6.200 5.200C37 39.200 44 34 44 24c0-1.300-.1-2.700-.4-3.900z"/></svg>
);

const google = () => {
  const p = new GoogleAuthProvider();
  p.setCustomParameters({ prompt: "select_account" });
  return p;
};
const PROVIDERS: Record<string, { label: string; logo: ReactNode; make: () => AuthProvider }> = {
  google: { label: "Google", logo: <GoogleLogo />, make: google },
  github: { label: "GitHub", logo: <Github aria-hidden />, make: () => new GithubAuthProvider() },
  microsoft: {
    label: "Microsoft", make: () => new OAuthProvider("microsoft.com"),
    logo: <svg viewBox="0 0 20 20" aria-hidden><path fill="#F25022" d="M0 0h9.500v9.500H0z" /><path fill="#7FBA00" d="M10.500 0H20v9.500h-9.500z" /><path fill="#00A4EF" d="M0 10.500h9.500V20H0z" /><path fill="#FFB900" d="M10.500 10.500H20V20h-9.500z" /></svg>,
  },
};
// Only list a provider after it is switched on in Firebase, so visitors never meet a dead button.
const offered = String(import.meta.env.VITE_AUTH_PROVIDERS || "google").split(",").map((x) => PROVIDERS[x.trim()]).filter(Boolean);

export default function Auth() {
  const [params, setParams] = useSearchParams();
  const signup = params.get("mode") !== "signin";
  const { startGuest, hasPlan } = useStore();
  const go = useNavigate();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);

  const attempt = async (what: string, work: () => Promise<unknown>, done?: string) => {
    setBusy(true); setNote(null);
    try { await work(); if (done) setNote({ ok: true, text: done }); }
    catch (e: any) {
      const code = e?.code ?? "";
      if (code !== "auth/popup-closed-by-user" && code !== "auth/cancelled-popup-request")
        setNote({ ok: false, text: OFF.includes(code) || !firebaseReady ? `${what} ${NOT_READY}` : MESSAGES[code] ?? "That did not work. Try again." });
      if (OFF.includes(code)) console.error(`${code}: enable this method in Firebase Console > Authentication > Sign-in method.`);
    }
    finally { setBusy(false); }
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (signup && name.trim()) sessionStorage.setItem(NAME_KEY, name.trim());
    attempt("Email sign-in", () => (signup ? createUserWithEmailAndPassword : signInWithEmailAndPassword)(auth, email, password));
  };
  const tab = (mode: string, label: string, on: boolean) => (
    <button type="button" aria-pressed={on} className={`min-h-[44px] rounded font-medium ${on ? "bg-raised" : "quiet hover:text-ink"}`} onClick={() => { setNote(null); setParams({ mode }, { replace: true }); }}>{label}</button>
  );

  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <aside className="relative hidden bg-paper lg:block">
        <img src={photo} alt="" className="photo absolute inset-0 h-full w-full object-cover object-right" />
      </aside>
      <main className="wrap max-w-[520px] py-6 lg:self-center">
        <Link to="/" aria-label="FitLine home"><Logo /></Link>
        <h1 className="mt-8">{signup ? "Create your account" : "Welcome back"}</h1>
        <p className="quiet mb-6 mt-2">{signup ? "Then answer six quick questions and get your plan." : "Sign in to pick up where you left off."}</p>
        <div className="mb-6 grid grid-cols-2 gap-1 rounded-[var(--r)] border border-line p-1">{tab("signup", "Create account", signup)}{tab("signin", "Sign in", !signup)}</div>
        <div className="grid gap-3">
          {offered.map(({ label, logo, make }) => (
            <button key={label} type="button" className="btn btn-big w-full" disabled={busy} onClick={() => attempt(`${label} sign-in`, () => signInWithPopup(auth, make()))}>{logo}Continue with {label}</button>
          ))}
        </div>
        <p className="quiet my-5 flex items-center gap-4 before:h-px before:flex-1 before:bg-line after:h-px after:flex-1 after:bg-line">or use your email</p>
        <form className="grid gap-4" onSubmit={submit}>
          {signup && <label className="field">Your name<input className="input" autoComplete="name" maxLength={60} value={name} onChange={(e) => setName(e.target.value)} /></label>}
          <label className="field">Email<input className="input" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></label>
          <div className="field">
            <label htmlFor="pw">Password{signup && <span className="quiet font-normal"> (at least 6 characters)</span>}</label>
            <div className="relative">
              <input id="pw" className="input pr-14" type={show ? "text" : "password"} autoComplete={signup ? "new-password" : "current-password"} minLength={6} required value={password} onChange={(e) => setPassword(e.target.value)} />
              <button type="button" className="btn btn-icon absolute right-0 top-0 !bg-transparent" aria-label={show ? "Hide password" : "Show password"} onClick={() => setShow(!show)}>{show ? <EyeOff /> : <Eye />}</button>
            </div>
          </div>
          {note && <p role={note.ok ? "status" : "alert"} className={`notice ${note.ok ? "" : "text-danger"}`}>{note.text}</p>}
          <button className="btn btn-main btn-big" disabled={busy}>{busy ? "Please wait" : signup ? "Create account" : "Sign in"}</button>
          {!signup && <button type="button" className="link justify-self-start py-2" disabled={busy} onClick={() => email ? attempt("Email sign-in", () => sendPasswordResetEmail(auth, email), "If that email has an account, a reset link is on its way.") : setNote({ ok: false, text: "Type your email above first, then press this again." })}>I forgot my password</button>}
        </form>
        <div className="mt-6 border-t border-line pt-5">
          <button className="link py-2" onClick={() => { startGuest(); go(hasPlan ? "/dashboard" : "/setup"); }}>Start without an account</button>
          <p className="quiet small">Your plan is kept in this browser. Sign up later and it moves with you.</p>
          <p className="quiet small mt-3"><Link className="link" to="/privacy">How we use your data</Link></p>
        </div>
      </main>
    </div>
  );
}
