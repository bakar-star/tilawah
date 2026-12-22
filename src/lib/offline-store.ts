"use client";

import {
  getSurahAudioUrl,
  getVerseAudioUrl,
  getReciter,
  type SurahDTO,
  type VerseDTO,
} from "./types";

const DB_NAME = "tilawah-offline-db";
const DB_VERSION = 2;
const STORE_PACKS = "surah_packs";
const STORE_BUNDLE = "full_quran";
const AUDIO_CACHE = "tilawah-audio-v2";
const PACK_CACHE = "tilawah-packs-v2";

export interface StoredSurahPack {
  surahId: number;
  surah: SurahDTO;
  verses: VerseDTO[];
  includeAudio: boolean;
  audioCachedCount: number;
  verseAudioCachedCount?: number;
  sizeKb: number;
  downloadedAt: string;
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("IndexedDB unavailable"));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_PACKS)) {
        db.createObjectStore(STORE_PACKS, { keyPath: "surahId" });
      }
      if (!db.objectStoreNames.contains(STORE_BUNDLE)) {
        db.createObjectStore(STORE_BUNDLE, { keyPath: "id" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function getOfflineSurahPack(
  surahId: number
): Promise<StoredSurahPack | null> {
  try {
    const db = await openDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_PACKS, "readonly");
      const req = tx.objectStore(STORE_PACKS).get(surahId);
      req.onsuccess = () => resolve((req.result as StoredSurahPack) ?? null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

export async function listOfflineSurahPacks(): Promise<StoredSurahPack[]> {
  try {
    const db = await openDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_PACKS, "readonly");
      const req = tx.objectStore(STORE_PACKS).getAll();
      req.onsuccess = () => resolve((req.result as StoredSurahPack[]) ?? []);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

/**
 * Offline fallback for Mushaf 15-line pages (Fix #5): builds a PageBundle from
 * any cached Surah packs inside IndexedDB when the network is unavailable.
 */
export async function getOfflineMushafPage(pageNumber: number): Promise<{
  pageNumber: number;
  juz: number;
  surahs: SurahDTO[];
  verses: VerseDTO[];
  prevPage: number | null;
  nextPage: number | null;
} | null> {
  const packs = await listOfflineSurahPacks();
  const matchingVerses: VerseDTO[] = [];
  const surahMap = new Map<number, SurahDTO>();
  for (const p of packs) {
    for (const v of p.verses) {
      if (v.pageNumber === pageNumber) {
        matchingVerses.push(v);
        surahMap.set(p.surah.id, p.surah);
      }
    }
  }
  if (matchingVerses.length === 0) return null;
  matchingVerses.sort((a, b) => a.surahId - b.surahId || a.ayahNumber - b.ayahNumber);
  return {
    pageNumber,
    juz: matchingVerses[0].juz,
    surahs: Array.from(surahMap.values()).sort((a, b) => a.id - b.id),
    verses: matchingVerses,
    prevPage: pageNumber > 1 ? pageNumber - 1 : null,
    nextPage: pageNumber < 604 ? pageNumber + 1 : null,
  };
}

/**
 * Downloads one file into a cache, reporting real bytes as they arrive. There is no fixed time limit:
 * it only gives up if the connection stalls with no data for 30 seconds.
 */
async function cacheStreamed(
  cache: Cache,
  target: string,
  onBytes: (received: number, total: number) => void
): Promise<number> {
  const controller = new AbortController();
  let stall: ReturnType<typeof setTimeout> | undefined;
  const arm = () => { clearTimeout(stall); stall = setTimeout(() => controller.abort(), 30000); };
  arm();
  try {
    const res = await fetch(target, { signal: controller.signal });
    if (!res.ok || !res.body) throw new Error(`Audio unavailable (${res.status})`);
    const total = Number(res.headers.get("content-length") || 0);
    const reader = res.body.getReader();
    const chunks: Uint8Array<ArrayBuffer>[] = [];
    let received = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      arm();
      chunks.push(value as Uint8Array<ArrayBuffer>);
      received += value.byteLength;
      onBytes(received, total);
    }
    await cache.put(
      target,
      new Response(new Blob(chunks), { headers: { "Content-Type": res.headers.get("content-type") || "audio/mpeg" } })
    );
    return received;
  } finally {
    clearTimeout(stall);
  }
}

export async function downloadSurahPack(
  surahId: number,
  options: {
    includeAudio: boolean;
    includeVerseAudio?: boolean;
    reciter?: string;
    onProgress?: (pct: number, stage: string) => void;
  }
): Promise<StoredSurahPack> {
  const {
    includeAudio,
    includeVerseAudio = includeAudio,
    reciter = "Alafasy_128kbps",
    onProgress,
  } = options;
  onProgress?.(10, "Fetching Surah text, roots & tajweed…");

  const apiUrl = `/api/surahs/${surahId}`;
  const res = await fetch(apiUrl);
  if (!res.ok) throw new Error(`Unable to fetch Surah ${surahId}`);
  const text = await res.text();
  const data = JSON.parse(text) as { surah: SurahDTO; verses: VerseDTO[] };
  let totalBytes = new Blob([text]).size;

  if (typeof caches !== "undefined") {
    try {
      const cache = await caches.open(PACK_CACHE);
      await cache.put(
        apiUrl,
        new Response(text, { headers: { "Content-Type": "application/json" } })
      );
    } catch {
      // IndexedDB still keeps the pack
    }
  }

  let audioCachedCount = 0;
  let verseAudioCachedCount = 0;

  if (includeAudio && typeof caches !== "undefined" && data.verses.length > 0) {
    try {
      const audioCache = await caches.open(AUDIO_CACHE);
      onProgress?.(35, "Downloading recitation…");
      const fullUrl = getSurahAudioUrl(surahId, reciter);
      try {
        const bytes = await cacheStreamed(audioCache, fullUrl, (got, whole) => {
          const mb = (n: number) => (n / 1048576).toFixed(1);
          onProgress?.(
            whole ? 35 + Math.round((got / whole) * 20) : 40,
            whole ? `Downloading recitation · ${mb(got)} of ${mb(whole)} MB` : `Downloading recitation · ${mb(got)} MB`
          );
        });
        audioCachedCount += 1;
        totalBytes += bytes;
      } catch {
        // The full recitation is optional; text and per-verse audio still save.
      }

      // Also cache per-verse MP3s (up to 40 verses automatically for Hifz Echo looping offline, Fix #5)
      if (includeVerseAudio && getReciter(reciter).supportsAyahAudio) {
        const cap = Math.min(data.verses.length, 40);
        for (let i = 0; i < cap; i++) {
          const vUrl = getVerseAudioUrl(data.verses[i].verseKey, reciter);
          try {
            const r = await fetch(vUrl, { mode: "cors" });
            if (r.ok) {
              const len = Number(r.headers.get("content-length") || 0);
              await audioCache.put(vUrl, r);
              verseAudioCachedCount += 1;
              totalBytes += len > 0 ? len : 40 * 1024;
            }
          } catch {
            // fallback gracefully
          }
          onProgress?.(
            55 + Math.round(((i + 1) / cap) * 35),
            `Caching Hifz ayah audio ${i + 1}/${cap}…`
          );
        }
      }

      fetch(`/api/recitation/${surahId}?reciter=${encodeURIComponent(reciter)}`).catch(
        () => {}
      );
    } catch {
      // ignore
    }
  }

  onProgress?.(95, "Saving to device storage…");
  const sizeKb = Math.max(4, Math.round(totalBytes / 1024));
  const pack: StoredSurahPack = {
    surahId,
    surah: data.surah,
    verses: data.verses,
    includeAudio: includeAudio && (audioCachedCount > 0 || verseAudioCachedCount > 0),
    audioCachedCount,
    verseAudioCachedCount,
    sizeKb,
    downloadedAt: new Date().toISOString(),
  };

  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_PACKS, "readwrite");
      tx.objectStore(STORE_PACKS).put(pack);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // ignore
  }

  try {
    await fetch("/api/offline-packs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        surahId,
        includeAudio: pack.includeAudio,
        sizeKb,
      }),
    });
  } catch {
    // offline
  }

  onProgress?.(100, "Ready offline");
  return pack;
}

