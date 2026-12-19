"use client";

import { normalizeArabic } from "@/lib/arabic";
import { canOpenCachedWorkspace } from "@/lib/auth-gate";
import { getOfflineSurahPack } from "@/lib/offline-store";
import type { User } from "@firebase/auth";
import { SYNC_KEYS, readWorkspaceSnapshot, readWorkspaceKey, writeWorkspaceRevision, writeWorkspaceBatch, type SyncKey } from "@/lib/firebase-workspace";
import {
  DEFAULT_PREFERENCES,
  getReciter,
  getSurahAudioUrl,
  SURAH_ALIASES,
  TRANSLATION_EDITIONS,
  type BookmarkDTO,
  type HifzRangeDTO,
  type KhatamPlanDTO,
  type MistakeMarkerDTO,
  type MoodPathwayDTO,
  type MutashabihatDTO,
  type OfflinePackDTO,
  type PreferencesDTO,
  type ReadingLogDTO,
  type RootDTO,
  type SalahSlotDTO,
  type SurahDTO,
  type ThreadDTO,
  type UserNoteDTO,
  type VerseDTO,
  type VocabItemDTO,
  type WirdDTO,
} from "@/lib/types";
import { localDateKey, localPeriodKey } from "@/lib/local-date";

export const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
const LS_PREFIX = "tilawah-gh-v1:";
let activeUser: User | null = null;
export function isWorkspaceReadOnly() { return false; }
let workspacePrefix = LS_PREFIX + "guest:";
let workspaceGeneration = 0;
let mutationQueue: Promise<unknown> = Promise.resolve();
let flushRunning = false;
function storageKey(key: string) { return workspacePrefix + key; }

type SyncEntry = { base: string | null; revision?: string | null; pending: boolean; conflict?: boolean; tooLarge?: boolean };
type SyncState = Partial<Record<SyncKey, SyncEntry>>;
function syncState(): SyncState {
  try { return JSON.parse(localStorage.getItem(storageKey("sync-state")) || "{}"); } catch { return {}; }
}
function saveSyncState(state: SyncState) { localStorage.setItem(storageKey("sync-state"), JSON.stringify(state)); }
function syncNotice(name: string) { window.dispatchEvent(new Event(name)); }
export function hasPendingWorkspaceChanges() { return Object.values(syncState()).some((entry) => entry?.pending); }
export function conflictedWorkspaceKeys(): SyncKey[] {
  return SYNC_KEYS.filter((key) => syncState()[key]?.conflict);
}
export function oversizedWorkspaceKeys(): SyncKey[] {
  return SYNC_KEYS.filter((key) => syncState()[key]?.pending && syncState()[key]?.tooLarge);
}
/** Explicit conflict resolution. Server updates remain conditional even when keeping local. */
export async function resolveWorkspaceConflict(key: SyncKey, choice: "local" | "remote") {
  const user = activeUser, generation = workspaceGeneration;
  if (!user || !syncState()[key]?.conflict) throw new Error("No conflict to resolve");
  const remote = await readWorkspaceKey(user, key);
  if (generation !== workspaceGeneration) throw new Error("Account changed");
  const state = syncState();
  if (choice === "remote") {
    if (remote.json === null) localStorage.removeItem(storageKey(key));
    else localStorage.setItem(storageKey(key), remote.json);
  }
  state[key] = { base: remote.json, revision: remote.updateTime, pending: choice === "local", conflict: false };
  saveSyncState(state);
  if (choice === "local") void flushPendingWorkspace();
}

export async function selectWorkspace(user: User | null) {
  const generation = ++workspaceGeneration;
  // Finish any local write before changing the account storage prefix.
  await mutationQueue.catch(() => {});
  if (generation !== workspaceGeneration) return;
  activeUser = null;
  workspacePrefix = LS_PREFIX + (user ? `user:${user.uid}:` : "guest:");
  if (!user) return;
  const hasCache = localStorage.getItem(storageKey("workspace-cached")) === "1";
  if (canOpenCachedWorkspace(navigator.onLine, hasCache ? "1" : null)) {
    activeUser = user;
    return;
  }
  let values;
  try { values = await readWorkspaceSnapshot(user); }
  catch (error) {
    if (!hasCache) throw error;
    if (generation === workspaceGeneration) activeUser = user;
    return;
  }
  if (generation !== workspaceGeneration) return;
  const state = syncState();
  for (const key of SYNC_KEYS) {
    const value = values[key];
    const entry = state[key];
    if (entry?.pending) {
      // Keep unsynced edits. Never silently replace another device's changes.
      const remote = value?.json ?? null;
      if (remote === entry.base) { entry.revision = value?.updateTime ?? null; entry.conflict = false; }
      else if (remote === localStorage.getItem(storageKey(key))) {
        state[key] = { base: remote, revision: value?.updateTime ?? null, pending: false };
      } else entry.conflict = true;
    } else {
      if (!value) localStorage.removeItem(storageKey(key));
      else localStorage.setItem(storageKey(key), value.json);
      state[key] = { base: value?.json ?? null, revision: value?.updateTime ?? null, pending: false };
    }
  }
  saveSyncState(state);
  localStorage.setItem(storageKey("workspace-cached"), "1");
  activeUser = user;
  if (Object.values(state).some((entry) => entry?.conflict)) syncNotice("tilawah:sync-conflict");
  void flushPendingWorkspace();
}

/** Upload local snapshots conditionally. Conflicts leave local edits intact. */
export async function flushPendingWorkspace() {
  const user = activeUser, generation = workspaceGeneration;
  if (!user || !navigator.onLine || flushRunning) return;
  flushRunning = true;
  try {
    for (const key of SYNC_KEYS) {
      if (generation !== workspaceGeneration || activeUser?.uid !== user.uid) return;
      let state = syncState();
      let entry = state[key];
      if (!entry?.pending || entry.conflict || entry.tooLarge) continue;
      try {
        // Older offline caches do not have a known revision; check before writing.
        if (entry.revision === undefined) {
          const remote = await readWorkspaceKey(user, key);
          if (generation !== workspaceGeneration) return;
          state = syncState(); entry = state[key];
          if (!entry?.pending) continue;
          if (remote.json !== entry.base) {
            if (remote.json === localStorage.getItem(storageKey(key))) {
              state[key] = { base: remote.json, revision: remote.updateTime, pending: false };
            } else { entry.conflict = true; syncNotice("tilawah:sync-conflict"); }
            saveSyncState(state); continue;
          }
          entry.revision = remote.updateTime;
          saveSyncState(state);
        }
        const value = localStorage.getItem(storageKey(key)) ?? "null";
        if (new TextEncoder().encode(value).length > 850_000) {
          entry.tooLarge = true;
          saveSyncState(state);
          syncNotice("tilawah:sync-capacity");
          continue;
        }
        const revision = await writeWorkspaceRevision(user, key, value, entry.revision ?? null);
        if (generation !== workspaceGeneration) return;
        state = syncState(); entry = state[key];
        if (!entry) continue;
        if (revision === null) { entry.conflict = true; saveSyncState(state); syncNotice("tilawah:sync-conflict"); continue; }
        entry.base = value;
        entry.revision = revision;
        entry.pending = (localStorage.getItem(storageKey(key)) ?? "null") !== value;
        saveSyncState(state);
      } catch {
        syncNotice("tilawah:sync-pending");
        return;
      }
    }
  } finally {
    flushRunning = false;
    if (generation === workspaceGeneration && navigator.onLine && Object.values(syncState()).some((entry) => entry?.pending && !entry.conflict && !entry.tooLarge)) {
      // New edits can arrive while a write is in flight. Revisit them later.
      window.setTimeout(() => void flushPendingWorkspace(), 5000);
    }
  }
}

