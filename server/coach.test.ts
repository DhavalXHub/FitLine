// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import { handleCoach } from "./coach";

const body = { contents: [{ role: "user", parts: [{ text: "hi" }] }], context: "none" };
const req = (b: unknown = body, headers: Record<string, string> = { authorization: "Bearer t" }) =>
  new Request("http://x/api/coach", { method: "POST", headers, body: typeof b === "string" ? b : JSON.stringify(b) });
const env = { GEMINI_API_KEY: "secret-key", VITE_FIREBASE_PROJECT_ID: "p" };
const ok = () => vi.fn(async () => Response.json({ candidates: [{ content: { parts: [{ text: "hello" }] } }] }));
let n = 0;
const verify = async () => `user-${n++}`;

describe("coach API", () => {
  it("relays an answer and keeps the key out of the URL and the reply", async () => {
    const fetcher = ok();
    const res = await handleCoach(req(), env, { verify, fetcher: fetcher as any });
    const text = await res.text();
    expect(res.status).toBe(200);
    expect(text).toContain("hello");
    expect(text).not.toContain("secret-key");
    expect(String((fetcher.mock.calls as any)[0][0])).not.toContain("secret-key");
  });
  it("rejects missing and forged sign-ins", async () => {
    expect((await handleCoach(req(body, {}), env, { fetcher: ok() as any })).status).toBe(401);
    expect((await handleCoach(req(), env, { fetcher: ok() as any })).status).toBe(401);
  });
  it("rejects bad input before calling the AI", async () => {
    const fetcher = ok() as any;
    for (const b of ["{", {}, { ...body, contents: [] }, { ...body, contents: [{ role: "system", parts: [{ text: "x" }] }] }])
      expect((await handleCoach(req(b), env, { verify, fetcher })).status).toBe(400);
    expect((await handleCoach(req({ ...body, context: "x".repeat(130_000) }), env, { verify, fetcher })).status).toBe(413);
    expect(fetcher).not.toHaveBeenCalled();
  });
  it("limits each user separately", async () => {
    const as = (u: string) => handleCoach(req(), env, { verify: async () => u, fetcher: ok() as any });
    for (let i = 0; i < 20; i++) expect((await as("busy")).status).toBe(200);
    expect((await as("busy")).status).toBe(429);
    expect((await as("other")).status).toBe(200);
  });
  it("hides upstream details", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const res = await handleCoach(req(), env, { verify, fetcher: (async () => new Response("internal stack", { status: 500 })) as any });
    expect(res.status).toBe(502);
    expect(await res.text()).not.toContain("internal stack");
  });
  it("falls back to a lighter model when the main one is overloaded", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const fetcher = vi.fn(async (url: string) => url.includes("lite") ? ok()() : new Response("busy", { status: 503 }));
    expect((await handleCoach(req(), env, { verify, fetcher: fetcher as any })).status).toBe(200);
    expect(fetcher).toHaveBeenCalledTimes(2);
  });
  it("says when no key is set", async () => expect((await handleCoach(req(), {}, { verify })).status).toBe(503));
});

describe("a slow main model", () => {
  it("is overtaken by the lighter one", async () => {
    const fetcher = vi.fn((url: string) => (url.includes("lite") ? ok()() : new Promise<Response>(() => {})));
    expect((await handleCoach(req(), env, { verify, fetcher: fetcher as any, patience: 10 })).status).toBe(200);
  });
  it("does not start the second model when the first answers in time", async () => {
    const fetcher = ok();
    await handleCoach(req(), env, { verify, fetcher: fetcher as any, patience: 20 });
    await new Promise((r) => setTimeout(r, 50));
    expect(fetcher).toHaveBeenCalledTimes(1);
  });
  it("does not retry a request the service calls invalid", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const fetcher = vi.fn(async () => new Response("bad", { status: 400 }));
    expect((await handleCoach(req(), env, { verify, fetcher: fetcher as any })).status).toBe(502);
    expect(fetcher).toHaveBeenCalledTimes(1);
  });
});
