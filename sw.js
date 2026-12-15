/* Kenttälomake (demo): sovellus toimii ilman verkkoa */
const CACHE = "kenttalomake-demo-v1";
const FILES = ["./", "index.html", "manifest.webmanifest", "pbm-logo.png", "icon-192.png", "icon-512.png", "css/kenttalomake.css", "css/kenttalomake-mobile.css", "css/demo.css",
  "js/config.js", "js/ui-kit.js", "js/ui.js", "js/asetukset.js", "js/db.js", "js/menetelmat-data.js", "js/methods.js", "js/vocab.js", "js/dictation.js", "js/camera.js",
  "js/malli.js", "js/autofill.js", "js/fieldfill.js", "lib/jszip.min.js", "lib/pdf.min.js", "lib/pdf.worker.min.js", "js/kuvaus.js", "js/tilat.js", "js/paketti.js", "js/vienti.js", "js/sovellus.js", "js/sw-reg.js"];
self.addEventListener("install", (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener("activate", (e) => { e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x !== CACHE).map((x) => caches.delete(x)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", (e) => { if (e.request.method !== "GET") return; e.respondWith(caches.match(e.request).then((r) => r || fetch(e.request))); });
