// Lets FitLine open without a connection. Pages always come from the network first, so a new release shows at once.
const CACHE = "fitline-1";

/** Keeps the newest files and drops ones left over from old releases. */
const store = async (request, copy) => {
  const c = await caches.open(CACHE);
  await c.put(request, copy);
  const old = (await c.keys()).filter((r) => new URL(r.url).pathname.startsWith("/assets/")).slice(0, -90);
  await Promise.all(old.map((r) => c.delete(r)));
};

self.addEventListener("install", (e) => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then((c) => c.add("/"))); });
self.addEventListener("activate", (e) => e.waitUntil(
  caches.keys().then((all) => Promise.all(all.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()),
));

self.addEventListener("fetch", (e) => {
  const { request } = e, url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== location.origin || url.pathname.startsWith("/api/")) return;
  if (request.mode === "navigate") {
    e.respondWith(fetch(request).then((res) => {
      if (res.ok) { const copy = res.clone(); e.waitUntil(caches.open(CACHE).then((c) => c.put("/", copy))); }
      return res;
    }).catch(async () => (await caches.match("/")) ?? Response.error()));
    return;
  }
  // Built files carry a hash of their content in the name, so a stored copy never goes out of date.
  if (url.pathname.startsWith("/assets/"))
    e.respondWith(caches.match(request).then((hit) => hit ?? fetch(request).then((res) => {
      if (res.ok && !(res.headers.get("content-type") ?? "").includes("text/html")) { const copy = res.clone(); e.waitUntil(store(request, copy)); }
      return res;
    })));
});
