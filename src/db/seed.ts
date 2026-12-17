import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { eq, sql } from "drizzle-orm";
import { db, DEFAULT_WORKSPACE, pool } from "./index";
import {
  bookmarks,
  hifzRanges,
  moodPathways,
  mutashabihat,
  offlinePacks,
  salahSlots,
  surahs,
  threadItems,
  threads,
  userPreferences,
  verses,
  verseWords,
  vocabItems,
  wirds,
} from "./schema";
import { detectTajweedHotspots, normalizeArabic } from "../lib/arabic";
import { getWordAudioUrl } from "../lib/types";
import { resolveWord } from "./seed-data/lexicon";
import { SEED_SURAHS, VERSES_PART_1 } from "./seed-data/surahs-part1";
import { VERSES_PART_2 } from "./seed-data/surahs-part2";
import {
  SEED_BOOKMARKS,
  SEED_HIFZ_RANGES,
  SEED_MOOD_PATHWAYS,
  SEED_MUTASHABIHAT,
  SEED_SALAH_SLOTS,
  SEED_THREADS,
  SEED_VOCAB,
  SEED_WIRDS,
} from "./seed-data/extras";

interface CompactSurah {
  id: number;
  nameArabic: string;
  nameTranslit: string;
  nameEnglish: string;
  revelationPlace: "Makkah" | "Madinah";
  totalVerses: number;
  bismillahPre: boolean;
  juzStart: number;
  pageStart: number;
  pageEnd: number;
}

interface CompactVerse {
  k: string; // verse_key
  s: number; // surah_id
  a: number; // ayah_number
  j: number; // juz
  p: number; // page_number
  ls: number; // line_start
  le: number; // line_end
  u: string; // text_uthmani
  i: string; // text_indopak
  e: string; // translation_en (Sahih International)
  t: string; // transliteration
  w: Array<[string, string, string, string, number]>; // [uthmani, indopak, translit, meaningEn, lineNumber]
}

interface FullQuranPayload {
  surahs: CompactSurah[];
  verses: CompactVerse[];
}

function chunk<T>(arr: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < arr.length; i += size) {
    out.push(arr.slice(i, i + size));
  }
  return out;
}