async function syncBackup(user: User, url: URL, init?: RequestInit): Promise<Response> {
  const body = typeof init?.body === "string" ? JSON.parse(init.body) as Record<string, unknown> : {};
  if (body.switchOnly) return jsonRes({ error: "Sign in on the other device instead." }, 400);
  const generation = workspaceGeneration;
  const snapshots = await Promise.all(SYNC_KEYS.map((key) => readWorkspaceKey(user, key)));
  if (generation !== workspaceGeneration || activeUser?.uid !== user.uid) throw new Error("Account changed");
  const previous = SYNC_KEYS.map((key) => localStorage.getItem(storageKey(key)));
  try {
    SYNC_KEYS.forEach((key, index) => {
      const value = snapshots[index].json;
      if (value === null) localStorage.removeItem(storageKey(key)); else localStorage.setItem(storageKey(key), value);
    });
    const response = await handleApi(url, init);
    if (!response.ok) throw new Error("Invalid backup");
    const writes = SYNC_KEYS.flatMap((key, index) => {
      const value = localStorage.getItem(storageKey(key));
      return value !== null && value !== snapshots[index].json ? [{ key, json: value, updateTime: snapshots[index].updateTime }] : [];
    });
    if (!await writeWorkspaceBatch(user, writes)) throw new Error("Conflicting changes");
    if (generation !== workspaceGeneration || activeUser?.uid !== user.uid) throw new Error("Account changed");
    const updatedState: SyncState = {};
    for (const key of SYNC_KEYS) updatedState[key] = { base: localStorage.getItem(storageKey(key)), pending: false };
    saveSyncState(updatedState);
    return response;
  } catch (error) {
    if (generation === workspaceGeneration) SYNC_KEYS.forEach((key, index) => {
      const value = previous[index];
      if (value === null) localStorage.removeItem(storageKey(key)); else localStorage.setItem(storageKey(key), value);
    });
    throw error;
  }
}

const PERSONAL_PATHS: Record<string, SyncKey> = {
  "/api/preferences": "prefs", "/api/salah": "salah", "/api/wirds": "wirds",
  "/api/hifz-ranges": "hifz", "/api/vocab": "vocab", "/api/threads": "threads",
  "/api/threads/items": "threads", "/api/bookmarks": "bookmarks", "/api/notes": "notes",
  "/api/mistakes": "mistakes", "/api/khatam": "khatam", "/api/history": "history",
  "/api/mutashabihat": "custom-mut",
};

async function localMutation(user: User, key: SyncKey, url: URL, init?: RequestInit): Promise<Response> {
  const generation = workspaceGeneration;
  const state = syncState();
  const entry = state[key] ?? { base: localStorage.getItem(storageKey(key)), pending: false };
  state[key] = { ...entry, pending: true };
  saveSyncState(state); // Persist intent before changing the local document.
  const response = await handleApi(url, init);
  if (generation !== workspaceGeneration || activeUser?.uid !== user.uid) throw new Error("Account changed");
  const latest = syncState();
  const current = latest[key];
  if (current) {
    current.pending = current.base !== localStorage.getItem(storageKey(key));
    const clearedCapacity = current.tooLarge && new TextEncoder().encode(localStorage.getItem(storageKey(key)) ?? "").length <= 850_000;
    if (clearedCapacity) current.tooLarge = false;
    saveSyncState(latest);
    if (clearedCapacity) syncNotice("tilawah:sync-capacity");
  }
  if (response.ok) void flushPendingWorkspace();
  return response;
}

interface StaticMeta {
  surahs: SurahDTO[];
  pages: Array<{
    pageNumber: number;
    juz: number;
    surahNames: string[];
    firstVerseKey: string;
    verseCount: number;
    isFullMadani: boolean;
  }>;
  roots: RootDTO[];
  mutashabihat: MutashabihatDTO[];
  moods: MoodPathwayDTO[];
}

type SearchTuple = [string, number, number, number, string, string, string, string];

let metaPromise: Promise<StaticMeta> | null = null;
let searchIndexPromise: Promise<SearchTuple[]> | null = null;
let rootMapPromise: Promise<Record<string, Record<string, string[]>>> | null = null;
const surahCache = new Map<number, { surah: SurahDTO; verses: VerseDTO[] }>();

function lsGet<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(storageKey(key));
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function lsSet(key: string, val: unknown) {
  localStorage.setItem(storageKey(key), JSON.stringify(val));
}

const todayIso = localDateKey;
const periodKey = localPeriodKey;

function slugifyLocal(input: string) {
  const base = input.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 36);
  return (base || "thread") + "-" + Math.random().toString(36).slice(2, 6);
}

function rawFetch(input: RequestInfo | URL, init?: RequestInit) {
  return window.fetch(input, init);
}

export async function loadMeta(): Promise<StaticMeta> {
  if (!metaPromise) {
    metaPromise = rawFetch(BASE_PATH + "/data/meta.json").then((r) => { if (!r.ok) throw new Error("Could not load Quran data"); return r.json(); }).catch((error) => { metaPromise = null; throw error; });
  }
  return metaPromise;
}

export async function loadSurahData(surahId: number): Promise<{ surah: SurahDTO; verses: VerseDTO[] } | null> {
  if (surahCache.has(surahId)) return surahCache.get(surahId)!;
  try {
    const r = await rawFetch(BASE_PATH + "/data/surahs/" + surahId + ".json");
    if (r.ok) {
      const d = (await r.json()) as { surah: SurahDTO; verses: VerseDTO[] };
      surahCache.set(surahId, d);
      return d;
    }
  } catch {
    // A downloaded pack can still be read without the network.
  }
  const pack = await getOfflineSurahPack(surahId);
  if (!pack) return null;
  const d = { surah: pack.surah, verses: pack.verses };
  surahCache.set(surahId, d);
  return d;
}

async function loadSearchIndex(): Promise<SearchTuple[]> {
  if (!searchIndexPromise) {
    searchIndexPromise = rawFetch(BASE_PATH + "/data/search-index.json").then((r) => { if (!r.ok) throw new Error("Could not load Quran data"); return r.json(); }).catch((error) => { searchIndexPromise = null; throw error; });
  }
  return searchIndexPromise;
}

async function loadRootMap(): Promise<Record<string, Record<string, string[]>>> {
  if (!rootMapPromise) {
    rootMapPromise = rawFetch(BASE_PATH + "/data/root-map.json").then((r) => { if (!r.ok) throw new Error("Could not load Quran data"); return r.json(); }).catch((error) => { rootMapPromise = null; throw error; });
  }
  return rootMapPromise;
}

export async function loadPageBundle(pageNum: number) {
  const meta = await loadMeta();
  const overlapping = meta.surahs.filter((s) => s.pageStart <= pageNum && s.pageEnd >= pageNum);
  if (overlapping.length === 0) return null;
  const bundles = await Promise.all(overlapping.map((s) => loadSurahData(s.id)));
  const verses: VerseDTO[] = [];
  const surahs: SurahDTO[] = [];
  for (const b of bundles) {
    if (!b) continue;
    const match = b.verses.filter((v) => v.pageNumber === pageNum);
    if (match.length > 0) {
      verses.push(...match);
      surahs.push(b.surah);
    }
  }
  verses.sort((a, b) => a.surahId - b.surahId || a.ayahNumber - b.ayahNumber);
  if (verses.length === 0) return null;
  return {
    pageNumber: pageNum,
    juz: verses[0].juz,
    surahs,
    verses,
    prevPage: pageNum > 1 ? pageNum - 1 : null,
    nextPage: pageNum < 604 ? pageNum + 1 : null,
  };
}

