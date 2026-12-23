import type { Equipment } from "./exercises";
import type { Day, Goal, Length } from "./plan";

/** Choices made on the landing page, carried through sign-up into setup. */
export interface Draft { goal: Goal; equipment: Equipment; length: Length; days: Day[] }
const KEY = "fitline:draft";
export const saveDraft = (d: Draft) => sessionStorage.setItem(KEY, JSON.stringify(d));
export const readDraft = (): Draft | null => { try { return JSON.parse(sessionStorage.getItem(KEY) ?? "null"); } catch { return null; } };
export const clearDraft = () => sessionStorage.removeItem(KEY);
