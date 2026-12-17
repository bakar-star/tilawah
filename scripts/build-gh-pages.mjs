#!/usr/bin/env node
/**
 * Builds Tilawah as a 100% functional static web app for GitHub Pages (https://bakar-star.github.io/tilawah/).
 *
 * - Runs inside an isolated temp directory (/tmp/tilawah-gh-pages) so the fullstack
 *   Next.js + PostgreSQL source on `main` remains completely untouched.
 * - Exports static Quran data from PostgreSQL into out/data/ (meta, 114 surah JSONs,
 *   search index, root concordance map) — zero database needed at runtime!
 * - Installs a client-side fetch adapter for /api/* backed by static JSON + localStorage
 *   + direct CORS calls to Quran.com, QuranicAudio, EveryAyah, spa5k tafsir, fawazahmed0
 *   translations, and Aladhan prayer times.
 *
 * Usage:
 *   DATABASE_URL=postgresql://... node scripts/build-gh-pages.mjs
 *   Optionally pass --base-path=/tilawah (default)
 */

import fs from "node:fs";
import path from "node:path";
import { execSync } from "node:child_process";
import pg from "pg";
import dotenv from "dotenv";

dotenv.config({ path: path.join(process.cwd(), ".env") });

const BASE_PATH = (
  process.argv.find((a) => a.startsWith("--base-path="))?.split("=")[1] ??
  process.env.GH_PAGES_BASE_PATH ??
  "/tilawah"
).replace(/\/$/, "");

const ROOT_DIR = process.cwd();
const BUILD_DIR = "/tmp/tilawah-gh-pages";
const OUT_DIR = path.join(BUILD_DIR, "out");
const DB_URL = process.env.DATABASE_URL || "postgresql://postgres:postgres@127.0.0.1:5432/app_db";

function copyDir(src, dst) {
  fs.mkdirSync(dst, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, entry.name);
    const d = path.join(dst, entry.name);
    if (entry.isDirectory()) copyDir(s, d);
    else fs.copyFileSync(s, d);
  }
}

function replaceInFile(filePath, replacements) {
  if (!fs.existsSync(filePath)) return;
  let txt = fs.readFileSync(filePath, "utf8");
  for (const [from, to] of replacements) {
    txt = txt.split(from).join(to);
  }
  fs.writeFileSync(filePath, txt, "utf8");
}

function walkFiles(dir, cb) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, entry.name);
    if (entry.isDirectory()) walkFiles(p, cb);
    else cb(p);
  }
}

