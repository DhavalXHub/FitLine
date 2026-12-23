import { createRoot } from "react-dom/client";
import App from "./App";
import "./index.css";
import { listenForInstall } from "./lib/install";

listenForInstall();
// After a new release, a page left open asks for files that no longer exist. One reload fetches the new version.
window.addEventListener("vite:preloadError", (e) => {
  if (!navigator.onLine || Date.now() - Number(sessionStorage.getItem("fitline:reloaded")) < 15_000) return;
  sessionStorage.setItem("fitline:reloaded", String(Date.now()));
  e.preventDefault();
  location.reload();
});
createRoot(document.getElementById("root")!).render(<App />);
