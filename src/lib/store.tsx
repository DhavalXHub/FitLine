import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { deleteUser, onAuthStateChanged, signOut, type User } from "firebase/auth";
import { collection, deleteDoc, doc, onSnapshot, serverTimestamp, setDoc } from "firebase/firestore";
import { toast } from "sonner";
import { auth, db } from "./firebase";
import { demoState } from "./demo";
import type { Equipment } from "./exercises";
import { cleanPlan, dateKey, type Goal, type Length, type Level, type Plan } from "./plan";
import { noPending, isEmpty, readPending, settleProfile, withPending, writePending, type Pending } from "./pending";
import { normalizeLog, storedSet, type Log } from "./progress";
import { clearAllSaved } from "./saved";

export interface SavedPlan { id: string; name: string; plan: Plan }
export interface Profile {
  displayName?: string | null;
  email?: string | null;
  age?: number | null;
  gender?: "male" | "female" | "other" | null;
  height?: number | null;
  weight?: number | null;
  fitnessGoal?: Goal | null;
  experienceLevel?: Level | null;
  preferredWorkoutTime?: Length | null;
  workoutDays?: number | null;
  equipment?: Equipment | null;
  weights?: { d: string; kg: number }[];
  /** The plan in use. */
  plan?: Plan;
  /** Every saved plan, including the one in use. Missing for people who only ever had one. */
  plans?: SavedPlan[];
  planId?: string;
  /** Date key of the first plan, so earlier days are never called missed. */
  planSince?: string;
}

interface Store {
  ready: boolean;
  /** Signed in, but the account has not loaded for a while, usually because there is no connection. */
  late: boolean;
  user: User | null;
  /** No account: everything is kept in this browser. */
  local: boolean;
  /** Local, and showing sample data rather than the visitor's own. */
  demo: boolean;
  signedIn: boolean;
  /** The server refused a read or a write, so changes are only on this device for now. */
  unsynced: boolean;
  profile: Profile;
  plan: Plan;
  hasPlan: boolean;
  logs: Log[];
  saveProfile: (p: Partial<Profile>) => void;
  savePlan: (p: Plan) => void;
  plans: SavedPlan[];
  planId: string;
  /** Saves a new plan and starts using it. Existing plans are kept. */
  addPlan: (name: string, plan: Plan, details?: Partial<Profile>) => void;
  switchPlan: (id: string) => void;
  renamePlan: (id: string, name: string) => void;
  removePlan: (id: string) => void;
  addLog: (l: Omit<Log, "id">) => void;
  removeLog: (id: string) => void;
  startDemo: () => void;
  startGuest: () => void;
  logout: () => Promise<void>;
  /** Erases everything stored for this account, then the account. */
  deleteAccount: () => Promise<void>;
}

const Ctx = createContext<Store | null>(null);
// eslint-disable-next-line react-refresh/only-export-components -- the hook belongs with its provider
export const useStore = () => {
  const s = useContext(Ctx);
  if (!s) throw new Error("useStore must be used inside StoreProvider");
  return s;
};

let leftAt = 0;
/** True for a moment after signing out on purpose. Private pages then lead to the home page, not to sign-in. */
// eslint-disable-next-line react-refresh/only-export-components -- shares its state with the provider
export const justLeft = () => Date.now() - leftAt < 5000;