async function exportQuranData(dataDir) {
  console.log("Exporting full Quran static JSON datasets from PostgreSQL...");
  fs.mkdirSync(path.join(dataDir, "surahs"), { recursive: true });

  const pool = new pg.Pool({ connectionString: DB_URL });
  try {
    const [surahsRes, versesRes, wordsRes, rootsRes, mutRes, moodsRes] = await Promise.all([
      pool.query("SELECT * FROM surahs ORDER BY id"),
      pool.query("SELECT * FROM verses ORDER BY surah_id, ayah_number"),
      pool.query("SELECT * FROM verse_words ORDER BY verse_key, position"),
      pool.query("SELECT * FROM roots ORDER BY frequency DESC"),
      pool.query("SELECT * FROM mutashabihat WHERE workspace_id IS NULL ORDER BY id"),
      pool.query("SELECT * FROM mood_pathways ORDER BY sort_order"),
    ]);

    const surahs = surahsRes.rows.map((s) => ({
      id: s.id,
      nameArabic: s.name_arabic,
      nameTranslit: s.name_translit,
      nameEnglish: s.name_english,
      revelationPlace: s.revelation_place,
      totalVerses: s.total_verses,
      seededVersesCount: s.seeded_verses_count,
      isComplete: s.is_complete,
      bismillahPre: s.bismillah_pre,
      juzStart: s.juz_start,
      pageStart: s.page_start,
      pageEnd: s.page_end,
      summary: s.summary,
      estimatedPackKb: s.estimated_pack_kb,
    }));
    const surahMap = new Map(surahs.map((s) => [s.id, s]));

    const wordsByVerse = new Map();
    const rootVerseMap = new Map();
    for (const w of wordsRes.rows) {
      const dto = {
        id: w.id,
        verseKey: w.verse_key,
        position: w.position,
        textUthmani: w.text_uthmani,
        textIndopak: w.text_indopak,
        transliteration: w.transliteration,
        meaningEn: w.meaning_en,
        rootArabic: w.root_arabic,
        rootLatin: w.root_latin,
        rootMeaning: w.root_meaning,
        rootFrequency: w.root_frequency,
        lemma: w.lemma,
        pos: w.pos,
        verbForm: w.verb_form,
        lineNumber: w.line_number,
        audioUrl: w.audio_url,
      };
      const arr = wordsByVerse.get(w.verse_key) ?? [];
      arr.push(dto);
      wordsByVerse.set(w.verse_key, arr);

      if (w.root_arabic) {
        const key = w.root_arabic.replace(/\s+/g, "");
        let entry = rootVerseMap.get(key);
        if (!entry) {
          entry = new Map();
          rootVerseMap.set(key, entry);
        }
        const matched = entry.get(w.verse_key) ?? [];
        if (!matched.includes(w.text_uthmani)) matched.push(w.text_uthmani);
        entry.set(w.verse_key, matched);
      }
    }

    const rawVerseMap = new Map();
    const verseDtosBySurah = new Map();
    const pagesAgg = new Map();
    const searchIndex = [];

    for (const v of versesRes.rows) {
      const dto = {
        id: v.id,
        verseKey: v.verse_key,
        surahId: v.surah_id,
        ayahNumber: v.ayah_number,
        juz: v.juz,
        pageNumber: v.page_number,
        lineStart: v.line_start,
        lineEnd: v.line_end,
        textUthmani: v.text_uthmani,
        textIndopak: v.text_indopak,
        textWarsh: v.text_warsh,
        tajweedText: v.tajweed_text,
        translationEn: v.translation_en,
        transliteration: v.transliteration,
        durationSec: v.duration_sec,
        hizbQuarter: v.hizb_quarter,
        ruku: v.ruku,
        sajdah: v.sajdah,
        tafsirIbnKathir: v.tafsir_ibn_kathir,
        tafsirJalalayn: v.tafsir_jalalayn,
        tafsirAsSadi: v.tafsir_as_sadi,
        tafsirThirdSource: v.tafsir_third_source,
        tajweedHotspots: v.tajweed_hotspots ?? [],
        words: wordsByVerse.get(v.verse_key) ?? [],
        mutashabihat: [],
      };
      rawVerseMap.set(v.verse_key, dto);
      const sArr = verseDtosBySurah.get(v.surah_id) ?? [];
      sArr.push(dto);
      verseDtosBySurah.set(v.surah_id, sArr);

      let pg = pagesAgg.get(v.page_number);
      if (!pg) {
        pg = {
          pageNumber: v.page_number,
          juz: v.juz,
          surahNames: new Set(),
          firstVerseKey: v.verse_key,
          verseCount: 0,
          isFullMadani: true,
        };
        pagesAgg.set(v.page_number, pg);
      }
      pg.surahNames.add(surahMap.get(v.surah_id)?.nameTranslit ?? `Surah ${v.surah_id}`);
      pg.verseCount += 1;

      // Compact search tuple: [verseKey, surahId, pageNumber, juz, textClean, textUthmani, translationEn, transliteration]
      searchIndex.push([
        v.verse_key,
        v.surah_id,
        v.page_number,
        v.juz,
        v.text_clean,
        v.text_uthmani,
        v.translation_en,
        v.transliteration,
      ]);
    }

    const formatRef = (vk) => {
      const v = rawVerseMap.get(vk);
      if (!v) return undefined;
      return {
        verseKey: v.verseKey,
        surahId: v.surahId,
        surahName: surahMap.get(v.surahId)?.nameTranslit ?? `Surah ${v.surahId}`,
        textUthmani: v.textUthmani,
        textIndopak: v.textIndopak,
        translationEn: v.translationEn,
      };
    };

    const mutashabihat = mutRes.rows.map((m) => ({
      id: m.id,
      workspaceId: null,
      sourceVerseKey: m.source_verse_key,
      targetVerseKey: m.target_verse_key,
      similarityLabel: m.similarity_label,
      sourceHighlight: m.source_highlight,
      targetHighlight: m.target_highlight,
      sourceHighlightEn: m.source_highlight_en,
      targetHighlightEn: m.target_highlight_en,
      contextNote: m.context_note,
      memoryCue: m.memory_cue,
      sourceVerse: formatRef(m.source_verse_key),
      targetVerse: formatRef(m.target_verse_key),
    }));

    for (const m of mutashabihat) {
      rawVerseMap.get(m.sourceVerseKey)?.mutashabihat.push(m);
      rawVerseMap.get(m.targetVerseKey)?.mutashabihat.push(m);
    }

    const roots = rootsRes.rows.map((r) => ({
      rootArabic: r.root_arabic,
      rootLatin: r.root_latin,
      rootMeaning: r.root_meaning,
      frequency: r.frequency,
      verseCount: r.verse_count,
      sampleWord: r.sample_word,
      sampleVerseKey: r.sample_verse_key,
      sampleKeys: r.sample_keys ?? [],
    }));

    const moods = moodsRes.rows.map((m) => ({
      id: m.id,
      slug: m.slug,
      title: m.title,
      subtitle: m.subtitle,
      arabicLabel: m.arabic_label,
      icon: m.icon,
      accent: m.accent,
      verseKeys: m.verse_keys ?? [],
      reflectionPrompt: m.reflection_prompt,
      sortOrder: m.sort_order,
    }));

    const pages = Array.from(pagesAgg.values())
      .sort((a, b) => a.pageNumber - b.pageNumber)
      .map((p) => ({ ...p, surahNames: Array.from(p.surahNames).sort() }));

    // Write per-surah files (114 small JSONs)
    for (const s of surahs) {
      const verses = verseDtosBySurah.get(s.id) ?? [];
      fs.writeFileSync(
        path.join(dataDir, "surahs", `${s.id}.json`),
        JSON.stringify({ surah: s, verses })
      );
    }

    // Write compact root-map (rootNoSpaces -> { verseKey: [words] })
    const rootMapObj = {};
    for (const [k, vMap] of rootVerseMap.entries()) {
      rootMapObj[k] = Object.fromEntries(vMap.entries());
    }

    fs.writeFileSync(
      path.join(dataDir, "meta.json"),
      JSON.stringify({ surahs, pages, roots, mutashabihat, moods })
    );
    fs.writeFileSync(path.join(dataDir, "search-index.json"), JSON.stringify(searchIndex));
    fs.writeFileSync(path.join(dataDir, "root-map.json"), JSON.stringify(rootMapObj));

    // Report sizes
    const sizeOf = (f) => `${(fs.statSync(path.join(dataDir, f)).size / 1024).toFixed(0)}KB`;
    console.log(
      `Exported: meta.json (${sizeOf("meta.json")}), search-index.json (${sizeOf("search-index.json")}), root-map.json (${sizeOf("root-map.json")}), 114 surah JSONs.`
    );
  } finally {
    await pool.end();
  }
}

