"use client";

/**
 * Makes the whole app work without a connection: every page, its scripts and styles, and all
 * Quran data (text, Mushaf pages, search index, roots). Files go into the same caches the
 * service worker serves from, so this works for plain page loads and for in-app navigation.
 * It is resumable: files already saved are skipped when you start again.
 */

const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
const SHELL_CACHE = "tilawah-shell-v8";
const PACK_CACHE = "tilawah-packs-v2";
const MARKER = "tilawah:offline-app";
const MARKER_VERSION = 1;
const SURAH_COUNT = 114;
const DATA_FILES = 3 + SURAH_COUNT; // meta, root-map, search-index, plus one file per surah

export const APP_ROUTES = [
  "/", "/read/", "/reader/", "/listen/", "/adhkar/", "/calendar/", "/hifz/", "/roots/", "/roots/detail/",
  "/library/", "/memorise/", "/daily/", "/account/", "/practice/", "/circles/", "/circles/detail/",
  "/circles/join/", "/threads/share/",
];

export interface OfflineProgress {
  /** 0 to 100 across the whole download. */
  pct: number;
  stage: string;
  filesDone: number;
  filesTotal: number;
  mb: number;
}

export interface OfflineStatus {
  ready: boolean;
  filesCached: number;
  filesTotal: number;
  mb: number;
  at: string | null;
}

const url = (path: string) => `${BASE_PATH}${path}`;
const dataUrls = () => [
  url("/data/meta.json"), url("/data/root-map.json"), url("/data/search-index.json"),
  ...Array.from({ length: SURAH_COUNT }, (_, i) => url(`/data/surahs/${i + 1}.json`)),
];

function readMarker(): { at: string; bytes: number; version: number } | null {
  try {
    const raw = localStorage.getItem(MARKER);
    return raw ? JSON.parse(raw) : null;
  } catch { return null; }
}

export function offlineSupported() {
  return typeof window !== "undefined" && "caches" in window && "serviceWorker" in navigator;
}

export async function getAppOfflineStatus(): Promise<OfflineStatus> {
  const marker = readMarker();
  let cached = 0;
  try {
    const cache = await caches.open(PACK_CACHE);
    const keys = await cache.keys();
    const wanted = new Set(dataUrls());
    cached = keys.filter((r) => wanted.has(new URL(r.url).pathname)).length;
  } catch { /* caches unavailable */ }
  return {
    ready: !!marker && marker.version === MARKER_VERSION && cached >= DATA_FILES,
    filesCached: cached,
    filesTotal: DATA_FILES,
    mb: marker ? Math.round((marker.bytes / 1048576) * 10) / 10 : 0,
    at: marker?.at ?? null,
  };
}

async function pool<T>(items: T[], size: number, work: (item: T) => Promise<void>, signal?: AbortSignal) {
  let next = 0;
  const runners = Array.from({ length: Math.min(size, items.length) }, async () => {
    while (next < items.length) {
      if (signal?.aborted) throw new DOMException("Paused", "AbortError");
      await work(items[next++]);
    }
  });
  await Promise.all(runners);
}

async function fetchRetry(target: string, signal?: AbortSignal, tries = 3): Promise<Response> {
  let last: unknown;
  for (let i = 0; i < tries; i++) {
    if (signal?.aborted) throw new DOMException("Paused", "AbortError");
    try {
      const res = await fetch(target, { signal });
      if (res.ok) return res;
      last = new Error(`${res.status} ${target}`);
    } catch (error) {
      if ((error as Error).name === "AbortError") throw error;
      last = error;
    }
    await new Promise((r) => setTimeout(r, 400 * (i + 1)));
  }
  throw last instanceof Error ? last : new Error("Download failed");
}

