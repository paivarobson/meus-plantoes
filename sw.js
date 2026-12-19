// Service worker: o aplicativo abre offline; os dados sincronizam pelo
// Firestore quando a conexão volta. Estratégia: rede primeiro para o
// código (atualização chega rápido), com reserva no cache offline.
// Chamadas ao Firebase e ao Google nunca passam por este cache.

const CACHE = "meus-plantoes-v15";
const ARQUIVOS = [
  ".",
  "index.html",
  "styles.css",
  "app.js",
  "regras.js",
  "feriados.js",
  "backup.js",
  "extras.js",
  "drive.js",
  "firebase-config.js",
  "manifest.webmanifest",
  "icons/icon.svg",
  "icons/icon-maskable.svg",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(ARQUIVOS)).then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((chaves) => Promise.all(chaves.filter((c) => c !== CACHE).map((c) => caches.delete(c))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== "GET" || url.origin !== self.location.origin) return;
  event.respondWith(
    fetch(event.request)
      .then((resposta) => {
        const copia = resposta.clone();
        caches.open(CACHE).then((cache) => cache.put(event.request, copia));
        return resposta;
      })
      .catch(() =>
        caches.match(event.request).then((emCache) => emCache || caches.match("index.html")),
      ),
  );
});