function writeStaticClientAdapter(targetSrc) {
  const code = `"use client";

import { normalizeArabic } from "@/lib/arabic";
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
import {
  SEED_BOOKMARKS,
  SEED_HIFZ_RANGES,
  SEED_SALAH_SLOTS,
  SEED_THREADS,
  SEED_VOCAB,
  SEED_WIRDS,
} from "@/db/seed-data/extras";

export const BASE_PATH = "${BASE_PATH}";
const LS_PREFIX = "tilawah-gh-v1:";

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
    const raw = localStorage.getItem(LS_PREFIX + key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function lsSet(key: string, val: unknown) {
  try {
    localStorage.setItem(LS_PREFIX + key, JSON.stringify(val));
  } catch {
    // ignore storage quota errors
  }
}

function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

function periodKey(schedule: string) {
  const now = new Date();
  if (schedule === "friday") {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
    d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 1) % 7));
    return "fri-" + d.toISOString().slice(0, 10);
  }
  return now.toISOString().slice(0, 10);
}

function slugifyLocal(input: string) {
  const base = input.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 36);
  return (base || "thread") + "-" + Math.random().toString(36).slice(2, 6);
}

let realFetchRef: typeof window.fetch | null = null;
function rawFetch(input: RequestInfo | URL, init?: RequestInit) {
  return (realFetchRef ?? window.fetch.bind(window))(input, init);
}

export async function loadMeta(): Promise<StaticMeta> {
  if (!metaPromise) {
    metaPromise = rawFetch(BASE_PATH + "/data/meta.json").then((r) => r.json());
  }
  return metaPromise;
}

export async function loadSurahData(surahId: number): Promise<{ surah: SurahDTO; verses: VerseDTO[] } | null> {
  if (surahCache.has(surahId)) return surahCache.get(surahId)!;
  const r = await rawFetch(BASE_PATH + "/data/surahs/" + surahId + ".json");
  if (!r.ok) return null;
  const d = (await r.json()) as { surah: SurahDTO; verses: VerseDTO[] };
  surahCache.set(surahId, d);
  return d;
}

async function loadSearchIndex(): Promise<SearchTuple[]> {
  if (!searchIndexPromise) {
    searchIndexPromise = rawFetch(BASE_PATH + "/data/search-index.json").then((r) => r.json());
  }
  return searchIndexPromise;
}

async function loadRootMap(): Promise<Record<string, Record<string, string[]>>> {
  if (!rootMapPromise) {
    rootMapPromise = rawFetch(BASE_PATH + "/data/root-map.json").then((r) => r.json());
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
  if (!saved) {
    const seeded = SEED_SALAH_SLOTS.map((s, idx) => ({
      ...s,
      id: idx + 1,
      prayer: s.prayer as SalahSlotDTO["prayer"],
      recitedDate: s.recitedToday ? today : "",
    }));
    lsSet("salah", seeded);
    return seeded;
  }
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
  if (!saved) {
    const seeded = SEED_WIRDS.map((w, i) => ({
      ...w,
      id: i + 1,
      schedule: w.schedule as WirdDTO["schedule"],
      lastCompletedDate: null,
      periodKey: periodKey(w.schedule),
    }));
    lsSet("wirds", seeded);
    return seeded;
  }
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
  const list =
    saved ??
    SEED_HIFZ_RANGES.map((r, i) => ({
      ...r,
      id: i + 1,
      confidence: r.confidence as HifzRangeDTO["confidence"],
      srsStage: "sabaq" as const,
      easeFactor: 2.5,
      intervalDays: 1,
      nextReviewDate: todayIso(),
      lastPracticedAt: new Date().toISOString(),
    }));
  if (!saved) lsSet("hifz", list);
  return list.map((r) => ({
    ...r,
    surahName: sMap.get(r.surahId)?.nameTranslit,
    surahArabic: sMap.get(r.surahId)?.nameArabic,
  }));
}

export function getLocalVocab(): VocabItemDTO[] {
  const saved = lsGet<VocabItemDTO[] | null>("vocab", null);
  if (saved) return saved;
  const seeded = SEED_VOCAB.map((v, i) => ({
    ...v,
    id: i + 1,
    mastery: v.mastery as VocabItemDTO["mastery"],
    createdAt: new Date().toISOString(),
  }));
  lsSet("vocab", seeded);
  return seeded;
}

function getRawThreads(): Array<{
  id: number; title: string; description: string; shareSlug: string;
  isPublic: boolean; tag: string; createdAt: string; updatedAt: string;
  items: Array<{ id: number; threadId: number; verseKey: string; note: string; sortOrder: number }>;
}> {
  const saved = lsGet<ReturnType<typeof getRawThreads> | null>("threads", null);
  if (saved) return saved;
  let itemId = 1;
  const now = new Date().toISOString();
  const seeded = SEED_THREADS.map((t, i) => ({
    id: i + 1,
    title: t.title,
    description: t.description,
    shareSlug: t.shareSlug,
    isPublic: t.isPublic,
    tag: t.tag,
    createdAt: now,
    updatedAt: now,
    items: t.items.map((it, idx) => ({
      id: itemId++,
      threadId: i + 1,
      verseKey: it.verseKey,
      note: it.note,
      sortOrder: idx,
    })),
  }));
  lsSet("threads", seeded);
  return seeded;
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
  const list =
    saved ??
    SEED_BOOKMARKS.map((b, i) => ({
      id: i + 1,
      verseKey: b.verseKey,
      label: b.label,
      createdAt: new Date().toISOString(),
    }));
  if (!saved) lsSet("bookmarks", list);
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
  const compact = decodeURIComponent(rawRoot).replace(/\\s+/g, "").trim();
  const rootRow = meta.roots.find((r) => r.rootArabic.replace(/\\s+/g, "") === compact);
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
  const c = raw.replace(/<[^>]+>/g, " ").replace(/\\r/g, "").replace(/[ \\t]+/g, " ").replace(/\\n{3,}/g, "\\n\\n").trim();
  if (!maxLen || c.length <= maxLen) return c;
  const cut = c.slice(0, maxLen);
  const dot = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf("\\n"));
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
  const surahInfoM = path.match(/^\\/api\\/surahs\\/(\\d+)\\/info$/);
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
        const fullText = (d.chapter_info?.text || "").replace(/<\\/(h\\d|p|li)>/gi, "\\n\\n").replace(/<br\\s*\\/?>/gi, "\\n").replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&nbsp;/g, " ").replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/\\n{3,}/g, "\\n\\n").trim().slice(0, 6000);
        const out = { shortText: d.chapter_info?.short_text || s?.summary || "", fullText: fullText || s?.summary || "", source: d.chapter_info?.source || "Quran.com" };
        lsSet(cacheKey, out);
        return jsonRes({ surahId: sid, ...out });
      }
    } catch {}
    return jsonRes({ surahId: sid, shortText: s?.summary || "", fullText: s?.summary || "", source: "Tilawah" });
  }
    const surahM = path.match(/^\\/api\\/surahs\\/(\\d+)$/);
  if (surahM) {
    const d = await loadSurahData(Number(surahM[1]));
    return d ? jsonRes(d) : jsonRes({ error: "Not found" }, 404);
  }

  // Pages
  const pageM = path.match(/^\\/api\\/pages\\/(\\d+)$/);
  if (pageM) {
    const d = await loadPageBundle(Number(pageM[1]));
    return d ? jsonRes(d) : jsonRes({ error: "Not found" }, 404);
  }

  // Recitation timestamps (direct from Quran.com API — CORS *)
  const recM = path.match(/^\\/api\\/recitation\\/(\\d+)$/);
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
  const tafM = path.match(/^\\/api\\/tafsir\\/(.+)$/);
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
  const trM = path.match(/^\\/api\\/translations\\/(\\d+)$/);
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
    const qCompact = qLower.replace(/[\\s\\-_'"\`’]/g, "");
    const qNormAr = normalizeArabic(q);
    const hasArabic = /[\\u0600-\\u06FF]/.test(q);
    const isVerseKey = /^\\d{1,3}:\\d{1,3}$/.test(q);
    const isSurahNum = /^\\d{1,3}$/.test(q);
    const aliasIds = new Set<number>(SURAH_ALIASES[qCompact] ?? []);
    const matchedSurahs = meta.surahs.filter((s) => {
      if (placeFilter && s.revelationPlace !== placeFilter) return false;
      if (juzFilter > 0 && s.juzStart !== juzFilter) return false;
      if (isSurahNum) return s.id === Number(q);
      if (isVerseKey) return s.id === Number(q.split(":")[0]);
      if (aliasIds.has(s.id)) return true;
      const tc = s.nameTranslit.toLowerCase().replace(/[\\s\\-_'"\`’]/g, "");
      return s.nameTranslit.toLowerCase().includes(qLower) || tc.includes(qCompact) || s.nameEnglish.toLowerCase().includes(qLower) || (hasArabic && normalizeArabic(s.nameArabic).includes(qNormAr));
    }).slice(0, 10);
    const asciiLat = qLower.replace(/[\\s\\-_.ʿʾ']/g, "").replace(/ḥ/g, "h").replace(/ṣ/g, "s").replace(/ḍ/g, "d").replace(/ṭ/g, "t").replace(/ẓ/g, "z");
    const spacedAr = qNormAr.replace(/\\s+/g, "").split("").join(" ");
    const matchedRoots = !isVerseKey && !isSurahNum && ((hasArabic && qNormAr.replace(/\\s+/g, "").length >= 2) || (!hasArabic && qLower.length >= 3))
      ? meta.roots.filter((r) => {
          if (hasArabic) return r.rootArabic === spacedAr || r.rootArabic.includes(spacedAr);
          const rl = r.rootLatin.toLowerCase().replace(/[\\s\\-_.ʿʾ']/g, "").replace(/ḥ/g, "h").replace(/ṣ/g, "s").replace(/ḍ/g, "d").replace(/ṭ/g, "t").replace(/ẓ/g, "z");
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
    const qAsc = q.replace(/[\\s\\-_.ʿʾ']/g, "").replace(/ḥ/g, "h").replace(/ṣ/g, "s").replace(/ḍ/g, "d").replace(/ṭ/g, "t").replace(/ẓ/g, "z");
    const qSpaced = q.replace(/\\s+/g, "").split("").join(" ");
    const filtered = !q ? meta.roots : meta.roots.filter((r) => {
      const rl = r.rootLatin.toLowerCase().replace(/[\\s\\-_.ʿʾ']/g, "").replace(/ḥ/g, "h").replace(/ṣ/g, "s").replace(/ḍ/g, "d").replace(/ṭ/g, "t").replace(/ẓ/g, "z");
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
          return { ...r, easeFactor: Number(ef.toFixed(2)), intervalDays: interval, nextReviewDate: dt.toISOString().slice(0, 10), srsStage: (interval >= 14 ? "manzil" : interval >= 3 ? "sabqi" : "sabaq") as HifzRangeDTO["srsStage"], confidence: (interval >= 14 ? "solid" : interval >= 3 ? "building" : "new") as HifzRangeDTO["confidence"], sessionsCompleted: r.sessionsCompleted + 1, lastPracticedAt: new Date().toISOString() };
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
      localStorage.removeItem(LS_PREFIX + "khatam");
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
      lsSet("history", list.slice(0, 14));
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
        syncCode: getLocalPreferences().workspaceId,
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
export function installStaticApiInterceptor() {
  if (typeof window === "undefined" || installed) return;
  installed = true;
  realFetchRef = window.fetch.bind(window);
  window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    const rawUrl = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    const url = new URL(rawUrl, window.location.origin);
    if (url.origin === window.location.origin && (url.pathname.startsWith("/api/") || url.pathname.startsWith(BASE_PATH + "/api/"))) {
      const normalized = new URL(url.href);
      if (normalized.pathname.startsWith(BASE_PATH + "/api/")) {
        normalized.pathname = normalized.pathname.slice(BASE_PATH.length);
      }
      return handleApi(normalized, init);
    }
    return realFetchRef!(input, init);
  };
}
`;
  fs.writeFileSync(path.join(targetSrc, "lib/static-api.ts"), code, "utf8");
}

