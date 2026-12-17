const SHELL_CACHE = "tilawah-shell-v2";
const PACK_CACHE = "tilawah-packs-v2";
const AUDIO_CACHE = "tilawah-audio-v2";
const FONT_CACHE = "tilawah-fonts-v2";

const SHELL_ASSETS = [
  "/tilawah/",
  "/tilawah/reader/",
  "/tilawah/listen/",
  "/tilawah/hifz/",
  "/tilawah/roots/",
  "/tilawah/library/",
  "/tilawah/manifest.webmanifest",
  "/tilawah/images/icon-192.png",
  "/tilawah/images/icon-512.png",
  "/tilawah/images/hero-sanctuary.jpg",
  "/tilawah/images/salah-dawn.jpg",
  "/tilawah/fonts/UthmanicHafs.woff2",
  "/tilawah/fonts/IndoPak.woff2",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(SHELL_CACHE)
      .then((cache) => Promise.allSettled(SHELL_ASSETS.map((url) => cache.add(url))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  const keep = new Set([SHELL_CACHE, PACK_CACHE, AUDIO_CACHE, FONT_CACHE]);
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => !keep.has(k)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

/**
 * Serves an HTTP 206 Partial Content slice from a cached audio Response (Fix #5).
 * Browsers ALWAYS send `Range: bytes=start-end` for <audio> seeking & playback.
 */
async function serveRangeFromCache(request, cached) {
  const rangeHeader = request.headers.get("range");
  if (!rangeHeader) return cached;

  const buf = await cached.arrayBuffer();
  const total = buf.byteLength;
  const match = /bytes=(\d+)-(\d*)/.exec(rangeHeader);
  if (!match) return cached;

  const start = Number(match[1]);
  const end = match[2] ? Math.min(Number(match[2]), total - 1) : total - 1;
  if (Number.isNaN(start) || start >= total || end < start) {
    return new Response(null, {
      status: 416,
      headers: { "Content-Range": `bytes */${total}` },
    });
  }

  const sliced = buf.slice(start, end + 1);
  return new Response(sliced, {
    status: 206,
    statusText: "Partial Content",
    headers: {
      "Content-Type": cached.headers.get("Content-Type") || "audio/mpeg",
      "Content-Length": String(sliced.byteLength),
      "Content-Range": `bytes ${start}-${end}/${total}`,
      "Accept-Ranges": "bytes",
    },
  });
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);

  // Audio cache-first WITH real Range support (Fix #5)
  const isAudio =
    url.pathname.endsWith(".mp3") ||
    url.hostname.includes("everyayah.com") ||
    url.hostname.includes("qurancdn.com") ||
    url.hostname.includes("quranicaudio.com") ||
    url.hostname.includes("mp3quran.net");

  if (isAudio) {
    event.respondWith(
      caches.open(AUDIO_CACHE).then(async (cache) => {
        // Match ignoring Range header
        const cached = await cache.match(url.href);
        if (cached) {
          return serveRangeFromCache(request, cached);
        }
        return fetch(request);
      })
    );
    return;
  }

  if (url.origin !== self.location.origin) return;

  // Fonts: cache-first
  if (url.pathname.startsWith("/tilawah/fonts/")) {
    event.respondWith(
      caches.open(FONT_CACHE).then(async (cache) => {
        const hit = await cache.match(request);
        if (hit) return hit;
        const res = await fetch(request);
        if (res.ok) cache.put(request, res.clone());
        return res;
      })
    );
    return;
  }

  // API read routes: network-first with cache fallback
  if (
    url.pathname.startsWith("/api/surahs") ||
    url.pathname.startsWith("/api/pages") ||
    url.pathname.startsWith("/api/recitation") ||
    url.pathname.startsWith("/api/tafsir") ||
    url.pathname.startsWith("/api/translations") ||
    url.pathname.startsWith("/api/mutashabihat") ||
    url.pathname.startsWith("/api/moods") ||
    url.pathname.startsWith("/api/roots") ||
    url.pathname.startsWith("/api/offline-bundle")
  ) {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(PACK_CACHE).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(async () => {
          const cached = await caches.match(request);
          if (cached) return cached;
          return new Response(JSON.stringify({ error: "Offline", offline: true }), {
            status: 503,
            headers: { "Content-Type": "application/json" },
          });
        })
    );
    return;
  }

  // Navigation requests
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(SHELL_CACHE).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(async () => {
          const cached = await caches.match(request);
          if (cached) return cached;
          return caches.match("/tilawah/") || Response.error();
        })
    );
    return;
  }

  // Static assets
  if (url.pathname.startsWith("/tilawah/_next/static/") || url.pathname.startsWith("/tilawah/images/")) {
    event.respondWith(
      caches.open(SHELL_CACHE).then(async (cache) => {
        const cached = await cache.match(request);
        const net = fetch(request)
          .then((res) => {
            if (res.ok) cache.put(request, res.clone());
            return res;
          })
          .catch(() => cached);
        return cached || net;
      })
    );
  }
});
