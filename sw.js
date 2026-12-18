// JS Labo Pharmacie : ouverture sans internet.
// Les pages et fichiers du site passent d'abord par le réseau (mises à jour immédiates),
// puis reviennent du cache s'il n'y a pas de réseau. Les données (Supabase) ne sont jamais mises en cache ici.
const VERSION = "jsl-v3-1";
const FICHIERS = [
  "connexion.html", "style.css", "app.js", "logo-js-labo.png", "manifest.json",
  "icon-192.png", "icon-512.png",
  "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.79.0/dist/umd/supabase.js",
];

self.addEventListener("install", (e) => {
  e.waitUntil(
    caches.open(VERSION).then((c) => Promise.all(FICHIERS.map((f) => c.add(f).catch(() => null))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys().then((noms) => Promise.all(noms.filter((n) => n !== VERSION).map((n) => caches.delete(n))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.hostname.endsWith("supabase.co")) return; // données : jamais interceptées

  const memeSite = url.origin === self.location.origin;
  if (memeSite) {
    // Réseau d'abord, cache en secours
    e.respondWith(
      fetch(req).then((rep) => {
        if (rep && rep.ok) { const copie = rep.clone(); caches.open(VERSION).then((c) => c.put(req, copie)); }
        return rep;
      }).catch(() =>
        caches.match(req, { ignoreSearch: true }).then((r) =>
          r || (req.mode === "navigate" ? caches.match("connexion.html") : Response.error()))
      )
    );
    return;
  }
  // Bibliothèque Supabase et polices : cache d'abord
  if (/jsdelivr\.net|googleapis\.com|gstatic\.com/.test(url.hostname)) {
    e.respondWith(
      caches.match(req).then((r) => r || fetch(req).then((rep) => {
        const copie = rep.clone(); caches.open(VERSION).then((c) => c.put(req, copie)); return rep;
      }))
    );
  }
});
