/* Service worker: sovellus toimii myös ilman verkkoa (esim. kellarissa).
   - Oman sivuston tiedostot: verkko ensin (3,5 s), muuten välimuisti.
   - Kirjastot (lib/: jszip, pdf.js, pdf-lib, tekstintunnistus): välimuisti ensin.
     Ne ovat sovelluksen mukana, joten CDN:ää ei tarvita (versio 2.0).
   - Tekstintunnistuksen kielidata (lib/tessdata, n. 25 Mt) haetaan ensimmäisellä käyttökerralla. */
const CACHE = "kenttalomake-v2-9";
const SHELL = [
  "./", "index.html", "kenttalomake.html", "form.html", "editor.html",
  "style-editor.html", "styles.css", "auth-gate.js", "submission-sync.js", "users.js",
  "form-common.js", "form-runtime.js", "editor-runtime.js", "style-editor-runtime.js",
  "docx-style-engine.js", "raporttipohjat.html", "report-template-engine.js", "report-templates.js",
  "ui-kit.js", "plan-markup.js", "kenttalomake-mobile.css", "pbm-logo.png", "icon-192.png", "icon-512.png", "icon-maskable-512.png", "manifest.webmanifest", "lukulaite-ocr.js", "formula.js",
  "kl2.css", "kl-silta.js", "kl-oletukset.js", "kl-menetelmat.js", "kl-tiedot.js", "kl-nakymat.js", "kl-kamera.js", "kl-lampo.js", "kl-seuranta.js", "kl-msiirto.js", "kl-vienti.js", "kl-zoom.js", "kl-varmistus.js", "kl-palautus.js", "kl-pohjakuva.js", "kl-taidot.js", "taidot.html",
  "kirjuri/vocab.js", "kirjuri/camera.js", "kirjuri/dictation.js", "kirjuri/fieldfill.js", "kirjuri/meter.js",
  "lomakepohjat-oletus.js", "kuntoarvio-talo2000_def.js", "kuntoarvio.html", "kuntotarkastus.html", "kuntoarvio-talo2000.html",
  "lib/jszip.min.js", "lib/pdf.min.js", "lib/pdf.worker.min.js", "lib/pdf-lib.min.js",
  "lib/tesseract/tesseract.min.js", "lib/tesseract/worker.min.js"
];
const CDN_HOSTS = ["cdn.jsdelivr.net", "cdnjs.cloudflare.com"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) =>
      Promise.all(SHELL.map((u) => cache.add(u).catch(() => {})))
    ).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

async function networkFirst(req) {
  const cache = await caches.open(CACHE);
  const net = fetch(req).then((res) => {
    if (res && res.ok) cache.put(req, res.clone());
    return res;
  });
  net.catch(() => {});
  try {
    return await Promise.race([
      net,
      new Promise((_, reject) => setTimeout(() => reject(new Error("timeout")), 3500))
    ]);
  } catch (e) {
    const hit = await cache.match(req, { ignoreSearch: true });
    if (hit) return hit;
    return net;
  }
}

async function cacheFirst(req) {
  const cache = await caches.open(CACHE);
  const hit = await cache.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  if (res && (res.ok || res.type === "opaque")) cache.put(req, res.clone());
  return res;
}

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin === self.location.origin && url.pathname.indexOf("/lib/") !== -1) {
    event.respondWith(cacheFirst(req));
  } else if (url.origin === self.location.origin) {
    event.respondWith(networkFirst(req));
  } else if (CDN_HOSTS.indexOf(url.hostname) !== -1) {
    event.respondWith(cacheFirst(req));
  }
});
