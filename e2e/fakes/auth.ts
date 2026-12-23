/** Stands in for firebase/auth in the browser tests. Accounts are kept in localStorage, so reloads behave like the real thing. */
interface Account { uid: string; email: string; password: string; displayName: string | null; last: string }
const read = <T>(k: string, or: T): T => JSON.parse(localStorage.getItem(k) ?? "null") ?? or;
const save = (k: string, v: unknown) => localStorage.setItem(k, JSON.stringify(v));
const fail = (code: string) => { throw Object.assign(new Error(code), { code }); };
const accounts = () => read<Account[]>("fake:accounts", []);
const view = (a: Account) => ({ uid: a.uid, email: a.email, displayName: a.displayName, metadata: { lastSignInTime: a.last }, getIdToken: async () => `token-${a.uid}` });

export type User = ReturnType<typeof view>;
export type AuthProvider = object;
const watchers = new Set<(u: User | null) => void>();
const auth = { currentUser: null as User | null };
const set = (a: Account | null) => { auth.currentUser = a && view(a); if (a) save("fake:me", a.uid); else localStorage.removeItem("fake:me"); watchers.forEach((w) => w(auth.currentUser)); };
export const getAuth = () => { const me = accounts().find((a) => a.uid === read("fake:me", "")); auth.currentUser = me ? view(me) : null; return auth; };
export const onAuthStateChanged = (_: unknown, f: (u: User | null) => void) => { watchers.add(f); setTimeout(() => f(auth.currentUser)); return () => watchers.delete(f); };
const enter = (a: Account) => { const now = { ...a, last: new Date().toUTCString() }; save("fake:accounts", [...accounts().filter((x) => x.uid !== a.uid), now]); set(now); };
export const createUserWithEmailAndPassword = async (_: unknown, email: string, password: string) => {
  if (accounts().some((a) => a.email === email)) fail("auth/email-already-in-use");
  enter({ uid: `u${accounts().length + 1}`, email, password, displayName: null, last: "" });
};
export const signInWithEmailAndPassword = async (_: unknown, email: string, password: string) => enter(accounts().find((a) => a.email === email && a.password === password) ?? fail("auth/invalid-credential")!);
export const signInWithPopup = async () => enter(accounts().find((a) => a.email === "google@example.com") ?? { uid: "g1", email: "google@example.com", password: "", displayName: "Gita Rao", last: "" });
export const sendPasswordResetEmail = async () => {};
/** The real one tells the app first and finishes later. */
export const signOut = async () => { set(null); await new Promise((r) => setTimeout(r, 150)); };
export const deleteUser = async (u: User) => { save("fake:accounts", accounts().filter((a) => a.uid !== u.uid)); set(null); await new Promise((r) => setTimeout(r, 150)); };
export class GoogleAuthProvider { setCustomParameters() {} }
export class GithubAuthProvider {}
export class OAuthProvider {}
export const connectAuthEmulator = () => {};
