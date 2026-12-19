const SHELL_CACHE = "tilawah-shell-v6";
const PACK_CACHE = "tilawah-packs-v2";
const AUDIO_CACHE = "tilawah-audio-v2";
const FONT_CACHE = "tilawah-fonts-v2";

const BASE = new URL(self.registration.scope).pathname.replace(/\/$/, "");
const scoped = (path) => `${BASE}${path}`;
const SHELL_ASSETS = [
  "/",
  "/reader",
  "/listen",
  "/hifz",
  "/roots",
  "/library",
  "/manifest.webmanifest",
  "/data/meta.json",
  "/images/loading-splash.jpg",
  "/images/icon-192.png",
  "/images/icon-512.png",
  "/images/hero-sanctuary.jpg",
  "/images/salah-dawn.jpg",
  "/fonts/UthmanicHafs.woff2",
  "/fonts/IndoPak.woff2",
].map(scoped);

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

  const match = /^bytes=(\d*)-(\d*)$/.exec(rangeHeader);
  if (!match || (!match[1] && !match[2])) return cached;
  const declared = Number(cached.headers.get("Content-Length"));
  // Unknown-length responses require a Blob to determine the size. For the common
  // known-length case, stream only the requested slice without buffering the file.
  const blob = !declared ? await cached.blob() : null;
  const total = blob ? blob.size : declared;
  const suffix = !match[1];
  const start = suffix ? Math.max(0, total - Number(match[2])) : Number(match[1]);
  const end = suffix || !match[2] ? total - 1 : Math.min(Number(match[2]), total - 1);
  if (!total || start >= total || end < start) {
    return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${total}` } });
  }
  let body;
  if (blob) {
    body = blob.slice(start, end + 1);
  } else {
    const reader = cached.body.getReader();
    let position = 0;
    body = new ReadableStream({
      async pull(controller) {
        try {
          while (true) {
            const { value, done } = await reader.read();
            if (done) { controller.close(); return; }
            const chunkStart = position;
            position += value.byteLength;
            if (position <= start) continue;
            const from = Math.max(0, start - chunkStart);
            const to = Math.min(value.byteLength, end + 1 - chunkStart);
            if (to > from) controller.enqueue(value.subarray(from, to));
            if (position > end) { controller.close(); void reader.cancel(); }
            return;
          }
        } catch (error) { controller.error(error); }
      },
      cancel() { return reader.cancel(); },
    });
  }
  return new Response(body, {
    status: 206,
    headers: {
      "Content-Type": cached.headers.get("Content-Type") || "audio/mpeg",
      "Content-Length": String(end - start + 1),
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

  // Quran data: keep successfully viewed files for later offline reading.
  if (url.pathname.startsWith(scoped("/data/"))) {
    event.respondWith(caches.open(PACK_CACHE).then(async (cache) => {
      try {
        const response = await fetch(request);
        if (response.ok) {
          try { await cache.put(request, response.clone()); } catch { /* Storage may be full; still serve the response. */ }
        }
        return response;
      } catch {
        return (await caches.match(request)) || Response.error();
      }
    }));
    return;
  }

  // Fonts: cache-first
  if (url.pathname.startsWith(scoped("/fonts/"))) {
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
          return (await caches.match(scoped("/"))) || Response.error();
        })
    );
    return;
  }

  // Static assets
  if (url.pathname.startsWith(scoped("/_next/static/")) || url.pathname.startsWith(scoped("/images/"))) {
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
