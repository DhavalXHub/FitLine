import { createRoot } from "react-dom/client";
import App from "./App";
import "./index.css";
import { listenForInstall } from "./lib/install";

listenForInstall();
createRoot(document.getElementById("root")!).render(<App />);
