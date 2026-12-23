import { defineConfig, loadEnv, type Plugin } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import hosting from "./vercel.json";

/** Serves /api/coach during development with the same handler Vercel runs in production. */
const coachApi = (mode: string): Plugin => ({
  name: "coach-api",
  configureServer(server) {
    const env = loadEnv(mode, __dirname, "");
    server.middlewares.use("/api/coach", async (req, res) => {
      try {
        const chunks: Buffer[] = [];
        for await (const c of req) chunks.push(c as Buffer);
        const { handleCoach } = await server.ssrLoadModule("/server/coach.ts");
        const out: Response = await handleCoach(
          new Request("http://localhost/api/coach", {
            method: req.method,
            headers: req.headers as Record<string, string>,
            body: req.method === "POST" ? Buffer.concat(chunks) : undefined,
          }),
          env,
          // Demo mode has no account. Only this local server accepts it.
          { allowAnonymous: true },
        );
        res.statusCode = out.status;
        out.headers.forEach((v, k) => res.setHeader(k, v));
        res.end(await out.text());
      } catch (e) {
        console.error(e);
        res.statusCode = 500;
        res.end(JSON.stringify({ error: "The coach failed to start." }));
      }
    });
  },
});

export default defineConfig(({ mode }) => ({
  plugins: [react(), coachApi(mode)],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
      // Browser tests of signed-in pages run against a stand-in, never a real Firebase project.
      ...(mode === "e2e" && { "firebase/auth": path.resolve(__dirname, "./e2e/fakes/auth.ts"), "firebase/firestore": path.resolve(__dirname, "./e2e/fakes/firestore.ts") }),
    },
  },
  // Previews use the same security headers as the live site, so a rule that is too strict shows up here first.
  preview: { headers: Object.fromEntries(hosting.headers[0].headers.map((h) => [h.key, h.value])) },
  build: {
    outDir: mode === "e2e" ? "dist-e2e" : "dist",
    rollupOptions: {
      output: {
        manualChunks: { ...(mode !== "e2e" && { firebase: ["firebase/app", "firebase/auth", "firebase/firestore"] }), react: ["react", "react-dom", "react-router-dom"] },
      },
    },
  },
}));