function writeStaticAppShells(targetApp) {
  // Static Root Layout (no server `getPreferences()` DB call!)
  fs.writeFileSync(
    path.join(targetApp, "layout.tsx"),
    `import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { Amiri, Amiri_Quran, Newsreader, Plus_Jakarta_Sans, Scheherazade_New } from "next/font/google";
import "./globals.css";
import { StaticBoot } from "@/components/StaticBoot";

const jakarta = Plus_Jakarta_Sans({ subsets: ["latin"], weight: ["400", "500", "600", "700"], variable: "--font-jakarta", display: "swap" });
const newsreader = Newsreader({ subsets: ["latin"], weight: ["400", "500", "600"], style: ["normal", "italic"], variable: "--font-newsreader", display: "swap" });
const amiri = Amiri({ subsets: ["arabic", "latin"], weight: ["400", "700"], variable: "--font-amiri", display: "swap" });
const amiriQuran = Amiri_Quran({ subsets: ["arabic"], weight: ["400"], variable: "--font-amiri-quran", display: "swap" });
const scheherazade = Scheherazade_New({ subsets: ["arabic", "latin"], weight: ["400", "500", "600", "700"], variable: "--font-scheherazade", display: "swap" });

export const metadata: Metadata = {
  title: { default: "Tilawah (تلاوة) — Full Quran, Reciters & Hifz Companion", template: "%s · Tilawah" },
  description: "Read all 114 Surahs with clarity. Listen to full Surah recitations from 18 reciters. Memorize with Echo Pause & recite in your Salah. Zero ads, offline-first.",
  manifest: "${BASE_PATH}/manifest.webmanifest",
  icons: { icon: "${BASE_PATH}/images/icon-192.png", apple: "${BASE_PATH}/images/icon-512.png" },
  appleWebApp: { capable: true, statusBarStyle: "default", title: "Tilawah" },
};

export const viewport: Viewport = { themeColor: "#165B48", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" data-theme="daylight" suppressHydrationWarning className={\`\${jakarta.variable} \${newsreader.variable} \${amiri.variable} \${amiriQuran.variable} \${scheherazade.variable}\`}>
      <body className="min-h-screen antialiased selection:bg-accent-soft selection:text-accent">
        <StaticBoot>{children}</StaticBoot>
      </body>
    </html>
  );
}
`
  );

  // StaticBoot installs the fetch interceptor & loads saved localStorage preferences on frame 1
  fs.writeFileSync(
    path.join(path.dirname(targetApp), "components/StaticBoot.tsx"),
    `"use client";
import { useEffect, useState, type ReactNode } from "react";
import { getLocalPreferences, installStaticApiInterceptor } from "@/lib/static-api";
import { TilawahProvider } from "@/components/TilawahProvider";
import { GlobalAudioProvider } from "@/components/GlobalAudioProvider";
import { AppShell } from "@/components/AppShell";

if (typeof window !== "undefined") {
  installStaticApiInterceptor();
}

export function StaticBoot({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    installStaticApiInterceptor();
    const id = window.setTimeout(() => setReady(true), 0);
    return () => window.clearTimeout(id);
  }, []);
  if (!ready) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#fbf9f4] text-[#1a231e] gap-3">
        <div className="w-10 h-10 rounded-full border-2 border-[#165b48]/25 border-t-[#165b48] animate-spin" />
        <p className="font-serif text-lg">Tilawah <span className="text-[#a37628]">تلاوة</span></p>
      </div>
    );
  }
  return (
    <TilawahProvider initialPreferences={getLocalPreferences()}>
      <GlobalAudioProvider>
        <AppShell>{children}</AppShell>
      </GlobalAudioProvider>
    </TilawahProvider>
  );
}
`
  );

  // Home page
  fs.writeFileSync(
    path.join(targetApp, "page.tsx"),
    `"use client";
import { useEffect, useState } from "react";
import { HomeClient } from "@/components/HomeClient";
import { getAllLocalMutashabihat, getHydratedSalah, getLocalPreferences, getLocalVocab, getLocalWirds, loadMeta, loadSurahData, getHydratedThreads } from "@/lib/static-api";
import type { MoodPathwayDTO, MutashabihatDTO, SalahSlotDTO, SurahDTO, WirdDTO } from "@/lib/types";

export default function StaticHomePage() {
  const [data, setData] = useState<{
    lastRead: Parameters<typeof HomeClient>[0]["lastRead"];
    slots: SalahSlotDTO[];
    wirds: WirdDTO[];
    moods: MoodPathwayDTO[];
    surahs: SurahDTO[];
    featuredMut: MutashabihatDTO | null;
    stats: Parameters<typeof HomeClient>[0]["stats"];
  } | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      const prefs = getLocalPreferences();
      const [meta, slots, mutList, threads] = await Promise.all([loadMeta(), getHydratedSalah(), getAllLocalMutashabihat(), getHydratedThreads()]);
      const targetKey = prefs.lastReadVerseKey || "67:1";
      const targetSid = Number(targetKey.split(":")[0]) || 67;
      const sd = await loadSurahData(targetSid);
      const v = sd?.verses.find((x) => x.verseKey === targetKey) ?? sd?.verses[0];
      const lastRead = sd && v ? {
        verseKey: v.verseKey, surahId: sd.surah.id, surahName: sd.surah.nameTranslit,
        surahArabic: sd.surah.nameArabic, surahEnglish: sd.surah.nameEnglish,
        pageNumber: v.pageNumber, juz: v.juz, textUthmani: v.textUthmani,
        textIndopak: v.textIndopak, translationEn: v.translationEn, lastReadAt: prefs.lastReadAt,
      } : null;
      if (!active) return;
      setData({
        lastRead, slots, wirds: getLocalWirds(), moods: meta.moods, surahs: meta.surahs,
        featuredMut: mutList[0] ?? null,
        stats: { vocabCount: getLocalVocab().length, threadCount: threads.length, offlineCount: 0, mutashabihatCount: mutList.length },
      });
    })();
    return () => { active = false; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!data) return <div className="py-28 text-center text-sm text-ink-muted font-serif">Opening Tilawah…</div>;
  return <HomeClient lastRead={data.lastRead} initialSlots={data.slots} initialWirds={data.wirds} moods={data.moods} surahs={data.surahs} featuredMutashabihat={data.featuredMut} stats={data.stats} />;
}
`
  );

  // Reader page
  fs.writeFileSync(
    path.join(targetApp, "reader/page.tsx"),
    `"use client";
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ReaderClient } from "@/components/reader/ReaderClient";
import { getHydratedBookmarks, getLocalMistakes, getLocalNotes, getLocalPreferences, getLocalVocab, loadMeta, loadPageBundle, loadSurahData } from "@/lib/static-api";
import type { EchoMultiplier, ReadingMode } from "@/lib/types";

function ReaderLoader() {
  const sp = useSearchParams();
  const [props, setProps] = useState<Parameters<typeof ReaderClient>[0] | null>(null);
  const keySig = sp.toString();

  useEffect(() => {
    let active = true;
    (async () => {
      const prefs = getLocalPreferences();
      const [meta, bookmarks] = await Promise.all([loadMeta(), getHydratedBookmarks()]);
      const reqSurah = Number(sp.get("surah") ?? prefs.lastReadSurahId ?? 67);
      const reqVerse = sp.get("verse");
      const reqMode = sp.get("mode");
      const mode: ReadingMode = reqMode === "mushaf" || reqMode === "study" ? reqMode : sp.get("page") ? "mushaf" : reqVerse || sp.get("from") || sp.get("autoplay") === "1" ? "study" : prefs.readingMode;
      const surahData = (await loadSurahData(reqSurah)) ?? (await loadSurahData(67))!;
      const targetV = reqVerse ? surahData.verses.find((v) => v.verseKey === reqVerse) : undefined;
      const reqPage = Number(sp.get("page") ?? (mode === "mushaf" ? targetV?.pageNumber ?? surahData.verses[0]?.pageNumber ?? 1 : 0));
      const initialPageBundle = mode === "mushaf" && reqPage >= 1 && reqPage <= 604 ? await loadPageBundle(reqPage) : null;
      let activeSurah = surahData;
      if (initialPageBundle && !initialPageBundle.verses.some((v) => v.surahId === surahData.surah.id)) {
        const psid = initialPageBundle.surahs[0]?.id;
        if (psid) activeSurah = (await loadSurahData(psid)) ?? surahData;
      }
      const from = sp.get("from");
      const echoRaw = sp.get("echo");
      const echo: EchoMultiplier | undefined = echoRaw === "1.5" ? 1.5 : echoRaw === "1" ? 1 : echoRaw === "0" ? 0 : undefined;
      const looperPreset = from ? { from, to: sp.get("to") ?? undefined, verseRepeat: Number(sp.get("vrep")) || undefined, blockRepeat: Number(sp.get("brep")) || undefined, echo } : undefined;
      if (!active) return;
      setProps({
        allSurahs: meta.surahs,
        availablePages: meta.pages,
        initialSurah: activeSurah.surah,
        initialVerses: activeSurah.verses,
        initialPageBundle,
        initialMode: initialPageBundle ? "mushaf" : "study",
        initialTargetVerse: reqVerse,
        shouldResumeScroll: sp.get("resume") === "1",
        autoPlaySurah: sp.get("autoplay") === "1",
        initialBookmarkedKeys: bookmarks.map((b) => b.verseKey),
        initialSavedRoots: getLocalVocab().map((v) => v.rootArabic),
        initialNotes: getLocalNotes().map((n) => ({ verseKey: n.verseKey, note: n.note })),
        initialMistakes: getLocalMistakes(),
        looperPreset,
      });
    })();
    return () => { active = false; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [keySig]);

  if (!props) return <div className="py-28 text-center text-sm text-ink-muted font-serif">Opening Reader…</div>;
  return <ReaderClient key={keySig || "default"} {...props} />;
}

export default function StaticReaderPage() {
  return <Suspense fallback={<div className="py-28 text-center text-sm text-ink-muted">Loading…</div>}><ReaderLoader /></Suspense>;
}
`
  );

  // Listen page
  fs.writeFileSync(
    path.join(targetApp, "listen/page.tsx"),
    `"use client";
import { useEffect, useState } from "react";
import { ListenHubClient } from "@/components/ListenHubClient";
import { loadMeta } from "@/lib/static-api";
import type { SurahDTO } from "@/lib/types";
export default function StaticListenPage() {
  const [surahs, setSurahs] = useState<SurahDTO[] | null>(null);
  useEffect(() => { loadMeta().then((m) => setSurahs(m.surahs)); }, []);
  if (!surahs) return <div className="py-28 text-center text-sm text-ink-muted">Loading reciters…</div>;
  return <ListenHubClient surahs={surahs} />;
}
`
  );

  // Hifz page
  fs.writeFileSync(
    path.join(targetApp, "hifz/page.tsx"),
    `"use client";
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { HifzHubClient } from "@/components/HifzHubClient";
import { getAllLocalMutashabihat, getHydratedSalah, getLocalHifzRanges, getLocalKhatam, loadMeta } from "@/lib/static-api";

function HifzLoader() {
  const sp = useSearchParams();
  const rawTab = sp.get("tab");
  const tab = rawTab === "ranges" || rawTab === "mutashabihat" || rawTab === "khatam" ? rawTab : "salah";
  const [props, setProps] = useState<Parameters<typeof HifzHubClient>[0] | null>(null);
  useEffect(() => {
    Promise.all([loadMeta(), getHydratedSalah(), getLocalHifzRanges(), getAllLocalMutashabihat()]).then(([meta, slots, ranges, mut]) => {
      setProps({ initialTab: tab, surahs: meta.surahs, initialSlots: slots, initialRanges: ranges, mutashabihatList: mut, initialKhatam: getLocalKhatam() });
    });
  }, [tab]);
  if (!props) return <div className="py-28 text-center text-sm text-ink-muted">Loading Hifz Hub…</div>;
  return <HifzHubClient key={tab} {...props} />;
}
export default function StaticHifzPage() {
  return <Suspense fallback={null}><HifzLoader /></Suspense>;
}
`
  );

  // Library page
  fs.writeFileSync(
    path.join(targetApp, "library/page.tsx"),
    `"use client";
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { LibraryClient } from "@/components/LibraryClient";
import { getHydratedBookmarks, getHydratedThreads, getLocalLog, getLocalVocab, loadMeta } from "@/lib/static-api";

function LibraryLoader() {
  const sp = useSearchParams();
  const rawTab = sp.get("tab");
  const tab = rawTab === "vocab" || rawTab === "bookmarks" || rawTab === "offline" || rawTab === "backup" ? rawTab : "threads";
  const [props, setProps] = useState<Parameters<typeof LibraryClient>[0] | null>(null);
  useEffect(() => {
    Promise.all([loadMeta(), getHydratedThreads(), getHydratedBookmarks()]).then(([meta, threads, bookmarks]) => {
      setProps({ initialTab: tab, initialThreads: threads, initialVocab: getLocalVocab(), initialBookmarks: bookmarks, initialLog: getLocalLog(), surahs: meta.surahs });
    });
  }, [tab]);
  if (!props) return <div className="py-28 text-center text-sm text-ink-muted">Loading Library…</div>;
  return <LibraryClient key={tab} {...props} />;
}
export default function StaticLibraryPage() {
  return <Suspense fallback={null}><LibraryLoader /></Suspense>;
}
`
  );

  // Roots explorer
  fs.writeFileSync(
    path.join(targetApp, "roots/page.tsx"),
    `"use client";
import { useEffect, useState } from "react";
import { RootsExplorerClient } from "@/components/RootsExplorerClient";
import { loadMeta } from "@/lib/static-api";
import type { RootDTO } from "@/lib/types";
export default function StaticRootsPage() {
  const [data, setData] = useState<{ roots: RootDTO[]; total: number } | null>(null);
  useEffect(() => { loadMeta().then((m) => setData({ roots: m.roots.slice(0, 60), total: m.roots.length })); }, []);
  if (!data) return <div className="py-28 text-center text-sm text-ink-muted">Loading roots…</div>;
  return <RootsExplorerClient initialRoots={data.roots} initialTotal={data.total} />;
}
`
  );

  // Dynamic root concordance via /roots/detail/?root=...
  fs.mkdirSync(path.join(targetApp, "roots/detail"), { recursive: true });
  fs.writeFileSync(
    path.join(targetApp, "roots/detail/page.tsx"),
    `"use client";
import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowLeft, ArrowUpRight, Sparkles } from "lucide-react";
import { getRootConcordance } from "@/lib/static-api";

function RootDetailLoader() {
  const sp = useSearchParams();
  const rootParam = sp.get("root") ?? "";
  const [data, setData] = useState<Awaited<ReturnType<typeof getRootConcordance>>>(null);
  const [done, setDone] = useState(false);
  useEffect(() => {
    setDone(false);
    getRootConcordance(rootParam).then((d) => { setData(d); setDone(true); });
  }, [rootParam]);
  if (!done) return <div className="py-28 text-center text-sm text-ink-muted">Loading root concordance…</div>;
  if (!data) return <div className="py-28 text-center space-y-3"><p className="font-serif text-2xl">Root not found</p><Link href="/roots" className="text-sm text-accent hover:underline">← Back to roots</Link></div>;
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 pt-6 sm:pt-8 space-y-6">
      <Link href="/roots" className="inline-flex items-center gap-1.5 text-xs font-semibold text-accent hover:underline"><ArrowLeft className="w-3.5 h-3.5" /> Back to all roots</Link>
      <div className="rounded-3xl card-calm p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-2">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-gold"><Sparkles className="w-3.5 h-3.5" /> Root Concordance</span>
          <h1 className="font-serif text-3xl font-semibold text-ink flex items-baseline gap-3">
            <span className="arabic-display text-4xl font-bold">{data.root.rootArabic}</span>
            <span className="text-base font-mono text-ink-muted">({data.root.rootLatin})</span>
          </h1>
          <p className="text-sm text-ink-soft max-w-xl">{data.root.rootMeaning}</p>
        </div>
        <div className="flex sm:flex-col items-end gap-1.5 shrink-0">
          <span className="text-sm font-bold px-3.5 py-1.5 rounded-full bg-gold-soft text-gold border border-gold-line/60 tabular-nums">{data.root.frequency}× occurrences</span>
          <span className="text-xs text-ink-muted">across {data.totalVerses} verses</span>
        </div>
      </div>
      <div className="space-y-3">
        {data.verses.map((v) => v && (
          <div key={v.verseKey} className="rounded-2xl card-calm p-4 sm:p-5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold text-accent">{v.surahName} · {v.verseKey}</span>
                <div className="flex flex-wrap gap-1">{v.matchedWords.map((w) => <span key={w} className="arabic-display text-sm px-2 py-0.5 rounded bg-gold-soft text-gold font-bold">{w}</span>)}</div>
              </div>
              <Link href={\`/reader?surah=\${v.surahId}&verse=\${v.verseKey}\`} className="inline-flex items-center gap-1 text-xs font-medium text-ink-muted hover:text-accent">Open <ArrowUpRight className="w-3 h-3" /></Link>
            </div>
            <p dir="rtl" className="arabic-uthmani text-2xl text-ink text-right">{v.textUthmani}</p>
            <p className="font-serif text-sm text-ink-soft leading-relaxed">{v.translationEn}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
export default function StaticRootDetailPage() {
  return <Suspense fallback={null}><RootDetailLoader /></Suspense>;
}
`
  );

  // Shared thread viewer via /threads/share/?slug=...
  fs.rmSync(path.join(targetApp, "threads/share/[slug]"), { recursive: true, force: true });
  fs.mkdirSync(path.join(targetApp, "threads/share"), { recursive: true });
  fs.writeFileSync(
    path.join(targetApp, "threads/share/page.tsx"),
    `"use client";
import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowUpRight, BookOpen } from "lucide-react";
import { getHydratedThreads } from "@/lib/static-api";
import { BrandMark } from "@/components/BrandMark";
import type { ThreadDTO } from "@/lib/types";

function ShareLoader() {
  const sp = useSearchParams();
  const slug = sp.get("slug") ?? "";
  const [thread, setThread] = useState<ThreadDTO | null | undefined>(undefined);
  useEffect(() => { getHydratedThreads().then((list) => setThread(list.find((t) => t.shareSlug === slug) ?? null)); }, [slug]);
  if (thread === undefined) return <div className="py-28 text-center text-sm text-ink-muted">Loading thread…</div>;
  if (!thread) return <div className="py-28 text-center space-y-3"><p className="font-serif text-2xl">Thread not found</p><Link href="/library" className="text-sm text-accent hover:underline">← Back to Library</Link></div>;
  return (
    <div className="min-h-screen bg-canvas text-ink">
      <header className="no-print border-b border-line bg-surface/80 backdrop-blur-md">
        <div className="max-w-3xl mx-auto px-5 h-16 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2.5"><BrandMark className="w-8 h-8" /><span className="font-serif text-lg font-semibold">Tilawah</span></Link>
          <Link href="/reader" className="inline-flex items-center gap-1.5 text-xs font-semibold px-3.5 py-1.5 rounded-full bg-accent text-accent-ink"><BookOpen className="w-3.5 h-3.5" /> Open Reader</Link>
        </div>
      </header>
      <article className="max-w-3xl mx-auto px-5 py-10 space-y-6">
        <div className="space-y-2 text-center border-b border-line pb-6">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-gold bg-gold-soft px-3 py-1 rounded-full">{thread.tag} · {thread.items.length} Verses</span>
          <h1 className="font-serif text-3xl font-semibold text-ink">{thread.title}</h1>
          {thread.description && <p className="text-sm text-ink-soft max-w-xl mx-auto">{thread.description}</p>}
        </div>
        <ol className="space-y-5">
          {thread.items.map((item, idx) => (
            <li key={item.id} className="rounded-3xl card-calm p-6 space-y-3">
              <div className="flex items-center justify-between"><span className="text-xs font-semibold text-accent">{idx + 1}. {item.verse?.surahName} · {item.verseKey}</span><Link href={\`/reader?surah=\${item.verseKey.split(":")[0]}&verse=\${item.verseKey}\`} className="text-xs text-ink-muted hover:text-accent inline-flex items-center gap-1">Open <ArrowUpRight className="w-3 h-3" /></Link></div>
              {item.verse && <><p dir="rtl" className="arabic-uthmani text-2xl text-ink text-right">{item.verse.textUthmani}</p><p className="font-serif text-sm text-ink-soft">{item.verse.translationEn}</p></>}
              {item.note && <div className="rounded-xl bg-gold-soft/45 border-l-2 border-gold px-4 py-2.5 text-xs text-ink-soft">{item.note}</div>}
            </li>
          ))}
        </ol>
      </article>
    </div>
  );
}
export default function StaticSharePage() {
  return <Suspense fallback={null}><ShareLoader /></Suspense>;
}
`
  );

  // Remove dynamic route [root] and api/
  fs.rmSync(path.join(targetApp, "roots/[root]"), { recursive: true, force: true });
  fs.rmSync(path.join(targetApp, "api"), { recursive: true, force: true });
  fs.rmSync(path.join(path.dirname(targetApp), "middleware.ts"), { force: true });
}

