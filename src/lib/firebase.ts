import { initializeApp } from "firebase/app";
import { connectAuthEmulator, getAuth } from "firebase/auth";
import { connectFirestoreEmulator, initializeFirestore, persistentLocalCache, persistentMultipleTabManager } from "firebase/firestore";

// Each value is read by its full name on purpose. Reading import.meta.env dynamically makes Vite
// copy every VITE_ variable into the public bundle.
const config = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

export const firebaseReady = [config.apiKey, config.projectId, config.appId].every((v) => v && !v.includes("your_"));
if (!firebaseReady) console.error("Firebase is not configured. Copy .env.example to .env.local and fill it in. Demo mode still works.");

const app = initializeApp(firebaseReady ? config : { apiKey: "missing", projectId: "missing", appId: "missing" });
export const auth = getAuth(app);
// The cache keeps the app usable offline and sends changes when the connection returns.
export const db = initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) });
// Only in the build made by `npm run test:firebase`. Other builds leave this out.
if (import.meta.env.MODE === "emulator") {
  connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
  connectFirestoreEmulator(db, "127.0.0.1", 8080);
}
