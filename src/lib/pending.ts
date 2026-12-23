import type { Log } from "./progress";
import type { Profile } from "./store";

/** Changes made while signed in that the server has not accepted yet. They stay on this device until it does. */
export interface Pending { profile: Partial<Profile>; logs: Log[]; removed: string[] }
export const noPending = (): Pending => ({ profile: {}, logs: [], removed: [] });
export const isEmpty = (p: Pending) => !Object.keys(p.profile).length && !p.logs.length && !p.removed.length;

const key = (uid: string) => `fitline:pending:${uid}`;
export const readPending = (uid: string): Pending => {
  try { return { ...noPending(), ...JSON.parse(localStorage.getItem(key(uid)) ?? "{}") }; } catch { return noPending(); }
};
export const writePending = (uid: string, p: Pending) => {
  if (isEmpty(p)) localStorage.removeItem(key(uid));
  else localStorage.setItem(key(uid), JSON.stringify(p));
};

/** What the screen shows: the server's data with waiting changes on top. */
export const withPending = (profile: Profile, logs: Log[], p: Pending) => {
  const waiting = new Set(p.logs.map((l) => l.id));
  return {
    profile: { ...profile, ...p.profile },
    logs: [...logs.filter((l) => !waiting.has(l.id)), ...p.logs].filter((l) => !p.removed.includes(l.id)),
  };
};

/** Forget profile fields the server accepted, unless they were changed again in the meantime. */
export const settleProfile = (p: Pending, sent: Partial<Profile>): Pending => ({
  ...p,
  profile: Object.fromEntries(Object.entries(p.profile).filter(([k, v]) =>
    !(k in sent) || JSON.stringify(v) !== JSON.stringify(sent[k as keyof Profile]))),
});
