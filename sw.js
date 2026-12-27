// SALVE — service worker simples: cache só do app shell (mesma origem).
// MQTT (WebSocket) e pastes (outra origem) nunca passam por aqui.
const CACHE = "salve-shell-v2";
const SHELL = ["./", "index.html", "manifest.webmanifest", "icon-192.png", "icon-512.png"];

self.addEventListener("install", (e) => {
  e.waitUntil(
    caches.open(CACHE)
      .then((c) => c.addAll(SHELL))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // pastes e afins: rede direta

  if (req.mode === "navigate") {
    // Página: rede primeiro (app sempre fresco), cache só se estiver offline.
    e.respondWith(
      fetch(req)
        .then((res) => {
          const copia = res.clone();
          caches.open(CACHE).then((c) => c.put("index.html", copia));
          return res;
        })
        .catch(() => caches.match("index.html"))
    );
    return;
  }

  // Arquivos do shell: cache primeiro, rede atualiza por trás.
  e.respondWith(
    caches.match(req).then((emCache) => {
      const daRede = fetch(req)
        .then((res) => {
          if (res.ok) {
            const copia = res.clone();
            caches.open(CACHE).then((c) => c.put(req, copia));
          }
          return res;
        })
        .catch(() => emCache);
      return emCache || daRede;
    })
  );
});