export function getLocalPreferences(): PreferencesDTO {
  const saved = lsGet<Partial<PreferencesDTO>>("prefs", {});
  const wsId = saved.workspaceId || "local-" + Math.random().toString(36).slice(2, 10);
  const merged = { ...DEFAULT_PREFERENCES, ...saved, workspaceId: wsId };
  if (!saved.workspaceId) lsSet("prefs", merged);
  return merged;
}

function patchLocalPreferences(patch: Partial<PreferencesDTO>): PreferencesDTO {
  const cur = getLocalPreferences();
  const next: PreferencesDTO = { ...cur, ...patch };
  if (patch.tajweedMode !== undefined) next.tajweedHotspots = patch.tajweedMode !== "off";
  else if (patch.tajweedHotspots !== undefined) next.tajweedMode = patch.tajweedHotspots ? "hotspots" : "off";
  if (patch.lastReadVerseKey || patch.lastReadSurahId || patch.lastReadPage) {
    next.lastReadAt = new Date().toISOString();
  }
  lsSet("prefs", next);
  return next;
}

function getRawSalah(): SalahSlotDTO[] {
  const saved = lsGet<Array<SalahSlotDTO & { recitedDate?: string }> | null>("salah", null);
  const today = todayIso();
  if (!saved) return [];
  let changed = false;
  const rolled = saved.map((s) => {
    if (s.recitedToday && s.recitedDate && s.recitedDate !== today) {
      changed = true;
      return { ...s, recitedToday: false, recitedDate: today };
    }
    return s;
  });
  if (changed) lsSet("salah", rolled);
  return rolled;
}

export async function getHydratedSalah(): Promise<SalahSlotDTO[]> {
  const [meta, raw] = await Promise.all([loadMeta(), Promise.resolve(getRawSalah())]);
  const sMap = new Map(meta.surahs.map((s) => [s.id, s]));
  const uniqIds = Array.from(new Set(raw.map((r) => r.surahId)));
  await Promise.all(uniqIds.map((id) => loadSurahData(id)));
  return raw.map((r) => {
    const sd = surahCache.get(r.surahId);
    const s = sMap.get(r.surahId);
    const startA = Number(r.startVerseKey.split(":")[1] || 1);
    const endA = Number(r.endVerseKey.split(":")[1] || startA);
    const slice = (sd?.verses ?? []).filter((v) => v.ayahNumber >= startA && v.ayahNumber <= endA);
    return {
      ...r,
      surahName: s?.nameTranslit,
      surahArabic: s?.nameArabic,
      openingArabic: slice[0]?.textUthmani,
      openingTranslation: slice[0]?.translationEn,
      closingArabic: slice[slice.length - 1]?.textUthmani,
      previewVerses: slice.slice(0, 12).map((v) => ({
        verseKey: v.verseKey,
        textUthmani: v.textUthmani,
        textIndopak: v.textIndopak,
        translationEn: v.translationEn,
      })),
    };
  });
}

export function getLocalWirds(): WirdDTO[] {
  const saved = lsGet<Array<WirdDTO & { periodKey?: string }> | null>("wirds", null);
  if (!saved) return [];
  let changed = false;
  const rolled = saved.map((w) => {
    const exp = periodKey(w.schedule);
    if (w.periodKey !== exp) {
      changed = true;
      return { ...w, currentCount: w.periodKey ? 0 : w.currentCount, periodKey: exp };
    }
    return w;
  });
  if (changed) lsSet("wirds", rolled);
  return rolled;
}

export async function getLocalHifzRanges(): Promise<HifzRangeDTO[]> {
  const meta = await loadMeta();
  const sMap = new Map(meta.surahs.map((s) => [s.id, s]));
  const saved = lsGet<HifzRangeDTO[] | null>("hifz", null);
  const list = saved ?? [];
  return list.map((r) => ({
    ...r,
    surahName: sMap.get(r.surahId)?.nameTranslit,
    surahArabic: sMap.get(r.surahId)?.nameArabic,
  }));
}

export function getLocalVocab(): VocabItemDTO[] {
  const saved = lsGet<VocabItemDTO[] | null>("vocab", null);
  return saved ?? [];
}

function getRawThreads(): Array<{
  id: number; title: string; description: string; shareSlug: string;
  isPublic: boolean; tag: string; createdAt: string; updatedAt: string;
  items: Array<{ id: number; threadId: number; verseKey: string; note: string; sortOrder: number }>;
}> {
  const saved = lsGet<ReturnType<typeof getRawThreads> | null>("threads", null);
  return saved ?? [];
}

export async function getHydratedThreads(): Promise<ThreadDTO[]> {
  const [meta, raw] = await Promise.all([loadMeta(), Promise.resolve(getRawThreads())]);
  const sMap = new Map(meta.surahs.map((s) => [s.id, s]));
  const surahIds = new Set<number>();
  for (const t of raw) for (const it of t.items) surahIds.add(Number(it.verseKey.split(":")[0]));
  await Promise.all(Array.from(surahIds).map((id) => loadSurahData(id)));
  return raw.map((t) => ({
    ...t,
    items: [...t.items]
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((it) => {
        const sid = Number(it.verseKey.split(":")[0]);
        const v = surahCache.get(sid)?.verses.find((x) => x.verseKey === it.verseKey);
        return {
          ...it,
          verse: v
            ? {
                verseKey: v.verseKey,
                surahId: v.surahId,
                surahName: sMap.get(v.surahId)?.nameTranslit ?? "Surah " + v.surahId,
                textUthmani: v.textUthmani,
                textIndopak: v.textIndopak,
                translationEn: v.translationEn,
              }
            : undefined,
        };
      }),
  }));
}

export async function getHydratedBookmarks(): Promise<BookmarkDTO[]> {
  const meta = await loadMeta();
  const sMap = new Map(meta.surahs.map((s) => [s.id, s]));
  const saved = lsGet<Array<{ id: number; verseKey: string; label: string; createdAt: string }> | null>("bookmarks", null);
  const list = saved ?? [];
  const sids = Array.from(new Set(list.map((b) => Number(b.verseKey.split(":")[0]))));
  await Promise.all(sids.map((id) => loadSurahData(id)));
  return list.map((b) => {
    const sid = Number(b.verseKey.split(":")[0]);
    const v = surahCache.get(sid)?.verses.find((x) => x.verseKey === b.verseKey);
    return {
      ...b,
      verse: v
        ? {
            verseKey: v.verseKey,
            surahId: v.surahId,
            surahName: sMap.get(v.surahId)?.nameTranslit ?? "Surah " + v.surahId,
            textUthmani: v.textUthmani,
            translationEn: v.translationEn,
            pageNumber: v.pageNumber,
          }
        : undefined,
    };
  });
}

export function getLocalNotes(): UserNoteDTO[] {
  return lsGet<UserNoteDTO[]>("notes", []);
}

export function getLocalMistakes(): MistakeMarkerDTO[] {
  return lsGet<MistakeMarkerDTO[]>("mistakes", []);
}

export function getLocalKhatam(): KhatamPlanDTO | null {
  return lsGet<KhatamPlanDTO | null>("khatam", null);
}

