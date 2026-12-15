// Offline support. Keeps one complete copy of the app on the phone: page, bottle list, model, digest and the barcode reader.
// BUILD must equal BUILD in index.html (tests/check_release.py checks). A new version is stored only when every file has arrived
// and the page really is that version, so a phone never mixes versions. It takes over when the page says so (message "go").
const BUILD = "2026-12-15c", CACHE = "deal-" + BUILD;
const LIB = "https://cdn.jsdelivr.net/npm/@zxing/browser@0.1.5/umd/zxing-browser.min.js";
const FILES = ["index.html", ...["model.json", "catalog.json", "digest.json"].map(f => `${f}?v=${BUILD}`), LIB];

self.addEventListener("install", e => e.waitUntil((async () => {
  const got = await Promise.all(FILES.map(async f => {
    const r = await fetch(f, { cache: f === LIB ? "default" : "reload" }); if (!r.ok) throw new Error(`${f}: HTTP ${r.status}`); return [f, r]; }));
  if (!(await got[0][1].clone().text()).includes(`const BUILD = "${BUILD}"`)) throw new Error("the page is still another version; try again later");
  const c = await caches.open(CACHE);
  try { await Promise.all(got.map(([f, r]) => c.put(f, r))); } catch (err) { await caches.delete(CACHE); throw err; }      // no room: leave nothing half-stored
})()));

self.addEventListener("activate", e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith("deal-") && k !== CACHE) await caches.delete(k);      // only ours: other sites share this address
  await self.clients.claim();
})()));

self.addEventListener("message", e => { if (e.data === "go") self.skipWaiting(); });

self.addEventListener("fetch", e => {
  if (e.request.method !== "GET") return;                                                    // scans and prices always go to the network
  const nav = e.request.mode === "navigate", url = nav ? "index.html" : e.request.url;
  if (!nav && !FILES.some(f => new URL(f, self.location).href === url)) return;               // everything else: as if this file didn't exist
  e.respondWith(caches.open(CACHE).then(c => c.match(url)).then(r => r || fetch(e.request)));
});
