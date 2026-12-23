import { deleteApp, initializeApp, type FirebaseApp } from "firebase/app";
import { collection, collectionGroup, connectFirestoreEmulator, deleteDoc, doc, getDoc, getDocs, getFirestore, setDoc, setLogLevel } from "firebase/firestore";
import { afterAll, beforeEach, describe, expect, it } from "vitest";

/** Runs against firestore.rules, loaded by Firebase's emulator. Start it with `npm run test:firebase`. */
const PROJECT = "demo-fitline", BASE = `http://127.0.0.1:8080/v1/projects/${PROJECT}/databases/(default)/documents`;
const apps: FirebaseApp[] = [];
const as = (who?: string) => {
  const app = initializeApp({ projectId: PROJECT, apiKey: "test" }, `app${apps.length}`), db = getFirestore(app);
  apps.push(app);
  connectFirestoreEmulator(db, "127.0.0.1", 8080, who ? { mockUserToken: { sub: who } } : {});
  return db;
};
/** Writes past the rules, the way the server's own tools can. */
const seed = async (path: string) => { const r = await fetch(`${BASE}/${path}`, { method: "PATCH", headers: { Authorization: "Bearer owner" }, body: JSON.stringify({ fields: { n: { integerValue: 1 } } }) }); if (!r.ok) throw new Error(await r.text()); };
const assertSucceeds = (p: Promise<unknown>) => expect(p.then(() => "allowed", (e) => e.code)).resolves.toBe("allowed");
const assertFails = (p: Promise<unknown>) => expect(p.then(() => "allowed", (e) => e.code)).resolves.toBe("permission-denied");

setLogLevel("silent");
beforeEach(async () => { await seed("users/asha"); await seed("users/asha/completions/one"); });
afterAll(() => Promise.all(apps.map(deleteApp)));

describe("the owner", () => {
  it("reads, changes and deletes their profile", async () => {
    const me = doc(as("asha"), "users/asha");
    await assertSucceeds(getDoc(me)); await assertSucceeds(setDoc(me, { weight: 61 })); await assertSucceeds(deleteDoc(me));
  });
  it("reads, adds and deletes their workouts", async () => {
    const db = as("asha");
    await assertSucceeds(getDocs(collection(db, "users/asha/completions")));
    await assertSucceeds(setDoc(doc(db, "users/asha/completions/two"), { minutes: 20 }));
    await assertSucceeds(deleteDoc(doc(db, "users/asha/completions/one")));
  });
  it("can start a new profile", () => assertSucceeds(setDoc(doc(as("ravi"), "users/ravi"), { weight: 70 })));
});
describe.each([["another person", "ravi"], ["someone signed out", undefined]])("%s", (_, who) => {
  it("cannot read, change or delete a profile", async () => {
    const d = doc(as(who), "users/asha");
    await assertFails(getDoc(d)); await assertFails(setDoc(d, { weight: 1 })); await assertFails(deleteDoc(d));
  });
  it("cannot read, add or delete workouts", async () => {
    const db = as(who);
    await assertFails(getDocs(collection(db, "users/asha/completions")));
    await assertFails(setDoc(doc(db, "users/asha/completions/two"), { minutes: 1 }));
    await assertFails(deleteDoc(doc(db, "users/asha/completions/one")));
  });
  it("cannot list people or search everyone's workouts", async () => {
    await assertFails(getDocs(collection(as(who), "users"))); await assertFails(getDocs(collectionGroup(as(who), "completions")));
  });
  it("cannot use any other part of the database", async () => {
    await assertFails(setDoc(doc(as(who), "other/x"), { a: 1 })); await assertFails(getDoc(doc(as(who), "other/x")));
    await assertFails(setDoc(doc(as(who), "users/asha/other/x"), { a: 1 }));
  });
});