const DEMO = "fitline:demo";
/** The name typed at sign-up, kept until setup saves it. */
export const NAME_KEY = "fitline:name";
interface Local { profile: Profile; logs: Log[]; sample?: boolean }
const readDemo = (): Local | null => {
  try {
    const d = JSON.parse(localStorage.getItem(DEMO) ?? "null");
    // Anything that is not a saved copy of ours, such as a half-written one, counts as nothing saved.
    return d?.profile && typeof d.profile === "object" && Array.isArray(d.logs) ? d : null;
  } catch { return null; }
};
export const StoreProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [remote, setRemote] = useState<{ profile: Profile | null; logs: Log[] | null }>({ profile: null, logs: null });
  const [demoData, setDemoData] = useState(readDemo);
  const [pending, setPending] = useState<Pending>(noPending);
  const [unsynced, setUnsynced] = useState(false);
  const [late, setLate] = useState(false);
  const warned = useRef(false);

  const refused = useCallback((e: any) => {
    console.error("Firestore refused a request", e);
    if (e?.code === "permission-denied") console.error("Publish firestore.rules to this Firebase project. FIREBASE_SETUP.md, step 6, shows how.");
    setUnsynced(true);
    if (!warned.current) toast.warning("Your online account did not accept the change. It is kept on this device.");
    warned.current = true;
  }, []);

  /** Change the waiting list, on disk and on screen. */
  const queue = useCallback((uid: string, change: (p: Pending) => Pending) => {
    const next = change(readPending(uid));
    writePending(uid, next);
    if (auth.currentUser?.uid === uid) setPending(next);
  }, []);

  // Each change is queued before it is sent and leaves the queue only when the server accepts it.
  // Nothing is awaited: offline, Firestore sends it when the connection returns.
  const send = useCallback((u: User, p: Pending) => {
    const ref = doc(db, "users", u.uid);
    if (Object.keys(p.profile).length)
      setDoc(ref, { ...p.profile, uid: u.uid, email: u.email, updatedAt: serverTimestamp() }, { mergeFields: [...Object.keys(p.profile), "uid", "email", "updatedAt"] })
        .then(() => queue(u.uid, (q) => settleProfile(q, p.profile))).catch(refused);
    p.logs.forEach(({ id, ...l }) => setDoc(doc(ref, "completions", id), { ...l, completed: true, date: serverTimestamp() })
      .then(() => queue(u.uid, (q) => ({ ...q, logs: q.logs.filter((x) => x.id !== id) }))).catch(refused));
    p.removed.forEach((id) => deleteDoc(doc(ref, "completions", id))
      .then(() => queue(u.uid, (q) => ({ ...q, removed: q.removed.filter((x) => x !== id) }))).catch(refused));
  }, [queue, refused]);

  useEffect(() => onAuthStateChanged(auth, (u) => {
    setRemote({ profile: null, logs: null });
    setUser(u);
    setUnsynced(false);
    warned.current = false;
    setPending(u ? readPending(u.uid) : noPending());
    if (u && readDemo()?.sample !== false) { localStorage.removeItem(DEMO); setDemoData(null); }
    setAuthReady(true);
  }), []);

  useEffect(() => {
    if (!user) return;
    const ref = doc(db, "users", user.uid);
    const fail = (e: unknown) => {
      refused(e);
      setRemote((r) => ({ profile: r.profile ?? {}, logs: r.logs ?? [] }));
    };
    const waiting = readPending(user.uid);
    if (!isEmpty(waiting)) send(user, waiting);
    // Offline, an account this device has never seen looks like an empty one. Treating it as new would let a fresh plan replace the real one.
    const a = onSnapshot(ref, { includeMetadataChanges: true }, (s) => {
      if (s.metadata.fromCache && !s.exists()) return;
      setRemote((r) => ({ ...r, profile: (s.data() as Profile) ?? {} }));
    }, fail);
    const b = onSnapshot(collection(ref, "completions"), (s) =>
      setRemote((r) => ({ ...r, logs: s.docs.map((d) => normalizeLog(d.id, d.data())) })), fail);
    return () => { a(); b(); };
  }, [user, send, refused]);

  // Someone who started without an account keeps their plan and history when they sign up.
  useEffect(() => {
    const mine = readDemo();
    if (!user || !remote.profile || mine?.sample !== false) return;
    const moved: Pending = { profile: remote.profile.plan ? {} : mine.profile, logs: mine.logs, removed: [] };
    queue(user.uid, (q) => ({ ...q, profile: { ...moved.profile, ...q.profile }, logs: [...q.logs, ...moved.logs] }));
    localStorage.removeItem(DEMO);
    setDemoData(null);
    send(user, moved);
  }, [user, remote.profile, queue, send]);

  const waiting = !!user && !remote.profile;
  useEffect(() => {
    if (!waiting) return;
    const t = setTimeout(() => setLate(true), 8000);
    return () => { clearTimeout(t); setLate(false); };
  }, [waiting]);

  useEffect(() => { if (demoData) localStorage.setItem(DEMO, JSON.stringify(demoData)); }, [demoData]);

  const local = !user && !!demoData;
  const demo = local && demoData?.sample !== false;
  const source = useMemo(() => (local ? demoData : withPending(remote.profile ?? {}, remote.logs ?? [], pending)), [local, demoData, remote, pending]);

  const saveProfile = useCallback((change: Partial<Profile>) => {
    const p = change.plan && !source?.profile.plan ? { ...change, planSince: dateKey(new Date()) } : change;
    if (user) {
      queue(user.uid, (q) => ({ ...q, profile: { ...q.profile, ...p } }));
      send(user, { ...noPending(), profile: p });
    } else setDemoData((d) => d && { ...d, profile: { ...d.profile, ...p } });
  }, [user, source?.profile.plan, queue, send]);

  const addLog = useCallback((l: Omit<Log, "id">) => {
    const log: Log = { ...l, sets: l.sets.map(storedSet), id: `${l.dateKey}_${Date.now().toString(36)}` };
    if (user) {
      queue(user.uid, (q) => ({ ...q, logs: [...q.logs, log] }));
      send(user, { ...noPending(), logs: [log] });
    } else setDemoData((d) => d && { ...d, logs: [...d.logs, log] });
  }, [user, queue, send]);

  const removeLog = useCallback((id: string) => {
    if (user) {
      queue(user.uid, (q) => ({ ...q, logs: q.logs.filter((l) => l.id !== id), removed: [...q.removed, id] }));
      send(user, { ...noPending(), removed: [id] });
    } else setDemoData((d) => d && { ...d, logs: d.logs.filter((l) => l.id !== id) });
  }, [user, queue, send]);

  const value = useMemo<Store>(() => {
    const profile = source?.profile ?? {};
    const plans: SavedPlan[] = profile.plans?.length ? profile.plans : profile.plan ? [{ id: "first", name: "My plan", plan: profile.plan }] : [];
    const planId = plans.some((p) => p.id === profile.planId) ? profile.planId! : plans[0]?.id ?? "";
    const today = dateKey(new Date());
    const activate = (list: SavedPlan[], p: SavedPlan, details: Partial<Profile> = {}) => saveProfile({ ...details, plans: list, planId: p.id, plan: p.plan, planSince: today });
    return {
      user, local, demo, unsynced, late, signedIn: !!user || local,
      ready: authReady && (!user || (!!remote.profile && !!remote.logs && demoData?.sample !== false)),
      profile: { ...profile, displayName: profile.displayName ?? user?.displayName ?? null },
      plan: cleanPlan(profile.plan),
      hasPlan: !!profile.plan,
      logs: [...(source?.logs ?? [])].sort((a, b) => b.dateKey.localeCompare(a.dateKey) || b.id.localeCompare(a.id)),
      saveProfile, addLog, removeLog,
      plans, planId,
      savePlan: (plan) => saveProfile({ plan, plans: plans.length ? plans.map((p) => (p.id === planId ? { ...p, plan } : p)) : [{ id: "first", name: "My plan", plan }], planId: planId || "first" }),
      addPlan: (name, plan, details) => { const p = { id: Date.now().toString(36), name: name.trim().slice(0, 40) || "My plan", plan }; activate([...plans, p], p, details); },
      switchPlan: (id) => { const p = plans.find((x) => x.id === id); if (p && id !== planId) activate(plans, p); },
      renamePlan: (id, name) => saveProfile({ plans: plans.map((p) => (p.id === id ? { ...p, name: name.trim().slice(0, 40) || p.name } : p)), planId }),
      removePlan: (id) => { const rest = plans.filter((p) => p.id !== id); if (!rest.length) return; if (id === planId) activate(rest, rest[0]); else saveProfile({ plans: rest, planId }); },
      startDemo: () => setDemoData(demoState()),
      startGuest: () => setDemoData((d) => (d?.sample === false ? d : { sample: false, profile: {}, logs: [] })),
      logout: async () => {
        clearAllSaved();
        leftAt = Date.now();
        if (user) await signOut(auth);
        else { localStorage.removeItem(DEMO); setDemoData(null); }
      },
      deleteAccount: async () => {
        if (!user) return;
        if (!navigator.onLine) throw Object.assign(new Error("offline"), { code: "auth/network-request-failed" });
        // Firebase only deletes an account soon after sign-in. Check first, so the data is not erased and the account left behind.
        if (Date.now() - Date.parse(user.metadata.lastSignInTime ?? "") > 4 * 60_000) throw Object.assign(new Error("old sign-in"), { code: "auth/requires-recent-login" });
        const ref = doc(db, "users", user.uid);
        await Promise.all((remote.logs ?? []).map((l) => deleteDoc(doc(ref, "completions", l.id))));
        await deleteDoc(ref);
        writePending(user.uid, noPending());
        clearAllSaved();
        leftAt = Date.now();
        await deleteUser(user);
      },
    };
  }, [user, local, demo, unsynced, late, authReady, remote, demoData, source, saveProfile, addLog, removeLog]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
};