async function seed() {
  const t0 = Date.now();
  const gzPath = path.join(process.cwd(), "src/db/seed-data/quran-full.json.gz");
  const payload = JSON.parse(
    zlib.gunzipSync(fs.readFileSync(gzPath)).toString("utf8")
  ) as FullQuranPayload;

  // Curated summaries & rich 3-scholar tafsir overlays (137 anchor verses)
  const curatedSummary = new Map<number, string>();
  for (const s of SEED_SURAHS) {
    if (s.isComplete) {
      curatedSummary.set(s.id, s.summary);
    }
  }
  const curatedVerses = new Map<
    string,
    { ibnKathir: string; jalalayn: string; asSadi: string; durationSec?: number }
  >();
  for (const v of [...VERSES_PART_1, ...VERSES_PART_2]) {
    curatedVerses.set(v.verseKey, {
      ibnKathir: v.ibnKathir,
      jalalayn: v.jalalayn,
      asSadi: v.asSadi,
      durationSec: v.durationSec,
    });
  }

  console.log(
    `Seeding FULL Quran: ${payload.surahs.length} surahs, ${payload.verses.length} verses...`
  );

  // 1. Upsert all 114 Surahs
  const surahRows = payload.surahs.map((s) => {
    const pageSpan =
      s.pageStart === s.pageEnd
        ? `Page ${s.pageStart}`
        : `Pages ${s.pageStart}–${s.pageEnd}`;
    const defaultSummary = `Complete ${s.totalVerses}-verse ${
      s.revelationPlace === "Madinah" ? "Madinan" : "Makkan"
    } Surah ("${s.nameEnglish}"), Juz ${s.juzStart} · ${pageSpan}.`;
    return {
      id: s.id,
      nameArabic: s.nameArabic,
      nameTranslit: s.nameTranslit,
      nameEnglish: s.nameEnglish,
      revelationPlace: s.revelationPlace,
      totalVerses: s.totalVerses,
      seededVersesCount: s.totalVerses,
      isComplete: true,
      bismillahPre: s.bismillahPre,
      juzStart: s.juzStart,
      pageStart: s.pageStart,
      pageEnd: s.pageEnd,
      summary: curatedSummary.get(s.id) ?? defaultSummary,
      estimatedPackKb: Math.max(40, s.totalVerses * 55),
    };
  });

  await db
    .insert(surahs)
    .values(surahRows)
    .onConflictDoUpdate({
      target: surahs.id,
      set: {
        nameArabic: sql`excluded.name_arabic`,
        nameTranslit: sql`excluded.name_translit`,
        nameEnglish: sql`excluded.name_english`,
        revelationPlace: sql`excluded.revelation_place`,
        totalVerses: sql`excluded.total_verses`,
        seededVersesCount: sql`excluded.seeded_verses_count`,
        isComplete: sql`excluded.is_complete`,
        bismillahPre: sql`excluded.bismillah_pre`,
        juzStart: sql`excluded.juz_start`,
        pageStart: sql`excluded.page_start`,
        pageEnd: sql`excluded.page_end`,
        summary: sql`excluded.summary`,
        estimatedPackKb: sql`excluded.estimated_pack_kb`,
      },
    });

  // 2. Batch upsert all 6,236 verses
  const [{ existingVerses }] = await db
    .select({ existingVerses: sql<number>`count(*)::int` })
    .from(verses);
  const [{ existingWords }] = await db
    .select({ existingWords: sql<number>`count(*)::int` })
    .from(verseWords);

  const forceReseed = process.env.FORCE_SEED === "1";

  if (forceReseed || existingVerses < payload.verses.length) {
    console.log("Upserting 6,236 verses in batches...");
    const verseRows = payload.verses.map((v) => {
      const curated = curatedVerses.get(v.k);
      const wordTexts = v.w.map((wt) => wt[0]);
      const hotspots = detectTajweedHotspots(wordTexts);
      const durationSec =
        curated?.durationSec ??
        Math.max(2.4, Number((Math.max(1, v.w.length) * 0.62).toFixed(1)));
      return {
        verseKey: v.k,
        surahId: v.s,
        ayahNumber: v.a,
        juz: v.j,
        pageNumber: v.p,
        lineStart: v.ls,
        lineEnd: v.le,
        textUthmani: v.u,
        textIndopak: v.i,
        textClean: normalizeArabic(v.u),
        translationEn: v.e,
        transliteration: v.t,
        durationSec,
        tafsirIbnKathir: curated?.ibnKathir ?? "",
        tafsirJalalayn: curated?.jalalayn ?? "",
        tafsirAsSadi: curated?.asSadi ?? "",
        tajweedHotspots: hotspots,
      };
    });

    for (const batch of chunk(verseRows, 400)) {
      await db
        .insert(verses)
        .values(batch)
        .onConflictDoUpdate({
          target: verses.verseKey,
          set: {
            juz: sql`excluded.juz`,
            pageNumber: sql`excluded.page_number`,
            lineStart: sql`excluded.line_start`,
            lineEnd: sql`excluded.line_end`,
            textUthmani: sql`excluded.text_uthmani`,
            textIndopak: sql`excluded.text_indopak`,
            textClean: sql`excluded.text_clean`,
            translationEn: sql`excluded.translation_en`,
            transliteration: sql`excluded.transliteration`,
            durationSec: sql`excluded.duration_sec`,
            tajweedHotspots: sql`excluded.tajweed_hotspots`,
            // Preserve any cached on-demand tafsir while filling empty ones
            tafsirIbnKathir: sql`CASE WHEN ${verses.tafsirIbnKathir} = '' THEN excluded.tafsir_ibn_kathir ELSE ${verses.tafsirIbnKathir} END`,
            tafsirJalalayn: sql`CASE WHEN ${verses.tafsirJalalayn} = '' THEN excluded.tafsir_jalalayn ELSE ${verses.tafsirJalalayn} END`,
            tafsirAsSadi: sql`CASE WHEN ${verses.tafsirAsSadi} = '' THEN excluded.tafsir_as_sadi ELSE ${verses.tafsirAsSadi} END`,
          },
        });
    }
  } else {
    console.log(`All ${existingVerses} verses already present — skipping bulk verse upsert.`);
  }

  // 3. Batch insert all 77,429 verse_words (exact Madani line numbers + official WBW gloss + roots)
  const expectedWords = payload.verses.reduce((sum, v) => sum + v.w.length, 0);
  if (forceReseed || existingWords !== expectedWords) {
    console.log(`Seeding ${expectedWords} verse_words in batches...`);
    await db.delete(verseWords);

    const allWordRows: Array<typeof verseWords.$inferInsert> = [];
    for (const v of payload.verses) {
      for (let idx = 0; idx < v.w.length; idx++) {
        const [uth, ip, tr, mean, lineNum] = v.w[idx];
        const pos = idx + 1;
        const resolved = resolveWord(uth);
        allWordRows.push({
          verseKey: v.k,
          position: pos,
          textUthmani: uth,
          textIndopak: ip || uth,
          transliteration: tr || resolved.transliteration,
          meaningEn: mean || resolved.meaningEn,
          rootArabic: resolved.root?.rootArabic ?? null,
          rootLatin: resolved.root?.rootLatin ?? null,
          rootMeaning: resolved.root?.rootMeaning ?? null,
          rootFrequency: resolved.root?.rootFrequency ?? null,
          lineNumber: lineNum || v.ls || 1,
          audioUrl: getWordAudioUrl(v.k, pos),
        });
      }
    }

    let inserted = 0;
    for (const batch of chunk(allWordRows, 1500)) {
      await db.insert(verseWords).values(batch);
      inserted += batch.length;
      if (inserted % 15000 === 0) {
        console.log(`  ...${inserted}/${expectedWords} words`);
      }
    }
    console.log(`  Inserted ${inserted} words.`);
  } else {
    console.log(`All ${existingWords} verse_words already present — skipping bulk word insert.`);
  }

  // 4. Upsert Mutashabihat pairs
  for (const m of SEED_MUTASHABIHAT) {
    await db
      .insert(mutashabihat)
      .values(m)
      .onConflictDoUpdate({
        target: [mutashabihat.sourceVerseKey, mutashabihat.targetVerseKey],
        set: {
          similarityLabel: m.similarityLabel,
          sourceHighlight: m.sourceHighlight,
          targetHighlight: m.targetHighlight,
          sourceHighlightEn: m.sourceHighlightEn,
          targetHighlightEn: m.targetHighlightEn,
          contextNote: m.contextNote,
          memoryCue: m.memoryCue,
        },
      });
  }

  // 5. Upsert Mood Pathways
  for (const mp of SEED_MOOD_PATHWAYS) {
    await db
      .insert(moodPathways)
      .values(mp)
      .onConflictDoUpdate({
        target: moodPathways.slug,
        set: {
          title: mp.title,
          subtitle: mp.subtitle,
          arabicLabel: mp.arabicLabel,
          icon: mp.icon,
          accent: mp.accent,
          verseKeys: mp.verseKeys,
          reflectionPrompt: mp.reflectionPrompt,
          sortOrder: mp.sortOrder,
        },
      });
  }

  // 6. Default workspace preferences
  await db
    .insert(userPreferences)
    .values({
      workspaceId: DEFAULT_WORKSPACE,
      theme: "daylight",
      script: "uthmani",
      readingMode: "study",
      arabicScale: 1.0,
      translationScale: 1.0,
      showTranslation: true,
      showTransliteration: false,
      tajweedHotspots: true,
      reciter: "Alafasy_128kbps",
      echoPauseMultiplier: 1.0,
      lastReadSurahId: 67,
      lastReadVerseKey: "67:1",
      lastReadPage: 562,
      lastReadScrollY: 0,
    })
    .onConflictDoNothing();

  // 7. Seed Salah rotation slots if empty
  const [{ count: salahCount }] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(salahSlots)
    .where(eq(salahSlots.workspaceId, DEFAULT_WORKSPACE));
  if (salahCount === 0) {
    await db.insert(salahSlots).values(
      SEED_SALAH_SLOTS.map((s) => ({ ...s, workspaceId: DEFAULT_WORKSPACE }))
    );
  }

  // 8. Seed Hifz ranges if empty
  const [{ count: hifzCount }] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(hifzRanges)
    .where(eq(hifzRanges.workspaceId, DEFAULT_WORKSPACE));
  if (hifzCount === 0) {
    await db.insert(hifzRanges).values(
      SEED_HIFZ_RANGES.map((r) => ({ ...r, workspaceId: DEFAULT_WORKSPACE }))
    );
  }

  // 9. Seed Wirds if empty
  const [{ count: wirdCount }] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(wirds)
    .where(eq(wirds.workspaceId, DEFAULT_WORKSPACE));
  if (wirdCount === 0) {
    await db.insert(wirds).values(
      SEED_WIRDS.map((w) => ({ ...w, workspaceId: DEFAULT_WORKSPACE }))
    );
  }

  // 10. Seed Vocabulary deck if empty
  const [{ count: vocabCount }] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(vocabItems)
    .where(eq(vocabItems.workspaceId, DEFAULT_WORKSPACE));
  if (vocabCount === 0) {
    await db.insert(vocabItems).values(
      SEED_VOCAB.map((v) => ({ ...v, workspaceId: DEFAULT_WORKSPACE }))
    );
  }

  // 11. Seed Verse Threads if empty
  const [{ count: threadCount }] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(threads)
    .where(eq(threads.workspaceId, DEFAULT_WORKSPACE));
  if (threadCount === 0) {
    for (const t of SEED_THREADS) {
      const [inserted] = await db
        .insert(threads)
        .values({
          workspaceId: DEFAULT_WORKSPACE,
          title: t.title,
          description: t.description,
          shareSlug: t.shareSlug,
          isPublic: t.isPublic,
          tag: t.tag,
        })
        .returning();
      if (inserted && t.items.length > 0) {
        await db.insert(threadItems).values(
          t.items.map((item, idx) => ({
            threadId: inserted.id,
            verseKey: item.verseKey,
            note: item.note,
            sortOrder: idx,
          }))
        );
      }
    }
  }

  // 12. Seed Bookmarks if empty
  const [{ count: bmCount }] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(bookmarks)
    .where(eq(bookmarks.workspaceId, DEFAULT_WORKSPACE));
  if (bmCount === 0) {
    await db.insert(bookmarks).values(
      SEED_BOOKMARKS.map((b) => ({ ...b, workspaceId: DEFAULT_WORKSPACE }))
    );
  }

  // Never pre-seed fake offlinePacks — only real browser downloads count (Fix #6)
  void offlinePacks;

  console.log(
    `Full Quran seed complete in ${((Date.now() - t0) / 1000).toFixed(1)}s!`
  );
}

seed()
  .catch((err) => {
    console.error("Seed failed:", err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await pool.end();
  });