/** Finds the scripts, styles and fonts a page or script refers to. */
function findAssets(text: string): string[] {
  const found = new Set<string>();
  const re = /(?:\/_next\/)?static\/(?:chunks|css|media)\/[A-Za-z0-9_.~%-]+\.(?:js|css|woff2?)/g;
  for (const match of text.matchAll(re)) {
    const path = match[0].startsWith("/_next/") ? match[0] : `/_next/${match[0]}`;
    found.add(url(path));
  }
  // Stylesheets point at fonts with relative paths such as ../media/name.woff2
  for (const match of text.matchAll(/\.\.\/media\/[A-Za-z0-9_.~%-]+\.woff2?/g)) {
    found.add(url(`/_next/static/${match[0].slice(3)}`));
  }
  return [...found];
}

export async function downloadAppOffline(options: { onProgress?: (p: OfflineProgress) => void; signal?: AbortSignal } = {}): Promise<OfflineStatus> {
  const { onProgress, signal } = options;
  if (!offlineSupported()) throw new Error("This browser cannot save the app for offline use.");
  const shell = await caches.open(SHELL_CACHE);
  const packs = await caches.open(PACK_CACHE);
  let bytes = 0;
  let done = 0;
  let total = 1;
  const report = (stage: string, pct: number) =>
    onProgress?.({ pct: Math.min(100, Math.max(0, Math.round(pct))), stage, filesDone: done, filesTotal: total, mb: Math.round((bytes / 1048576) * 10) / 10 });

  report("Saving pages", 1);

  // 1. Pages, then every script/style/font they (and those scripts) refer to.
  const assets = new Set<string>();
  const scanned = new Set<string>();
  const queue: string[] = [];
  const addAssets = (list: string[]) => list.forEach((a) => { if (!assets.has(a)) { assets.add(a); queue.push(a); } });

  let routesDone = 0;
  await pool(APP_ROUTES, 4, async (route) => {
    const res = await fetchRetry(url(route), signal);
    const text = await res.clone().text();
    await shell.put(url(route), res);
    addAssets(findAssets(text));
    routesDone++;
    report("Saving pages", 1 + (routesDone / APP_ROUTES.length) * 7);
  }, signal);

  let assetsDone = 0;
  while (queue.length) {
    const batch = queue.splice(0, queue.length);
    await pool(batch, 6, async (asset) => {
      let res = await shell.match(asset);
      if (!res) {
        res = await fetchRetry(asset, signal);
        await shell.put(asset, res.clone());
      }
      bytes += Number((await res.clone().blob()).size);
      if (!scanned.has(asset) && (asset.endsWith(".js") || asset.endsWith(".css"))) {
        scanned.add(asset);
        addAssets(findAssets(await res.clone().text()));
      }
      assetsDone++;
      report("Saving the app", 8 + (assetsDone / (assetsDone + queue.length + 1)) * 17);
    }, signal);
  }

  // 2. Quran data, with progress counted per file.
  const files = dataUrls();
  total = files.length;
  done = 0;
  report("Saving the Quran", 25);
  await pool(files, 4, async (file) => {
    let res = await packs.match(file);
    if (!res) {
      res = await fetchRetry(file, signal);
      await packs.put(file, res.clone());
    }
    bytes += (await res.clone().blob()).size;
    done++;
    report("Saving the Quran", 25 + (done / total) * 74);
  }, signal);

  const at = new Date().toISOString();
  try { localStorage.setItem(MARKER, JSON.stringify({ at, bytes, version: MARKER_VERSION })); } catch { /* private mode */ }
  try { await navigator.storage?.persist?.(); } catch { /* optional */ }
  report("Ready offline", 100);
  return getAppOfflineStatus();
}

export async function removeAppOffline(): Promise<void> {
  try { localStorage.removeItem(MARKER); } catch { /* ignore */ }
  try {
    const packs = await caches.open(PACK_CACHE);
    for (const file of dataUrls()) await packs.delete(file);
    const shell = await caches.open(SHELL_CACHE);
    for (const route of APP_ROUTES) await shell.delete(url(route));
  } catch { /* ignore */ }
}