function patchBasePath(targetDir) {
  console.log(`Patching static asset paths for basePath="${BASE_PATH}"...`);

  // CSS font URLs & images inside src/
  walkFiles(path.join(targetDir, "src"), (filePath) => {
    if (!/\.(ts|tsx|css)$/.test(filePath)) return;
    replaceInFile(filePath, [
      ['url("/fonts/', `url("${BASE_PATH}/fonts/`],
      ['src="/images/', `src="${BASE_PATH}/images/`],
      ['src: "/images/', `src: "${BASE_PATH}/images/`],
      ['register("/sw.js")', `register("${BASE_PATH}/sw.js")`],
      // Route dynamic links to query-param static pages
      ['href={`/roots/${', 'href={`/roots/detail/?root=${'],
      ['goTo(`/roots/${', 'goTo(`/roots/detail/?root=${'],
      ['href={`/threads/share/${', 'href={`/threads/share/?slug=${'],
      ['window.history.replaceState(null, "", `/reader?', `window.history.replaceState(null, "", \`${BASE_PATH}/reader/?`],
      ['window.history.replaceState(null, "", `/library?', `window.history.replaceState(null, "", \`${BASE_PATH}/library/?`],
      ['window.history.replaceState(null, "", `/hifz?', `window.history.replaceState(null, "", \`${BASE_PATH}/hifz/?`],
      ['`${window.location.origin}/threads/share/${slug}`', `\`\${window.location.origin}${BASE_PATH}/threads/share/?slug=\${encodeURIComponent(slug)}\``],
    ]);
  });

  // Ensure reader replaceState multiline call is also patched
  const readerFile = path.join(targetDir, "src/components/reader/ReaderClient.tsx");
  replaceInFile(readerFile, [
    ['`/reader?surah=${surahId}${targetVerse ? `&verse=${targetVerse}` : ""}`', `\`${BASE_PATH}/reader/?surah=\${surahId}\${targetVerse ? \`&verse=\${targetVerse}\` : ""}\``],
    ['`/reader?surah=${surah.id}${anchorKey ? `&verse=${anchorKey}` : ""}`', `\`${BASE_PATH}/reader/?surah=\${surah.id}\${anchorKey ? \`&verse=\${anchorKey}\` : ""}\``],
  ]);

  // Manifest
  const manifestPath = path.join(targetDir, "public/manifest.webmanifest");
  const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
  manifest.start_url = `${BASE_PATH}/`;
  manifest.scope = `${BASE_PATH}/`;
  manifest.icons = manifest.icons.map((ic) => ({ ...ic, src: `${BASE_PATH}${ic.src}` }));
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2));

  // Service worker: prefix shell assets & font/image checks with BASE_PATH
  const swPath = path.join(targetDir, "public/sw.js");
  replaceInFile(swPath, [
    ['  "/",', `  "${BASE_PATH}/",`],
    ['  "/reader",', `  "${BASE_PATH}/reader/",`],
    ['  "/listen",', `  "${BASE_PATH}/listen/",`],
    ['  "/hifz",', `  "${BASE_PATH}/hifz/",`],
    ['  "/roots",', `  "${BASE_PATH}/roots/",`],
    ['  "/library",', `  "${BASE_PATH}/library/",`],
    ['  "/manifest.webmanifest",', `  "${BASE_PATH}/manifest.webmanifest",`],
    ['  "/images/', `  "${BASE_PATH}/images/`],
    ['  "/fonts/', `  "${BASE_PATH}/fonts/`],
    ['caches.match("/")', `caches.match("${BASE_PATH}/")`],
    ['url.pathname.startsWith("/fonts/")', `url.pathname.startsWith("${BASE_PATH}/fonts/")`],
    ['url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/images/")', `url.pathname.startsWith("${BASE_PATH}/_next/static/") || url.pathname.startsWith("${BASE_PATH}/images/")`],
  ]);

  // next.config.ts for static export
  fs.writeFileSync(
    path.join(targetDir, "next.config.ts"),
    `import type { NextConfig } from "next";
const nextConfig: NextConfig = {
  output: "export",
  basePath: "${BASE_PATH}",
  trailingSlash: true,
  images: { unoptimized: true },
};
export default nextConfig;
`
  );
}

