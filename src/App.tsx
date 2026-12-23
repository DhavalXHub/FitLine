import { Component, lazy, Suspense, useEffect, type ReactNode } from "react";
import { BrowserRouter, Navigate, Outlet, Route, Routes, useLocation } from "react-router-dom";
import { Toaster } from "sonner";
import { StoreProvider, useStore } from "./lib/store";
import Shell from "./components/Shell";
import Landing from "./pages/Landing";

const Auth = lazy(() => import("./pages/Auth"));
const Setup = lazy(() => import("./pages/Setup"));
const Today = lazy(() => import("./pages/Today"));
const Week = lazy(() => import("./pages/Week"));
const Session = lazy(() => import("./pages/Session"));
const Exercises = lazy(() => import("./pages/Exercises"));
const NewPlan = lazy(() => import("./pages/NewPlan"));
const Progress = lazy(() => import("./pages/Progress"));
const Coach = lazy(() => import("./pages/Coach"));
const TryForm = lazy(() => import("./pages/TryForm"));
const Profile = lazy(() => import("./pages/Profile"));
const NotFound = lazy(() => import("./pages/NotFound"));

const Loading = () => <p className="wrap quiet py-16" role="status">Loading</p>;

class Boundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(e: unknown) { console.error(e); }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main className="wrap grid justify-items-start gap-4 py-16">
        <h1>This page broke</h1>
        <p>Your saved data is safe. Reload to carry on.</p>
        <button className="btn btn-main" onClick={() => location.assign("/dashboard")}>Reload</button>
      </main>
    );
  }
}

const Private = () => {
  const { ready, signedIn, hasPlan } = useStore();
  const { pathname } = useLocation();
  if (!ready) return <Loading />;
  if (!signedIn) return <Navigate to="/auth" replace />;
  if (!hasPlan && pathname === "/dashboard") return <Navigate to="/setup" replace />;
  return <Outlet />;
};
const SignedOut = ({ children }: { children: ReactNode }) => {
  const { ready, user } = useStore();
  if (!ready) return <Loading />;
  return user ? <Navigate to="/dashboard" replace /> : children;
};
const TITLES: Record<string, string> = {
  "/": "FitLine: a trainer that watches your form", "/auth": "Your account", "/try": "Try the form check", "/setup": "Make your plan", "/workout-session": "Workout", "/dashboard": "Today", "/week": "My plan",
  "/exercises": "Exercises", "/new-plan": "New plan", "/progress": "Progress", "/coach": "Coach", "/profile": "Profile",
};
const PageChange = () => {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
    document.title = pathname === "/" ? TITLES["/"] : `${TITLES[pathname] ?? "Page not found"} | FitLine`;
  }, [pathname]);
  return null;
};

export default function App() {
  return (
    <Boundary>
      <StoreProvider>
        <BrowserRouter>
          <PageChange />
          <Toaster position="top-center" theme="dark" offset={76} />
          <Suspense fallback={<Loading />}>
            <Routes>
              <Route path="/" element={<Landing />} />
              <Route path="/auth" element={<SignedOut><Auth /></SignedOut>} />
              <Route path="/try" element={<TryForm />} />
              <Route element={<Private />}>
                <Route path="/setup" element={<Setup />} />
                <Route path="/workout-session" element={<Session />} />
                <Route element={<Shell />}>
                  <Route path="/dashboard" element={<Today />} />
                  <Route path="/week" element={<Week />} />
                  <Route path="/exercises" element={<Exercises />} />
                  <Route path="/new-plan" element={<NewPlan />} />
                  <Route path="/progress" element={<Progress />} />
                  <Route path="/coach" element={<Coach />} />
                  <Route path="/profile" element={<Profile />} />
                </Route>
              </Route>
              <Route path="/daily-workout" element={<Navigate to="/dashboard" replace />} />
              <Route path="*" element={<NotFound />} />
            </Routes>
          </Suspense>
        </BrowserRouter>
      </StoreProvider>
    </Boundary>
  );
}
