import { useEffect } from "react";

/** Keeps a phone's screen on while this is on the page, where the browser allows it. */
export const useAwake = () => useEffect(() => {
  let lock: WakeLockSentinel | null = null, stop = false;
  const ask = () => { if (!document.hidden) navigator.wakeLock?.request("screen").then((l) => { if (stop) l.release(); else lock = l; }).catch(() => {}); };
  ask();
  // The browser drops the lock when the tab is hidden.
  document.addEventListener("visibilitychange", ask);
  return () => { stop = true; document.removeEventListener("visibilitychange", ask); lock?.release().catch(() => {}); };
}, []);