/**
 * One-tap "Download Entire Quran Text" (Feature #38).
 * Fetches all 114 Surahs & 6,236 verses (Arabic Uthmani, IndoPak, Warsh, Tajweed, translation)
 * into IndexedDB in a single request!
 */
export async function downloadEntireQuranText(
  onProgress?: (pct: number, stage: string) => void
): Promise<{ sizeKb: number; verseCount: number; cachedAt: string }> {
  onProgress?.(15, "Downloading all 114 Surahs…");
  const res = await fetch("/api/offline-bundle");
  if (!res.ok) throw new Error("Bundle download failed");
  const text = await res.text();
  onProgress?.(65, "Indexing in local device storage…");
  const data = JSON.parse(text) as {
    surahs: SurahDTO[];
    verses: Array<Omit<VerseDTO, "words" | "mutashabihat">>;
    cachedAt: string;
  };
  const sizeKb = Math.round(new Blob([text]).size / 1024);
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_BUNDLE, "readwrite");
    tx.objectStore(STORE_BUNDLE).put({
      id: "quran-full",
      sizeKb,
      verseCount: data.verses.length,
      cachedAt: data.cachedAt,
      surahs: data.surahs,
      verses: data.verses,
    });
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  onProgress?.(100, "Entire Quran saved offline");
  return { sizeKb, verseCount: data.verses.length, cachedAt: data.cachedAt };
}