export function getLocalLog(): ReadingLogDTO[] {
  return lsGet<ReadingLogDTO[]>("history", []);
}

export async function getAllLocalMutashabihat(): Promise<MutashabihatDTO[]> {
  const meta = await loadMeta();
  const custom = lsGet<MutashabihatDTO[]>("custom-mut", []);
  return [...custom, ...meta.mutashabihat];
}

export async function getRootConcordance(rawRoot: string) {
  const [meta, rMap] = await Promise.all([loadMeta(), loadRootMap()]);
  const compact = decodeURIComponent(rawRoot).replace(/\s+/g, "").trim();
  const rootRow = meta.roots.find((r) => r.rootArabic.replace(/\s+/g, "") === compact);
  if (!rootRow) return null;
  const occ = rMap[compact] ?? {};
  const allKeys = Object.keys(occ);
  const sliceKeys = allKeys.slice(0, 60);
  const sids = Array.from(new Set(sliceKeys.map((k) => Number(k.split(":")[0]))));
  await Promise.all(sids.map((id) => loadSurahData(id)));
  const sMap = new Map(meta.surahs.map((s) => [s.id, s.nameTranslit]));
  const verses = sliceKeys
    .map((vk) => {
      const v = surahCache.get(Number(vk.split(":")[0]))?.verses.find((x) => x.verseKey === vk);
      if (!v) return null;
      return {
        verseKey: v.verseKey,
        surahId: v.surahId,
        surahName: sMap.get(v.surahId) ?? "Surah " + v.surahId,
        pageNumber: v.pageNumber,
        textUthmani: v.textUthmani,
        translationEn: v.translationEn,
        matchedWords: occ[vk] ?? [],
      };
    })
    .filter(Boolean);
  return { root: rootRow, totalVerses: allKeys.length, verses };
}

function jsonRes(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function cleanTafsir(raw: string, maxLen?: number) {
  const c = raw.replace(/<[^>]+>/g, " ").replace(/\r/g, "").replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim();
  if (!maxLen || c.length <= maxLen) return c;
  const cut = c.slice(0, maxLen);
  const dot = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf("\n"));
  return (dot > maxLen * 0.6 ? cut.slice(0, dot + 1) : cut).trim() + " …";
}

