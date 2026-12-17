import { and, asc, desc, eq, ilike, inArray, isNull, or, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  bookmarks,
  hifzRanges,
  khatamPlans,
  mistakeMarkers,
  moodPathways,
  mutashabihat,
  offlinePacks,
  readingLog,
  roots,
  salahSlots,
  surahs,
  threadItems,
  threads,
  userNotes,
  userPreferences,
  verses,
  verseWords,
  vocabItems,
  wirds,
} from "@/db/schema";
import { ensureWorkspace, getWorkspaceId } from "./workspace";
import {
  DEFAULT_PREFERENCES,
  type BookmarkDTO,
  type HifzRangeDTO,
  type KhatamPlanDTO,
  type MistakeMarkerDTO,
  type MoodPathwayDTO,
  type MutashabihatDTO,
  type OfflinePackDTO,
  type PrayerKey,
  type PreferencesDTO,
  type QiraatMode,
  type ReadingLogDTO,
  type ReadingMode,
  type RootDTO,
  type SalahSlotDTO,
  type ScriptMode,
  type SurahDTO,
  type TajweedMode,
  type ThemeMode,
  type ThreadDTO,
  type UserNoteDTO,
  type VerseDTO,
  type VerseWordDTO,
  type VocabItemDTO,
  type WirdDTO,
} from "./types";

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

/**
 * Returns a period key for auto-rollover (Fix #9):
 * - daily / nightly -> YYYY-MM-DD
 * - friday -> YYYY-Www (resets every Saturday/new week after Friday)
 */
function currentPeriodKey(schedule: string): string {
  const now = new Date();
  if (schedule === "friday") {
    // Anchor week start to Saturday so Friday completion clears gracefully on Saturday
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
    const daySinceSat = (d.getUTCDay() + 1) % 7;
    d.setUTCDate(d.getUTCDate() - daySinceSat);
    return `fri-${d.toISOString().slice(0, 10)}`;
  }
  return now.toISOString().slice(0, 10);
}

export async function resolveWs(explicitWs?: string): Promise<string> {
  const ws = explicitWs ?? (await getWorkspaceId());
  await ensureWorkspace(ws);
  return ws;
}

export async function getAllSurahs(): Promise<SurahDTO[]> {
  return db.select().from(surahs).orderBy(asc(surahs.id));
}

export async function getAvailablePages(): Promise<
  Array<{
    pageNumber: number;
    juz: number;
    surahNames: string[];
    firstVerseKey: string;
    verseCount: number;
    isFullMadani: boolean;
  }>
> {
  const rows = await db.execute<{
    page_number: number;
    juz: number;
    first_verse_key: string;
    verse_count: number;
    surah_names: string[];
  }>(sql`
    SELECT
      v.page_number,
      MIN(v.juz)::int AS juz,
      (ARRAY_AGG(v.verse_key ORDER BY v.surah_id, v.ayah_number))[1] AS first_verse_key,
      COUNT(*)::int AS verse_count,
      ARRAY_AGG(DISTINCT s.name_translit ORDER BY s.name_translit) AS surah_names
    FROM verses v
    JOIN surahs s ON s.id = v.surah_id
    GROUP BY v.page_number
    ORDER BY v.page_number
  `);

  return rows.rows.map((r) => ({
    pageNumber: r.page_number,
    juz: r.juz,
    surahNames: Array.isArray(r.surah_names) ? r.surah_names : [],
    firstVerseKey: r.first_verse_key,
    verseCount: r.verse_count,
    isFullMadani: true,
  }));
}

