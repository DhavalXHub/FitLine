/** Stands in for firebase/firestore. `fake:mode` in localStorage can be "deny" (rules refuse) or "offline" (nothing reaches the server). */
type Data = Record<string, any>;
const db = (): Record<string, Data> => JSON.parse(localStorage.getItem("fake:db") ?? "{}");
const mode = () => localStorage.getItem("fake:mode") ?? "";
const watchers = new Set<() => void>();
const write = (change: (d: Record<string, Data>) => void) => {
  if (mode() === "deny") return Promise.reject(Object.assign(new Error("denied"), { code: "permission-denied" }));
  if (mode() === "offline") return new Promise<void>(() => {});
  const d = db(); change(d); localStorage.setItem("fake:db", JSON.stringify(d)); setTimeout(() => watchers.forEach((w) => w()));
  return Promise.resolve();
};
/** The real database refuses undefined values and lists directly inside lists. */
const check = (v: any, path = ""): void => {
  if (v === undefined) throw new Error(`Unsupported field value: undefined (${path})`);
  if (Array.isArray(v)) v.forEach((x, i) => { if (Array.isArray(x)) throw new Error(`Nested arrays are not supported (${path})`); check(x, `${path}[${i}]`); });
  else if (v && typeof v === "object") Object.entries(v).forEach(([k, x]) => check(x, `${path}.${k}`));
};
type Ref = { path: string; many: boolean };
export const doc = (at: any, ...parts: string[]): Ref => ({ path: [at?.path, ...parts].filter(Boolean).join("/"), many: false });
export const collection = (at: any, ...parts: string[]): Ref => ({ ...doc(at, ...parts), many: true });
export const serverTimestamp = () => "server-time";
export const setDoc = (r: Ref, data: Data, o?: { mergeFields?: string[] }) => {
  check(data);
  return write((d) => { d[r.path] = o?.mergeFields ? { ...d[r.path], ...Object.fromEntries(o.mergeFields.map((k) => [k, data[k]])) } : data; });
};
export const deleteDoc = (r: Ref) => write((d) => { delete d[r.path]; });
export const onSnapshot = (r: Ref, ...rest: any[]) => {
  const [next, fail] = rest.filter((x) => typeof x === "function");
  const tell = () => {
    if (mode() === "deny") return fail(Object.assign(new Error("denied"), { code: "permission-denied" }));
    const metadata = { fromCache: mode() === "offline" }, d = metadata.fromCache ? {} : db();
    const wrap = (id: string, v?: Data) => ({ id, exists: () => !!v, data: () => v, metadata });
    if (r.many) next({ metadata, docs: Object.entries(d).filter(([k]) => k.startsWith(`${r.path}/`)).map(([k, v]) => wrap(k.split("/").pop()!, v)) });
    else next(wrap(r.path.split("/").pop()!, d[r.path]));
  };
  watchers.add(tell); setTimeout(tell);
  return () => { watchers.delete(tell); };
};
export const initializeFirestore = () => ({ path: "" });
export const persistentLocalCache = () => ({});
export const persistentMultipleTabManager = () => ({});
export const connectFirestoreEmulator = () => {};