async function main() {
  console.log(`Preparing static GitHub Pages build in ${BUILD_DIR} (basePath=${BASE_PATH})...`);
  fs.rmSync(BUILD_DIR, { recursive: true, force: true });
  fs.mkdirSync(BUILD_DIR, { recursive: true });

  // Copy source files
  copyDir(path.join(ROOT_DIR, "src"), path.join(BUILD_DIR, "src"));
  copyDir(path.join(ROOT_DIR, "public"), path.join(BUILD_DIR, "public"));
  for (const f of ["package.json", "tsconfig.json", "postcss.config.mjs", "eslint.config.mjs"]) {
    if (fs.existsSync(path.join(ROOT_DIR, f))) {
      fs.copyFileSync(path.join(ROOT_DIR, f), path.join(BUILD_DIR, f));
    }
  }
  // Hardlink node_modules so Turbopack stays inside BUILD_DIR with near-zero extra disk usage
  try {
    execSync(`cp -al "${path.join(ROOT_DIR, "node_modules")}" "${path.join(BUILD_DIR, "node_modules")}"`);
  } catch {
    fs.symlinkSync(path.join(ROOT_DIR, "node_modules"), path.join(BUILD_DIR, "node_modules"), "dir");
  }

  await exportQuranData(path.join(BUILD_DIR, "public/data"));
  writeStaticClientAdapter(path.join(BUILD_DIR, "src"));
  writeStaticAppShells(path.join(BUILD_DIR, "src/app"));
  patchBasePath(BUILD_DIR);

  console.log("Running Next.js static export build...");
  execSync("npx next build", { cwd: BUILD_DIR, stdio: "inherit" });

  // Crucial: disable Jekyll on GitHub Pages so _next/ assets are served!
  fs.writeFileSync(path.join(OUT_DIR, ".nojekyll"), "");

  // Smart 404.html fallback for dynamic links (/roots/xxx, /threads/share/xxx)
  fs.writeFileSync(
    path.join(OUT_DIR, "404.html"),
    `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Tilawah</title><script>
(function(){
  var bp = "${BASE_PATH}";
  var p = location.pathname;
  if (p.indexOf(bp + "/roots/") === 0 && p.indexOf("/roots/detail/") === -1 && p !== bp + "/roots/") {
    var r = p.slice((bp + "/roots/").length).replace(/\\/$/, "");
    location.replace(bp + "/roots/detail/?root=" + encodeURIComponent(decodeURIComponent(r)));
  } else if (p.indexOf(bp + "/threads/share/") === 0 && p !== bp + "/threads/share/" && p !== bp + "/threads/share") {
    var s = p.slice((bp + "/threads/share/").length).replace(/\\/$/, "");
    location.replace(bp + "/threads/share/?slug=" + encodeURIComponent(decodeURIComponent(s)));
  } else {
    location.replace(bp + "/");
  }
})();
</script></head><body style="font-family:Georgia,serif;background:#fbf9f4;color:#1a231e;text-align:center;padding:6rem 1rem">Redirecting to Tilawah…</body></html>`
  );

  console.log(`Static export ready at ${OUT_DIR}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