export async function getFullQuranBundleMeta(): Promise<{
  sizeKb: number;
  verseCount: number;
  cachedAt: string;
} | null> {
  try {
    const db = await openDb();
    return await new Promise((resolve) => {
      const tx = db.transaction(STORE_BUNDLE, "readonly");
      const req = tx.objectStore(STORE_BUNDLE).get("quran-full");
      req.onsuccess = () => {
        const r = req.result as
          | { sizeKb: number; verseCount: number; cachedAt: string }
          | undefined;
        resolve(r ? { sizeKb: r.sizeKb, verseCount: r.verseCount, cachedAt: r.cachedAt } : null);
      };
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

export async function getStorageEstimate(): Promise<{
  usageMb: number;
  quotaMb: number;
} | null> {
  try {
    if (navigator.storage && navigator.storage.estimate) {
      const est = await navigator.storage.estimate();
      return {
        usageMb: Number(((est.usage ?? 0) / (1024 * 1024)).toFixed(2)),
        quotaMb: Number(((est.quota ?? 0) / (1024 * 1024)).toFixed(0)),
      };
    }
  } catch {
    // ignore
  }
  return null;
}

export async function removeSurahPack(surahId: number): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_PACKS, "readwrite");
      tx.objectStore(STORE_PACKS).delete(surahId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // ignore
  }
  if (typeof caches !== "undefined") {
    try {
      const cache = await caches.open(PACK_CACHE);
      await cache.delete(`/api/surahs/${surahId}`);
    } catch {
      // ignore
    }
  }
  try {
    await fetch(`/api/offline-packs?surahId=${surahId}`, { method: "DELETE" });
  } catch {
    // ignore
  }
}

export function saveLocalLastRead(payload: {
  surahId: number;
  verseKey: string;
  page: number;
  scrollY: number;
}) {
  try {
    localStorage.setItem(
      "tilawah:last-read",
      JSON.stringify({ ...payload, savedAt: new Date().toISOString() })
    );
  } catch {
    // ignore
  }
}

export function getLocalLastRead(): {
  surahId: number;
  verseKey: string;
  page: number;
  scrollY: number;
  savedAt: string;
} | null {
  try {
    const raw = localStorage.getItem("tilawah:last-read");
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}