export async function hydrateVerses(
  rawVerses: Array<typeof verses.$inferSelect>,
  wsId?: string
): Promise<VerseDTO[]> {
  if (rawVerses.length === 0) return [];
  const ws = wsId ?? (await resolveWs());
  const keys = rawVerses.map((v) => v.verseKey);

  const [wordsRows, mutRows, allSurahs] = await Promise.all([
    db
      .select()
      .from(verseWords)
      .where(inArray(verseWords.verseKey, keys))
      .orderBy(asc(verseWords.position)),
    db
      .select()
      .from(mutashabihat)
      .where(
        and(
          or(isNull(mutashabihat.workspaceId), eq(mutashabihat.workspaceId, ws)),
          or(
            inArray(mutashabihat.sourceVerseKey, keys),
            inArray(mutashabihat.targetVerseKey, keys)
          )
        )
      ),
    getAllSurahs(),
  ]);

  const surahMap = new Map(allSurahs.map((s) => [s.id, s]));

  const counterpartKeys = new Set<string>();
  for (const m of mutRows) {
    counterpartKeys.add(m.sourceVerseKey);
    counterpartKeys.add(m.targetVerseKey);
  }
  const missingKeys = Array.from(counterpartKeys).filter((k) => !keys.includes(k));
  const extraVerses =
    missingKeys.length > 0
      ? await db.select().from(verses).where(inArray(verses.verseKey, missingKeys))
      : [];
  const verseLookup = new Map<string, typeof verses.$inferSelect>();
  for (const v of [...rawVerses, ...extraVerses]) verseLookup.set(v.verseKey, v);

  const wordsByKey = new Map<string, VerseWordDTO[]>();
  for (const w of wordsRows) {
    const arr = wordsByKey.get(w.verseKey) ?? [];
    arr.push(w);
    wordsByKey.set(w.verseKey, arr);
  }

  const formatRef = (key: string) => {
    const v = verseLookup.get(key);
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

  const mutByKey = new Map<string, MutashabihatDTO[]>();
  for (const m of mutRows) {
    const dto: MutashabihatDTO = {
      ...m,
      sourceVerse: formatRef(m.sourceVerseKey),
      targetVerse: formatRef(m.targetVerseKey),
    };
    for (const k of [m.sourceVerseKey, m.targetVerseKey]) {
      const arr = mutByKey.get(k) ?? [];
      arr.push(dto);
      mutByKey.set(k, arr);
    }
  }

  return rawVerses.map((v) => ({
    ...v,
    tajweedHotspots: v.tajweedHotspots ?? [],
    words: wordsByKey.get(v.verseKey) ?? [],
    mutashabihat: mutByKey.get(v.verseKey) ?? [],
  }));
}

export async function getSurahWithVerses(surahId: number, wsId?: string) {
  const [surah] = await db.select().from(surahs).where(eq(surahs.id, surahId));
  if (!surah) return null;
  const rawVerses = await db
    .select()
    .from(verses)
    .where(eq(verses.surahId, surahId))
    .orderBy(asc(verses.ayahNumber));
  const hydrated = await hydrateVerses(rawVerses, wsId);
  return { surah, verses: hydrated };
}

export async function getPageWithVerses(pageNumber: number, wsId?: string) {
  const rawVerses = await db
    .select()
    .from(verses)
    .where(eq(verses.pageNumber, pageNumber))
    .orderBy(asc(verses.surahId), asc(verses.ayahNumber));
  if (rawVerses.length === 0) return null;
  const hydrated = await hydrateVerses(rawVerses, wsId);
  const surahIds = Array.from(new Set(rawVerses.map((v) => v.surahId)));
  const pageSurahs = await db
    .select()
    .from(surahs)
    .where(inArray(surahs.id, surahIds))
    .orderBy(asc(surahs.id));
  return {
    pageNumber,
    juz: rawVerses[0].juz,
    surahs: pageSurahs,
    verses: hydrated,
    prevPage: pageNumber > 1 ? pageNumber - 1 : null,
    nextPage: pageNumber < 604 ? pageNumber + 1 : null,
  };
}

export async function getAllMutashabihat(wsId?: string): Promise<MutashabihatDTO[]> {
  const ws = wsId ?? (await resolveWs());
  const [rows, allSurahs] = await Promise.all([
    db
      .select()
      .from(mutashabihat)
      .where(or(isNull(mutashabihat.workspaceId), eq(mutashabihat.workspaceId, ws)))
      .orderBy(desc(mutashabihat.workspaceId), asc(mutashabihat.id)),
    getAllSurahs(),
  ]);
  if (rows.length === 0) return [];
  const keys = Array.from(
    new Set(rows.flatMap((r) => [r.sourceVerseKey, r.targetVerseKey]))
  );
  const verseRows = await db.select().from(verses).where(inArray(verses.verseKey, keys));
  const vMap = new Map(verseRows.map((v) => [v.verseKey, v]));
  const sMap = new Map(allSurahs.map((s) => [s.id, s]));

  const ref = (k: string) => {
    const v = vMap.get(k);
    if (!v) return undefined;
    return {
      verseKey: v.verseKey,
      surahId: v.surahId,
      surahName: sMap.get(v.surahId)?.nameTranslit ?? `Surah ${v.surahId}`,
      textUthmani: v.textUthmani,
      textIndopak: v.textIndopak,
      translationEn: v.translationEn,
    };
  };

  return rows.map((r) => ({
    ...r,
    sourceVerse: ref(r.sourceVerseKey),
    targetVerse: ref(r.targetVerseKey),
  }));
}

export async function getPreferences(wsId?: string): Promise<PreferencesDTO> {
  const ws = await resolveWs(wsId);
  const [row] = await db
    .select()
    .from(userPreferences)
    .where(eq(userPreferences.workspaceId, ws));
  if (!row) return { ...DEFAULT_PREFERENCES, workspaceId: ws };
  return {
    workspaceId: row.workspaceId,
    theme: (row.theme as ThemeMode) || "daylight",
    script: (row.script as ScriptMode) || "uthmani",
    qiraat: (row.qiraat as QiraatMode) || "hafs",
    readingMode: (row.readingMode as ReadingMode) || "study",
    arabicScale: row.arabicScale,
    translationScale: row.translationScale,
    showTranslation: row.showTranslation,
    translationEdition: row.translationEdition || "sahih",
    secondTranslationEdition: row.secondTranslationEdition || "",
    showTransliteration: row.showTransliteration,
    showWbw: row.showWbw,
    tajweedHotspots: row.tajweedHotspots,
    tajweedMode: (row.tajweedMode as TajweedMode) || (row.tajweedHotspots ? "hotspots" : "off"),
    rtlPages: row.rtlPages,
    spreadMode: row.spreadMode,
    fitPageMode: row.fitPageMode,
    reciter: row.reciter,
    echoPauseMultiplier: row.echoPauseMultiplier,
    lastReadSurahId: row.lastReadSurahId,
    lastReadVerseKey: row.lastReadVerseKey,
    lastReadPage: row.lastReadPage,
    lastReadScrollY: row.lastReadScrollY,
    ribbonPage: row.ribbonPage,
    ribbonVerseKey: row.ribbonVerseKey,
    prayerCity: row.prayerCity,
    prayerCountry: row.prayerCountry,
    prayerMethod: row.prayerMethod,
    remindersJson: row.remindersJson ?? DEFAULT_PREFERENCES.remindersJson,
    lastResetDate: row.lastResetDate,
    lastReadAt: row.lastReadAt.toISOString(),
  };
}

export async function getSalahSlots(wsId?: string): Promise<SalahSlotDTO[]> {
  const ws = await resolveWs(wsId);
  const today = todayIso();

  // Auto-reset recited checkmarks on a new day (Fix #9)
  await db
    .update(salahSlots)
    .set({ recitedToday: false, recitedDate: today })
    .where(
      and(
        eq(salahSlots.workspaceId, ws),
        eq(salahSlots.recitedToday, true),
        sql`${salahSlots.recitedDate} != ${today}`
      )
    );

  const [rows, allSurahs] = await Promise.all([
    db
      .select()
      .from(salahSlots)
      .where(eq(salahSlots.workspaceId, ws))
      .orderBy(asc(salahSlots.id)),
    getAllSurahs(),
  ]);
  if (rows.length === 0) return [];
  const sMap = new Map(allSurahs.map((s) => [s.id, s]));
  const surahIds = Array.from(new Set(rows.map((r) => r.surahId)));
  const relevantVerses = await db
    .select({
      verseKey: verses.verseKey,
      surahId: verses.surahId,
      ayahNumber: verses.ayahNumber,
      textUthmani: verses.textUthmani,
      textIndopak: verses.textIndopak,
      translationEn: verses.translationEn,
    })
    .from(verses)
    .where(inArray(verses.surahId, surahIds))
    .orderBy(asc(verses.surahId), asc(verses.ayahNumber));

  return rows.map((r) => {
    const startAyah = Number(r.startVerseKey.split(":")[1] || 1);
    const endAyah = Number(r.endVerseKey.split(":")[1] || startAyah);
    const slice = relevantVerses.filter(
      (v) => v.surahId === r.surahId && v.ayahNumber >= startAyah && v.ayahNumber <= endAyah
    );
    const first = slice[0];
    const last = slice[slice.length - 1];
    const s = sMap.get(r.surahId);
    return {
      id: r.id,
      prayer: r.prayer as PrayerKey,
      rakah: r.rakah,
      label: r.label,
      surahId: r.surahId,
      surahName: s?.nameTranslit,
      surahArabic: s?.nameArabic,
      startVerseKey: r.startVerseKey,
      endVerseKey: r.endVerseKey,
      transitionCue: r.transitionCue,
      recitedToday: r.recitedToday,
      recitedDate: r.recitedDate,
      openingArabic: first?.textUthmani,
      openingTranslation: first?.translationEn,
      closingArabic: last?.textUthmani,
      previewVerses: slice.slice(0, 12).map((v) => ({
        verseKey: v.verseKey,
        textUthmani: v.textUthmani,
        textIndopak: v.textIndopak,
        translationEn: v.translationEn,
      })),
    };
  });
}

export async function getHifzRanges(wsId?: string): Promise<HifzRangeDTO[]> {
  const ws = await resolveWs(wsId);
  const [rows, allSurahs] = await Promise.all([
    db
      .select()
      .from(hifzRanges)
      .where(eq(hifzRanges.workspaceId, ws))
      .orderBy(desc(hifzRanges.lastPracticedAt), desc(hifzRanges.id)),
    getAllSurahs(),
  ]);
  const sMap = new Map(allSurahs.map((s) => [s.id, s]));
  return rows.map((r) => ({
    id: r.id,
    title: r.title,
    surahId: r.surahId,
    surahName: sMap.get(r.surahId)?.nameTranslit,
    surahArabic: sMap.get(r.surahId)?.nameArabic,
    startVerseKey: r.startVerseKey,
    endVerseKey: r.endVerseKey,
    verseRepeat: r.verseRepeat,
    blockRepeat: r.blockRepeat,
    echoMultiplier: r.echoMultiplier,
    confidence: (r.confidence as HifzRangeDTO["confidence"]) || "building",
    sessionsCompleted: r.sessionsCompleted,
    srsStage: (r.srsStage as HifzRangeDTO["srsStage"]) || "sabaq",
    easeFactor: r.easeFactor,
    intervalDays: r.intervalDays,
    nextReviewDate: r.nextReviewDate || todayIso(),
    lastPracticedAt: r.lastPracticedAt.toISOString(),
  }));
}

export async function getWirds(wsId?: string): Promise<WirdDTO[]> {
  const ws = await resolveWs(wsId);
  const rows = await db
    .select()
    .from(wirds)
    .where(eq(wirds.workspaceId, ws))
    .orderBy(asc(wirds.id));

  // Auto-rollover daily/nightly/Friday wirds when a new period starts (Fix #9)
  const out: WirdDTO[] = [];
  for (const w of rows) {
    const expected = currentPeriodKey(w.schedule);
    let currentCount = w.currentCount;
    if (w.periodKey !== expected) {
      currentCount = w.periodKey === "" ? w.currentCount : 0;
      await db
        .update(wirds)
        .set({ currentCount, periodKey: expected })
        .where(eq(wirds.id, w.id));
    }
    out.push({
      id: w.id,
      title: w.title,
      schedule: (w.schedule as WirdDTO["schedule"]) || "daily",
      targetCount: w.targetCount,
      currentCount,
      unit: w.unit,
      linkedSurahId: w.linkedSurahId,
      linkedVerseKey: w.linkedVerseKey,
      isActive: w.isActive,
      lastCompletedDate: w.lastCompletedDate,
    });
  }
  return out;
}

export async function getVocabItems(wsId?: string): Promise<VocabItemDTO[]> {
  const ws = await resolveWs(wsId);
  const rows = await db
    .select()
    .from(vocabItems)
    .where(eq(vocabItems.workspaceId, ws))
    .orderBy(desc(vocabItems.rootFrequency), desc(vocabItems.createdAt));
  return rows.map((v) => ({
    ...v,
    mastery: (v.mastery as VocabItemDTO["mastery"]) || "learning",
    createdAt: v.createdAt.toISOString(),
  }));
}

async function hydrateThreads(
  threadRows: Array<typeof threads.$inferSelect>
): Promise<ThreadDTO[]> {
  if (threadRows.length === 0) return [];
  const ids = threadRows.map((t) => t.id);
  const [items, allSurahs] = await Promise.all([
    db
      .select()
      .from(threadItems)
      .where(inArray(threadItems.threadId, ids))
      .orderBy(asc(threadItems.sortOrder), asc(threadItems.id)),
    getAllSurahs(),
  ]);
  const keys = Array.from(new Set(items.map((i) => i.verseKey)));
  const verseRows =
    keys.length > 0
      ? await db.select().from(verses).where(inArray(verses.verseKey, keys))
      : [];
  const vMap = new Map(verseRows.map((v) => [v.verseKey, v]));
  const sMap = new Map(allSurahs.map((s) => [s.id, s]));

  const itemsByThread = new Map<number, ThreadDTO["items"]>();
  for (const item of items) {
    const v = vMap.get(item.verseKey);
    const list = itemsByThread.get(item.threadId) ?? [];
    list.push({
      id: item.id,
      threadId: item.threadId,
      verseKey: item.verseKey,
      note: item.note,
      sortOrder: item.sortOrder,
      verse: v
        ? {
            verseKey: v.verseKey,
            surahId: v.surahId,
            surahName: sMap.get(v.surahId)?.nameTranslit ?? `Surah ${v.surahId}`,
            textUthmani: v.textUthmani,
            textIndopak: v.textIndopak,
            translationEn: v.translationEn,
          }
        : undefined,
    });
    itemsByThread.set(item.threadId, list);
  }

  return threadRows.map((t) => ({
    id: t.id,
    title: t.title,
    description: t.description,
    shareSlug: t.shareSlug,
    isPublic: t.isPublic,
    tag: t.tag,
    createdAt: t.createdAt.toISOString(),
    updatedAt: t.updatedAt.toISOString(),
    items: itemsByThread.get(t.id) ?? [],
  }));
}

export async function getAllThreads(wsId?: string): Promise<ThreadDTO[]> {
  const ws = await resolveWs(wsId);
  const rows = await db
    .select()
    .from(threads)
    .where(eq(threads.workspaceId, ws))
    .orderBy(desc(threads.updatedAt), desc(threads.id));
  return hydrateThreads(rows);
}

export async function getPublicThreadBySlug(slug: string): Promise<ThreadDTO | null> {
  const rows = await db
    .select()
    .from(threads)
    .where(and(eq(threads.shareSlug, slug), eq(threads.isPublic, true)));
  if (rows.length === 0) return null;
  const [hydrated] = await hydrateThreads(rows);
  return hydrated ?? null;
}

export async function getBookmarks(wsId?: string): Promise<BookmarkDTO[]> {
  const ws = await resolveWs(wsId);
  const [rows, allSurahs] = await Promise.all([
    db
      .select()
      .from(bookmarks)
      .where(eq(bookmarks.workspaceId, ws))
      .orderBy(desc(bookmarks.createdAt)),
    getAllSurahs(),
  ]);
  if (rows.length === 0) return [];
  const keys = rows.map((r) => r.verseKey);
  const vRows = await db.select().from(verses).where(inArray(verses.verseKey, keys));
  const vMap = new Map(vRows.map((v) => [v.verseKey, v]));
  const sMap = new Map(allSurahs.map((s) => [s.id, s]));

  return rows.map((b) => {
    const v = vMap.get(b.verseKey);
    return {
      id: b.id,
      verseKey: b.verseKey,
      label: b.label,
      createdAt: b.createdAt.toISOString(),
      verse: v
        ? {
            verseKey: v.verseKey,
            surahId: v.surahId,
            surahName: sMap.get(v.surahId)?.nameTranslit ?? `Surah ${v.surahId}`,
            textUthmani: v.textUthmani,
            translationEn: v.translationEn,
            pageNumber: v.pageNumber,
          }
        : undefined,
    };
  });
}

export async function getUserNotes(wsId?: string): Promise<UserNoteDTO[]> {
  const ws = await resolveWs(wsId);
  const rows = await db
    .select()
    .from(userNotes)
    .where(eq(userNotes.workspaceId, ws))
    .orderBy(desc(userNotes.updatedAt));
  return rows.map((r) => ({
    id: r.id,
    verseKey: r.verseKey,
    note: r.note,
    updatedAt: r.updatedAt.toISOString(),
  }));
}

export async function getMistakeMarkers(wsId?: string): Promise<MistakeMarkerDTO[]> {
  const ws = await resolveWs(wsId);
  const rows = await db
    .select()
    .from(mistakeMarkers)
    .where(eq(mistakeMarkers.workspaceId, ws))
    .orderBy(desc(mistakeMarkers.createdAt));
  return rows.map((r) => ({
    id: r.id,
    verseKey: r.verseKey,
    wordPosition: r.wordPosition,
    wordText: r.wordText,
    severity: (r.severity as "amber" | "red") || "amber",
    note: r.note,
    createdAt: r.createdAt.toISOString(),
  }));
}

export async function getKhatamPlan(wsId?: string): Promise<KhatamPlanDTO | null> {
  const ws = await resolveWs(wsId);
  const [row] = await db
    .select()
    .from(khatamPlans)
    .where(eq(khatamPlans.workspaceId, ws));
  if (!row) return null;
  return {
    workspaceId: row.workspaceId,
    title: row.title,
    targetDays: row.targetDays,
    startDate: row.startDate,
    currentPage: row.currentPage,
    perPrayerMode: row.perPrayerMode,
    isActive: row.isActive,
  };
}

export async function getReadingLog(wsId?: string): Promise<ReadingLogDTO[]> {
  const ws = await resolveWs(wsId);
  return db
    .select({
      date: readingLog.date,
      versesRead: readingLog.versesRead,
      pagesRead: readingLog.pagesRead,
      minutesRead: readingLog.minutesRead,
    })
    .from(readingLog)
    .where(eq(readingLog.workspaceId, ws))
    .orderBy(desc(readingLog.date))
    .limit(14);
}

export async function getRootsList(q?: string, limit = 60, offset = 0): Promise<{
  roots: RootDTO[];
  total: number;
}> {
  const trimmed = (q ?? "").trim();
  if (!trimmed) {
    const [rows, [{ cnt }]] = await Promise.all([
      db.select().from(roots).orderBy(desc(roots.frequency)).limit(limit).offset(offset),
      db.select({ cnt: sql<number>`count(*)::int` }).from(roots),
    ]);
    return { roots: rows, total: cnt };
  }
  const like = `%${trimmed}%`;
  const spaced = trimmed.replace(/\s+/g, "").split("").join(" ");
  const asciiLat = trimmed
    .toLowerCase()
    .replace(/[\s\-_.ʿʾ']/g, "")
    .replace(/ḥ/g, "h")
    .replace(/ṣ/g, "s")
    .replace(/ḍ/g, "d")
    .replace(/ṭ/g, "t")
    .replace(/ẓ/g, "z");
  const cond = or(
    ilike(roots.rootArabic, `%${spaced}%`),
    ilike(roots.rootArabic, like),
    ilike(roots.rootLatin, like),
    sql`replace(replace(replace(replace(replace(replace(replace(lower(${roots.rootLatin}), '-', ''), 'ḥ', 'h'), 'ṣ', 's'), 'ḍ', 'd'), 'ṭ', 't'), 'ẓ', 'z'), 'ʿ', '') LIKE ${`%${asciiLat}%`}`,
    ilike(roots.rootMeaning, like)
  );
  const [rows, [{ cnt }]] = await Promise.all([
    db.select().from(roots).where(cond).orderBy(desc(roots.frequency)).limit(limit).offset(offset),
    db.select({ cnt: sql<number>`count(*)::int` }).from(roots).where(cond),
  ]);
  return { roots: rows, total: cnt };
}

export async function getMoodPathways(): Promise<MoodPathwayDTO[]> {
  return db.select().from(moodPathways).orderBy(asc(moodPathways.sortOrder));
}

export async function getOfflinePacks(wsId?: string): Promise<OfflinePackDTO[]> {
  const ws = await resolveWs(wsId);
  const rows = await db
    .select()
    .from(offlinePacks)
    .where(eq(offlinePacks.workspaceId, ws))
    .orderBy(asc(offlinePacks.surahId));
  return rows.map((r) => ({
    surahId: r.surahId,
    includeAudio: r.includeAudio,
    sizeKb: r.sizeKb,
    downloadedAt: r.downloadedAt.toISOString(),
  }));
}

export async function getVerseByKey(verseKey: string) {
  const [v] = await db.select().from(verses).where(eq(verses.verseKey, verseKey));
  if (!v) return null;
  const [s] = await db.select().from(surahs).where(eq(surahs.id, v.surahId));
  return { verse: v, surah: s ?? null };
}
