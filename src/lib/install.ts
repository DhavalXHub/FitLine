import { useSyncExternalStore } from "react";

interface InstallEvent extends Event { prompt: () => Promise<void> }
let waiting: InstallEvent | null = null;
const tell = new Set<() => void>();
const set = (e: InstallEvent | null) => { waiting = e; tell.forEach((f) => f()); };

/** Runs once at start-up, because the browser offers installation early and only once. */
export const listenForInstall = () => {
  window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); set(e as InstallEvent); });
  window.addEventListener("appinstalled", () => set(null));
  if (import.meta.env.PROD && "serviceWorker" in navigator) window.addEventListener("load", () => navigator.serviceWorker.register("/sw.js").catch(console.error));
};
export const isInstalled = () => matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;
/** A function that opens the browser's install window, when it offers one. */
export const useInstall = () => {
  const e = useSyncExternalStore((f) => { tell.add(f); return () => tell.delete(f); }, () => waiting);
  return e && (async () => { await e.prompt(); set(null); });
};