async function handleApi(url: URL, init?: RequestInit): Promise<Response> {
  const method = (init?.method ?? "GET").toUpperCase();
  const path = url.pathname;
  const body = init?.body && typeof init.body === "string" ? JSON.parse(init.body) : {};

  if (path === "/api/health") return jsonRes({ ok: true, mode: "static" });

  // Surahs & Surah info
  if (path === "/api/surahs") {
    const meta = await loadMeta();
    return jsonRes({ surahs: meta.surahs, pages: meta.pages });
  }
  const surahInfoM = path.match(/^\/api\/surahs\/(\d+)\/info$/);
  if (surahInfoM) {
    const sid = Number(surahInfoM[1]);
    const cacheKey = "info:" + sid;
    const cached = lsGet<{ shortText: string; fullText: string; source: string } | null>(cacheKey, null);
    if (cached) return jsonRes({ surahId: sid, ...cached });
    const meta = await loadMeta();
    const s = meta.surahs.find((x) => x.id === sid);
    try {
      const r = await rawFetch("https://api.quran.com/api/v4/chapters/" + sid + "/info?language=en");
      if (r.ok) {
        const d = await r.json();
        const fullText = (d.chapter_info?.text || "").replace(/<\/(h\d|p|li)>/gi, "\n\n").replace(/<br\s*\/?>/gi, "\n").replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&nbsp;/g, " ").replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/\n{3,}/g, "\n\n").trim().slice(0, 6000);
        const out = { shortText: d.chapter_info?.short_text || s?.summary || "", fullText: fullText || s?.summary || "", source: d.chapter_info?.source || "Quran.com" };
        lsSet(cacheKey, out);
        return jsonRes({ surahId: sid, ...out });
      }
    } catch {}
    return jsonRes({ surahId: sid, shortText: s?.summary || "", fullText: s?.summary || "", source: "Tilawah" });
  }
    const surahM = path.match(/^\/api\/surahs\/(\d+)$/);
  if (surahM) {
    const d = await loadSurahData(Number(surahM[1]));
    return d ? jsonRes(d) : jsonRes({ error: "Not found" }, 404);
  }

  // Pages
  const pageM = path.match(/^\/api\/pages\/(\d+)$/);
  if (pageM) {
    const d = await loadPageBundle(Number(pageM[1]));
    return d ? jsonRes(d) : jsonRes({ error: "Not found" }, 404);
  }

  // Recitation timestamps (direct from Quran.com API — CORS *)
  const recM = path.match(/^\/api\/recitation\/(\d+)$/);
  if (recM) {
    const sid = Number(recM[1]);
    const reciterId = url.searchParams.get("reciter") ?? "Alafasy_128kbps";
    const reciter = getReciter(reciterId);
    const defaultUrl = getSurahAudioUrl(sid, reciter.id);
    if (!reciter.qdcId) return jsonRes({ surahId: sid, reciterId: reciter.id, reciterName: reciter.name, audioUrl: defaultUrl, timestamps: [], hasTimestamps: false });
    const cacheKey = "rec:" + reciter.id + ":" + sid;
    const cached = lsGet<{ audioUrl: string; timestamps: unknown[] } | null>(cacheKey, null);
    if (cached && cached.timestamps.length > 0) return jsonRes({ surahId: sid, reciterId: reciter.id, reciterName: reciter.name, ...cached, hasTimestamps: true });
    try {
      const r = await rawFetch("https://api.quran.com/api/v4/chapter_recitations/" + reciter.qdcId + "/" + sid + "?segments=true");
      if (r.ok) {
        const d = await r.json();
        const audioUrl = d.audio_file?.audio_url || defaultUrl;
        const timestamps = (d.audio_file?.timestamps ?? []).map((t: { verse_key: string; timestamp_from: number; timestamp_to: number; segments?: number[][] }) => ({
          verseKey: t.verse_key, fromMs: t.timestamp_from, toMs: t.timestamp_to,
          segments: (t.segments ?? []).map((s) => [s[0], s[1], s[2]]),
        }));
        if (timestamps.length > 0) lsSet(cacheKey, { audioUrl, timestamps });
        return jsonRes({ surahId: sid, reciterId: reciter.id, reciterName: reciter.name, audioUrl, timestamps, hasTimestamps: timestamps.length > 0 });
      }
    } catch {}
    return jsonRes({ surahId: sid, reciterId: reciter.id, reciterName: reciter.name, audioUrl: defaultUrl, timestamps: [], hasTimestamps: false });
  }

  // Tafsir (direct from spa5k CDN — CORS *)
  const tafM = path.match(/^\/api\/tafsir\/(.+)$/);
  if (tafM) {
    const vk = decodeURIComponent(tafM[1]);
    const wantFull = url.searchParams.get("full") === "1";
    const [sid, anum] = vk.split(":").map(Number);
    const sd = await loadSurahData(sid);
    const v = sd?.verses.find((x) => x.verseKey === vk);
    const cacheKey = "taf:" + vk;
    const saved = lsGet<{ ik?: string; jl?: string; tz?: string }>(cacheKey, {});
    let ik = v?.tafsirIbnKathir || saved.ik || "";
    let jl = v?.tafsirJalalayn || saved.jl || "";
    let tz = v?.tafsirAsSadi || saved.tz || "";
    const thirdLabel = v?.tafsirThirdSource || "Tazkirul Quran";
    const getOne = async (slug: string) => {
      try {
        const r = await rawFetch("https://cdn.jsdelivr.net/gh/spa5k/tafsir_api@main/tafsir/" + slug + "/" + sid + "/" + anum + ".json");
        if (!r.ok) return "";
        const d = await r.json();
        return d.text ? cleanTafsir(d.text) : "";
      } catch { return ""; }
    };
    const [fik, fjl, ftz] = await Promise.all([
      !ik || (wantFull && ik.endsWith(" …")) ? getOne("en-tafisr-ibn-kathir") : Promise.resolve(ik),
      !jl ? getOne("en-al-jalalayn") : Promise.resolve(jl),
      !tz ? getOne("en-tazkirul-quran") : Promise.resolve(tz),
    ]);
    ik = fik || ik; jl = fjl || jl; tz = ftz || tz;
    if (ik || jl || tz) lsSet(cacheKey, { ik, jl, tz });
    const truncated = !wantFull && ik.length > 1800;
    return jsonRes({
      verseKey: vk,
      ibnKathir: truncated ? cleanTafsir(ik, 1800) : ik || "Commentary unavailable offline.",
      ibnKathirTruncated: truncated || ik.endsWith(" …"),
      jalalayn: jl || "Commentary unavailable offline.",
      asSadi: tz || "Commentary unavailable offline.",
      thirdLabel,
    });
  }

  // Translations (direct from fawazahmed0 CDN — CORS *)
  const trM = path.match(/^\/api\/translations\/(\d+)$/);
  if (trM) {
    const sid = Number(trM[1]);
    const ed = url.searchParams.get("edition") ?? "sahih";
    if (ed === "sahih") {
      const sd = await loadSurahData(sid);
      const map: Record<string, string> = {};
      for (const v of sd?.verses ?? []) map[v.verseKey] = v.translationEn;
      return jsonRes({ edition: ed, surahId: sid, verses: map });
    }
    const cacheKey = "tr:" + ed + ":" + sid;
    const cached = lsGet<Record<string, string> | null>(cacheKey, null);
    if (cached) return jsonRes({ edition: ed, surahId: sid, verses: cached });
    const meta = TRANSLATION_EDITIONS.find((e) => e.id === ed);
    if (!meta?.cdn) return jsonRes({ error: "Unknown edition" }, 400);
    const r = await rawFetch("https://cdn.jsdelivr.net/gh/fawazahmed0/quran-api@1/editions/" + meta.cdn + "/" + sid + ".json");
    if (!r.ok) return jsonRes({ error: "Unavailable" }, 502);
    const d = await r.json();
    const map: Record<string, string> = {};
    for (const item of d.chapter ?? []) map[item.chapter + ":" + item.verse] = (item.text ?? "").trim();
    lsSet(cacheKey, map);
    return jsonRes({ edition: ed, surahId: sid, verses: map });
  }

  // Prayer times (direct from Aladhan — CORS *)
  if (path === "/api/prayer-times") {
    const city = url.searchParams.get("city") ?? "";
    const country = url.searchParams.get("country") ?? "";
    const method = url.searchParams.get("method") ?? "2";
    const r = await rawFetch("https://api.aladhan.com/v1/timingsByCity?city=" + encodeURIComponent(city) + "&country=" + encodeURIComponent(country) + "&method=" + method);
    if (!r.ok) return jsonRes({ error: "Unavailable" }, 502);
    const d = await r.json();
    const t = d.data?.timings ?? {};
    const h = d.data?.date?.hijri;
    return jsonRes({
      city, country,
      readableDate: d.data?.date?.readable ?? "",
      hijriDate: h ? h.day + " " + (h.month?.en ?? "") + " " + h.year + " AH" : "",
      timings: { fajr: t.Fajr ?? "", sunrise: t.Sunrise ?? "", dhuhr: t.Dhuhr ?? "", asr: t.Asr ?? "", maghrib: t.Maghrib ?? "", isha: t.Isha ?? "" },
    });
  }

  // Search
  if (path === "/api/search") {
    const q = (url.searchParams.get("q") ?? "").trim();
    const offset = Math.max(0, Number(url.searchParams.get("offset") ?? 0));
    const limit = Math.min(50, Math.max(10, Number(url.searchParams.get("limit") ?? 24)));
    const juzFilter = Number(url.searchParams.get("juz") ?? 0);
    const placeFilter = url.searchParams.get("place") ?? "";
    if (!q) return jsonRes({ surahs: [], roots: [], verses: [], totalVerses: 0, hasMore: false });
    const [meta, idx] = await Promise.all([loadMeta(), loadSearchIndex()]);
    const sMap = new Map(meta.surahs.map((s) => [s.id, s]));
    const qLower = q.toLowerCase();
    const qCompact = qLower.replace(/[\s\-_'"`’]/g, "");
    const qNormAr = normalizeArabic(q);
    const hasArabic = /[\u0600-\u06FF]/.test(q);
    const isVerseKey = /^\d{1,3}:\d{1,3}$/.test(q);
    const isSurahNum = /^\d{1,3}$/.test(q);
    const aliasIds = new Set<number>(SURAH_ALIASES[qCompact] ?? []);
    const matchedSurahs = meta.surahs.filter((s) => {
      if (placeFilter && s.revelationPlace !== placeFilter) return false;
      if (juzFilter > 0 && s.juzStart !== juzFilter) return false;
      if (isSurahNum) return s.id === Number(q);
      if (isVerseKey) return s.id === Number(q.split(":")[0]);
      if (aliasIds.has(s.id)) return true;
      const tc = s.nameTranslit.toLowerCase().replace(/[\s\-_'"`’]/g, "");
      return s.nameTranslit.toLowerCase().includes(qLower) || tc.includes(qCompact) || s.nameEnglish.toLowerCase().includes(qLower) || (hasArabic && normalizeArabic(s.nameArabic).includes(qNormAr));
    }).slice(0, 10);
    const asciiLat = qLower.replace(/[\s\-_.ʿʾ']/g, "").replace(/ḥ/g, "h").replace(/ṣ/g, "s").replace(/ḍ/g, "d").replace(/ṭ/g, "t").replace(/ẓ/g, "z");
    const spacedAr = qNormAr.replace(/\s+/g, "").split("").join(" ");
    const matchedRoots = !isVerseKey && !isSurahNum && ((hasArabic && qNormAr.replace(/\s+/g, "").length >= 2) || (!hasArabic && qLower.length >= 3))
      ? meta.roots.filter((r) => {
          if (hasArabic) return r.rootArabic === spacedAr || r.rootArabic.includes(spacedAr);
          const rl = r.rootLatin.toLowerCase().replace(/[\s\-_.ʿʾ']/g, "").replace(/ḥ/g, "h").replace(/ṣ/g, "s").replace(/ḍ/g, "d").replace(/ṭ/g, "t").replace(/ẓ/g, "z");
          return rl === asciiLat || r.rootMeaning.toLowerCase().includes(qLower);
        }).slice(0, 6).map((r) => ({ rootArabic: r.rootArabic, rootLatin: r.rootLatin, rootMeaning: r.rootMeaning, rootFrequency: r.frequency, sampleWord: r.sampleWord, sampleVerseKey: r.sampleVerseKey, matchingVerseKeys: r.sampleKeys, localMatches: r.verseCount }))
      : [];
    const placeSet = placeFilter ? new Set(meta.surahs.filter((s) => s.revelationPlace === placeFilter).map((s) => s.id)) : null;
    const allHits = idx.filter((t) => {
      if (juzFilter > 0 && t[3] !== juzFilter) return false;
      if (placeSet && !placeSet.has(t[1])) return false;
      if (isVerseKey) return t[0] === q;
      if (isSurahNum) return t[1] === Number(q) && Number(t[0].split(":")[1]) <= 5;
      if (hasArabic) return t[4].includes(qNormAr);
      return t[6].toLowerCase().includes(qLower) || t[7].toLowerCase().includes(qLower);
    });
    const slice = allHits.slice(offset, offset + limit).map((t) => ({
      verseKey: t[0], surahId: t[1], surahName: sMap.get(t[1])?.nameTranslit ?? "Surah " + t[1],
      pageNumber: t[2], textUthmani: t[5], translationEn: t[6],
    }));
    return jsonRes({ surahs: matchedSurahs, roots: matchedRoots, verses: slice, totalVerses: allHits.length, hasMore: offset + limit < allHits.length });
  }

  // Roots
  if (path === "/api/roots") {
    const meta = await loadMeta();
    const q = (url.searchParams.get("q") ?? "").trim().toLowerCase();
    const limit = Math.min(100, Number(url.searchParams.get("limit") ?? 48));
    const offset = Math.max(0, Number(url.searchParams.get("offset") ?? 0));
    const qAsc = q.replace(/[\s\-_.ʿʾ']/g, "").replace(/ḥ/g, "h").replace(/ṣ/g, "s").replace(/ḍ/g, "d").replace(/ṭ/g, "t").replace(/ẓ/g, "z");
    const qSpaced = q.replace(/\s+/g, "").split("").join(" ");
    const filtered = !q ? meta.roots : meta.roots.filter((r) => {
      const rl = r.rootLatin.toLowerCase().replace(/[\s\-_.ʿʾ']/g, "").replace(/ḥ/g, "h").replace(/ṣ/g, "s").replace(/ḍ/g, "d").replace(/ṭ/g, "t").replace(/ẓ/g, "z");
      return r.rootArabic.includes(qSpaced) || rl.includes(qAsc) || r.rootMeaning.toLowerCase().includes(q);
    });
    return jsonRes({ roots: filtered.slice(offset, offset + limit), total: filtered.length });
  }

  // Moods
  if (path === "/api/moods") {
    const meta = await loadMeta();
    const slug = url.searchParams.get("slug");
    if (!slug) return jsonRes({ moods: meta.moods });
    const mood = meta.moods.find((m) => m.slug === slug);
    if (!mood) return jsonRes({ error: "Not found" }, 404);
    const sMap = new Map(meta.surahs.map((s) => [s.id, s]));
    await Promise.all(Array.from(new Set(mood.verseKeys.map((k) => Number(k.split(":")[0])))).map((id) => loadSurahData(id)));
    const verses = mood.verseKeys.map((vk) => {
      const v = surahCache.get(Number(vk.split(":")[0]))?.verses.find((x) => x.verseKey === vk);
      if (!v) return null;
      return { verseKey: v.verseKey, surahId: v.surahId, surahName: sMap.get(v.surahId)?.nameTranslit, pageNumber: v.pageNumber, textUthmani: v.textUthmani, textIndopak: v.textIndopak, translationEn: v.translationEn, tafsirAsSadi: v.tafsirAsSadi };
    }).filter(Boolean);
    return jsonRes({ mood, verses });
  }

  // Mutashabihat
  if (path === "/api/mutashabihat") {
    if (method === "GET") return jsonRes({ items: await getAllLocalMutashabihat() });
    if (method === "POST") {
      const custom = lsGet<MutashabihatDTO[]>("custom-mut", []);
      const s1 = await loadSurahData(Number(String(body.sourceVerseKey).split(":")[0]));
      const s2 = await loadSurahData(Number(String(body.targetVerseKey).split(":")[0]));
      const v1 = s1?.verses.find((v) => v.verseKey === body.sourceVerseKey);
      const v2 = s2?.verses.find((v) => v.verseKey === body.targetVerseKey);
      if (!v1 || !v2) return jsonRes({ error: "Verse key not found" }, 404);
      const next: MutashabihatDTO = {
        id: Date.now(), workspaceId: "local",
        sourceVerseKey: v1.verseKey, targetVerseKey: v2.verseKey,
        similarityLabel: body.similarityLabel || "Personal Pair",
        sourceHighlight: v1.textUthmani.slice(0, 120), targetHighlight: v2.textUthmani.slice(0, 120),
        sourceHighlightEn: v1.translationEn.slice(0, 100), targetHighlightEn: v2.translationEn.slice(0, 100),
        contextNote: body.contextNote || "Saved locally.", memoryCue: body.memoryCue || "Compare differing words.",
        sourceVerse: { verseKey: v1.verseKey, surahId: v1.surahId, surahName: s1!.surah.nameTranslit, textUthmani: v1.textUthmani, textIndopak: v1.textIndopak, translationEn: v1.translationEn },
        targetVerse: { verseKey: v2.verseKey, surahId: v2.surahId, surahName: s2!.surah.nameTranslit, textUthmani: v2.textUthmani, textIndopak: v2.textIndopak, translationEn: v2.translationEn },
      };
      lsSet("custom-mut", [next, ...custom]);
      return jsonRes({ items: await getAllLocalMutashabihat() }, 201);
    }
    if (method === "DELETE") {
      const id = Number(url.searchParams.get("id"));
      lsSet("custom-mut", lsGet<MutashabihatDTO[]>("custom-mut", []).filter((m) => m.id !== id));
      return jsonRes({ items: await getAllLocalMutashabihat() });
    }
  }

  // Preferences
  if (path === "/api/preferences") {
    return jsonRes({ preferences: method === "PATCH" ? patchLocalPreferences(body) : getLocalPreferences() });
  }

  // Salah
  if (path === "/api/salah") {
    const raw = getRawSalah();
    const today = todayIso();
    if (method === "PUT") {
      const idx = raw.findIndex((s) => s.prayer === body.prayer && s.rakah === body.rakah);
      const updated = { id: idx >= 0 ? raw[idx].id : Date.now(), ...body, recitedToday: body.recitedToday ?? false, recitedDate: body.recitedToday ? today : "" };
      if (idx >= 0) raw[idx] = updated; else raw.push(updated);
      lsSet("salah", raw);
    } else if (method === "PATCH") {
      if (body.resetAll) {
        lsSet("salah", raw.map((s) => ({ ...s, recitedToday: false, recitedDate: today })));
      } else if (body.id) {
        lsSet("salah", raw.map((s) => (s.id === body.id ? { ...s, ...body, recitedDate: body.recitedToday ? today : "" } : s)));
      }
    }
    return jsonRes({ slots: await getHydratedSalah() });
  }

  // Wirds
  if (path === "/api/wirds") {
    const list = getLocalWirds() as Array<WirdDTO & { periodKey?: string }>;
    if (method === "POST") {
      list.push({ id: Date.now(), title: body.title, schedule: body.schedule || "daily", targetCount: Number(body.targetCount) || 10, currentCount: 0, unit: body.unit || "verses", linkedSurahId: body.linkedSurahId ?? null, linkedVerseKey: body.linkedVerseKey ?? null, isActive: true, lastCompletedDate: null, periodKey: periodKey(body.schedule || "daily") });
      lsSet("wirds", list);
    } else if (method === "PATCH") {
      lsSet("wirds", list.map((w) => w.id === body.id ? { ...w, ...body, currentCount: Math.min(body.targetCount ?? w.targetCount, Math.max(0, body.currentCount ?? w.currentCount)) } : w));
    } else if (method === "DELETE") {
      lsSet("wirds", list.filter((w) => w.id !== Number(url.searchParams.get("id"))));
    }
    return jsonRes({ wirds: getLocalWirds() });
  }

  // Hifz ranges + SM-2 SRS
  if (path === "/api/hifz-ranges") {
    const list = await getLocalHifzRanges();
    if (method === "POST") {
      const created: HifzRangeDTO = { id: Date.now(), title: body.title, surahId: body.surahId, startVerseKey: body.startVerseKey, endVerseKey: body.endVerseKey, verseRepeat: body.verseRepeat ?? 3, blockRepeat: body.blockRepeat ?? 3, echoMultiplier: body.echoMultiplier ?? 1, confidence: body.confidence ?? "new", sessionsCompleted: 0, srsStage: "sabaq", easeFactor: 2.5, intervalDays: 1, nextReviewDate: todayIso(), lastPracticedAt: new Date().toISOString() };
      lsSet("hifz", [created, ...list]);
      return jsonRes({ id: created.id, ranges: await getLocalHifzRanges() }, 201);
    }
    if (method === "PATCH") {
      const next = list.map((r) => {
        if (r.id !== body.id) return r;
        if (body.reviewQuality !== undefined) {
          const q = Number(body.reviewQuality);
          const ef = Math.max(1.3, r.easeFactor + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02)));
          const interval = q < 3 ? 1 : r.intervalDays <= 1 ? (q === 5 ? 4 : 2) : Math.round(r.intervalDays * ef);
          const dt = new Date(); dt.setUTCDate(dt.getUTCDate() + interval);
          return { ...r, easeFactor: Number(ef.toFixed(2)), intervalDays: interval, nextReviewDate: localDateKey(dt), srsStage: (interval >= 14 ? "manzil" : interval >= 3 ? "sabqi" : "sabaq") as HifzRangeDTO["srsStage"], confidence: (interval >= 14 ? "solid" : interval >= 3 ? "building" : "new") as HifzRangeDTO["confidence"], sessionsCompleted: r.sessionsCompleted + 1, lastPracticedAt: new Date().toISOString() };
        }
        return { ...r, ...body, sessionsCompleted: body.incrementSession ? r.sessionsCompleted + 1 : r.sessionsCompleted };
      });
      lsSet("hifz", next);
    } else if (method === "DELETE") {
      lsSet("hifz", list.filter((r) => r.id !== Number(url.searchParams.get("id"))));
    }
    return jsonRes({ ranges: await getLocalHifzRanges() });
  }

  // Vocab
  if (path === "/api/vocab") {
    const list = getLocalVocab();
    if (method === "POST") {
      const existing = list.findIndex((v) => v.rootArabic === body.rootArabic);
      if (existing >= 0) list[existing] = { ...list[existing], ...body };
      else list.unshift({ id: Date.now(), ...body, mastery: "learning", reviewCount: 0, notes: body.notes ?? "", createdAt: new Date().toISOString() });
      lsSet("vocab", list);
    } else if (method === "PATCH") {
      lsSet("vocab", list.map((v) => v.id === body.id ? { ...v, ...body, reviewCount: body.incrementReview ? v.reviewCount + 1 : v.reviewCount } : v));
    } else if (method === "DELETE") {
      lsSet("vocab", list.filter((v) => v.id !== Number(url.searchParams.get("id"))));
    }
    return jsonRes({ items: getLocalVocab() });
  }

  // Threads & thread items
  if (path === "/api/threads") {
    const raw = getRawThreads();
    if (method === "POST") {
      const id = Date.now();
      const now = new Date().toISOString();
      const items = body.initialVerseKey ? [{ id: id + 1, threadId: id, verseKey: body.initialVerseKey, note: body.initialNote || "", sortOrder: 0 }] : [];
      raw.unshift({ id, title: body.title, description: body.description || "", tag: body.tag || "Reflection", isPublic: body.isPublic ?? true, shareSlug: slugifyLocal(body.title), createdAt: now, updatedAt: now, items });
      lsSet("threads", raw);
      return jsonRes({ id, threads: await getHydratedThreads() }, 201);
    }
    if (method === "PATCH") {
      lsSet("threads", raw.map((t) => (t.id === body.id ? { ...t, ...body, updatedAt: new Date().toISOString() } : t)));
    } else if (method === "DELETE") {
      lsSet("threads", raw.filter((t) => t.id !== Number(url.searchParams.get("id"))));
    }
    return jsonRes({ threads: await getHydratedThreads() });
  }
  if (path === "/api/threads/items") {
    const raw = getRawThreads();
    if (method === "POST") {
      const t = raw.find((x) => x.id === body.threadId);
      if (!t) return jsonRes({ error: "Thread not found" }, 404);
      t.items.push({ id: Date.now(), threadId: t.id, verseKey: body.verseKey, note: body.note || "", sortOrder: t.items.length });
      lsSet("threads", raw);
    } else if (method === "PATCH") {
      for (const t of raw) {
        const idx = t.items.findIndex((i) => i.id === body.id);
        if (idx >= 0) {
          if (body.note !== undefined) t.items[idx].note = body.note;
          if (body.move) {
            const swap = body.move === "up" ? idx - 1 : idx + 1;
            if (swap >= 0 && swap < t.items.length) {
              const tmp = t.items[idx]; t.items[idx] = t.items[swap]; t.items[swap] = tmp;
              t.items.forEach((x, k) => { x.sortOrder = k; });
            }
          }
          break;
        }
      }
      lsSet("threads", raw);
    } else if (method === "DELETE") {
      const id = Number(url.searchParams.get("id"));
      for (const t of raw) t.items = t.items.filter((i) => i.id !== id);
      lsSet("threads", raw);
    }
    return jsonRes({ threads: await getHydratedThreads() });
  }

  // Bookmarks
  if (path === "/api/bookmarks") {
    const list = lsGet<Array<{ id: number; verseKey: string; label: string; createdAt: string }>>("bookmarks", []);
    let bookmarked = true;
    if (method === "POST") {
      const idx = list.findIndex((b) => b.verseKey === body.verseKey);
      if (idx >= 0 && body.toggle !== false) { list.splice(idx, 1); bookmarked = false; }
      else if (idx >= 0) list[idx].label = body.label ?? "";
      else list.unshift({ id: Date.now(), verseKey: body.verseKey, label: body.label ?? "", createdAt: new Date().toISOString() });
      lsSet("bookmarks", list);
    } else if (method === "DELETE") {
      lsSet("bookmarks", list.filter((b) => b.verseKey !== url.searchParams.get("verseKey")));
    }
    return jsonRes({ bookmarked, bookmarks: await getHydratedBookmarks() });
  }

  // Notes
  if (path === "/api/notes") {
    let list = getLocalNotes();
    if (method === "POST") {
      if (!body.note?.trim()) list = list.filter((n) => n.verseKey !== body.verseKey);
      else {
        const idx = list.findIndex((n) => n.verseKey === body.verseKey);
        if (idx >= 0) list[idx] = { ...list[idx], note: body.note.trim(), updatedAt: new Date().toISOString() };
        else list.unshift({ id: Date.now(), verseKey: body.verseKey, note: body.note.trim(), updatedAt: new Date().toISOString() });
      }
      lsSet("notes", list);
    } else if (method === "DELETE") {
      lsSet("notes", list.filter((n) => n.verseKey !== url.searchParams.get("verseKey")));
    }
    return jsonRes({ notes: getLocalNotes() });
  }

  // Mistakes
  if (path === "/api/mistakes") {
    let list = getLocalMistakes();
    let flagged = true;
    if (method === "POST") {
      const idx = list.findIndex((m) => m.verseKey === body.verseKey && m.wordPosition === body.wordPosition);
      if (idx >= 0 && body.toggle !== false && list[idx].severity === body.severity) { list.splice(idx, 1); flagged = false; }
      else if (idx >= 0) list[idx] = { ...list[idx], severity: body.severity, note: body.note ?? "" };
      else list.unshift({ id: Date.now(), verseKey: body.verseKey, wordPosition: body.wordPosition, wordText: body.wordText ?? "", severity: body.severity, note: body.note ?? "", createdAt: new Date().toISOString() });
      lsSet("mistakes", list);
    } else if (method === "DELETE") {
      lsSet("mistakes", list.filter((m) => m.id !== Number(url.searchParams.get("id"))));
    }
    return jsonRes({ flagged, markers: getLocalMistakes() });
  }

  // Khatam
  if (path === "/api/khatam") {
    if (method === "PUT") {
      const plan: KhatamPlanDTO = { workspaceId: "local", title: body.title || "30-Day Khatam", targetDays: Number(body.targetDays) || 30, startDate: body.startDate || todayIso(), currentPage: Number(body.currentPage) || 1, perPrayerMode: body.perPrayerMode ?? true, isActive: true };
      lsSet("khatam", plan);
    } else if (method === "DELETE") {
      localStorage.setItem(storageKey("khatam"), "null");
    }
    return jsonRes({ plan: getLocalKhatam() });
  }

  // History
  if (path === "/api/history") {
    const list = getLocalLog();
    if (method === "POST") {
      const t = todayIso();
      const idx = list.findIndex((e) => e.date === t);
      if (idx >= 0) {
        list[idx].versesRead += body.versesRead || 0;
        list[idx].pagesRead += body.pagesRead || 0;
        list[idx].minutesRead += body.minutesRead || 0;
      } else list.unshift({ date: t, versesRead: body.versesRead || 0, pagesRead: body.pagesRead || 0, minutesRead: body.minutesRead || 0 });
      lsSet("history", list);
    }
    return jsonRes({ log: getLocalLog() });
  }

  // Offline packs metadata
  if (path === "/api/offline-packs") {
    const list = lsGet<OfflinePackDTO[]>("packs", []);
    if (method === "POST") {
      const idx = list.findIndex((p) => p.surahId === body.surahId);
      const item: OfflinePackDTO = { surahId: body.surahId, includeAudio: Boolean(body.includeAudio), sizeKb: body.sizeKb || 24, downloadedAt: new Date().toISOString() };
      if (idx >= 0) list[idx] = item; else list.push(item);
      lsSet("packs", list);
    } else if (method === "DELETE") {
      lsSet("packs", list.filter((p) => p.surahId !== Number(url.searchParams.get("surahId"))));
    }
    return jsonRes({ packs: lsGet<OfflinePackDTO[]>("packs", []) });
  }

  // One-tap full Quran text bundle
  if (path === "/api/offline-bundle") {
    const [meta, idx] = await Promise.all([loadMeta(), loadSearchIndex()]);
    return jsonRes({
      surahs: meta.surahs,
      verses: idx.map((t) => ({
        verseKey: t[0], surahId: t[1], ayahNumber: Number(t[0].split(":")[1]),
        juz: t[3], pageNumber: t[2], textUthmani: t[5], translationEn: t[6], transliteration: t[7],
      })),
      cachedAt: new Date().toISOString(),
    });
  }

  // Full JSON backup export / import
  if (path === "/api/backup") {
    if (method === "GET") {
      return jsonRes({
        exportedAt: new Date().toISOString(),
        version: 2,
        preferences: getLocalPreferences(),
        salah: getRawSalah(),
        hifzRanges: await getLocalHifzRanges(),
        wirds: getLocalWirds(),
        vocab: getLocalVocab(),
        threads: getRawThreads(),
        bookmarks: lsGet("bookmarks", []),
        notes: getLocalNotes(),
        mistakes: getLocalMistakes(),
        khatam: getLocalKhatam(),
        history: getLocalLog(),
        customMutashabihat: lsGet("custom-mut", []),
      });
    }
    if (body.switchOnly) return jsonRes({ error: "Sign in on the other device instead." }, 400);
    if (body.preferences) lsSet("prefs", body.preferences);
    if (Array.isArray(body.salah)) lsSet("salah", body.salah);
    if (Array.isArray(body.hifzRanges)) lsSet("hifz", body.hifzRanges);
    if (Array.isArray(body.wirds)) lsSet("wirds", body.wirds);
    if (Array.isArray(body.vocab)) lsSet("vocab", body.vocab);
    if (Array.isArray(body.threads)) lsSet("threads", body.threads);
    if (Array.isArray(body.bookmarks)) lsSet("bookmarks", body.bookmarks);
    if (Array.isArray(body.notes)) lsSet("notes", body.notes);
    if (Array.isArray(body.mistakes)) lsSet("mistakes", body.mistakes);
    if (body.khatam) lsSet("khatam", body.khatam);
    if (Array.isArray(body.history)) lsSet("history", body.history);
    if (Array.isArray(body.customMutashabihat)) lsSet("custom-mut", body.customMutashabihat);
    return jsonRes({ ok: true });
  }

  return jsonRes({ error: "Unknown endpoint: " + path }, 404);
}

let installed = false;
export function initWorkspaceSync() {
  if (typeof window === "undefined" || installed) return;
  installed = true;
  window.addEventListener("online", () => void flushPendingWorkspace());
}

/** Explicit client data layer; never replaces the browser fetch implementation. */
export async function workspaceRequest(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
    const rawUrl = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    const url = new URL(rawUrl, window.location.origin);
    if (url.origin === window.location.origin && (url.pathname.startsWith("/api/") || url.pathname.startsWith(BASE_PATH + "/api/"))) {
      const normalized = new URL(url.href);
      if (normalized.pathname.startsWith(BASE_PATH + "/api/")) {
        normalized.pathname = normalized.pathname.slice(BASE_PATH.length);
      }
      const method = (init?.method ?? "GET").toUpperCase();
      const user = activeUser;
      if (normalized.pathname === "/api/backup" && method !== "GET" && user) {
        if (!navigator.onLine || hasPendingWorkspaceChanges()) return jsonRes({ error: "Sync pending changes before importing a backup." }, 409);
        const task = mutationQueue.then(() => syncBackup(user, normalized, init));
        mutationQueue = task.catch(() => {});
        try { return await task; } catch { window.dispatchEvent(new Event("tilawah:sync-error")); return jsonRes({ error: "Unable to import backup." }, 503); }
      }
      const key = PERSONAL_PATHS[normalized.pathname];
      if (user && key && method !== "GET") {
        const task = mutationQueue.then(() => localMutation(user, key, normalized, init));
        mutationQueue = task.catch(() => {});
        try { return await task; }
        catch { window.dispatchEvent(new Event("tilawah:sync-error")); return jsonRes({ error: "Unable to sync changes. Please try again." }, 503); }
      }
      return handleApi(normalized, init);
    }
    return window.fetch(input, init);
}
