import { NextRequest, NextResponse } from "next/server";
import { and, asc, eq, ilike, inArray, lte, or, sql } from "drizzle-orm";
import { db } from "@/db";
import { roots, surahs, verses } from "@/db/schema";
import { normalizeArabic } from "@/lib/arabic";
import { SURAH_ALIASES } from "@/lib/types";

export const dynamic = "force-dynamic";

function normalizeLatinRoot(s: string): string {
  return s
    .toLowerCase()
    .replace(/[\s\-_.ʿʾ']/g, "")
    .replace(/ḥ/g, "h")
    .replace(/ṣ/g, "s")
    .replace(/ḍ/g, "d")
    .replace(/ṭ/g, "t")
    .replace(/ẓ/g, "z");
}

function formatArabicRootQuery(s: string): string {
  return normalizeArabic(s).replace(/\s+/g, "").split("").join(" ");
}

export async function GET(req: NextRequest) {
  try {
    const q = (req.nextUrl.searchParams.get("q") ?? "").trim();
    const offset = Math.max(0, Number(req.nextUrl.searchParams.get("offset") ?? 0));
    const limit = Math.min(50, Math.max(10, Number(req.nextUrl.searchParams.get("limit") ?? 24)));
    const juzFilter = Number(req.nextUrl.searchParams.get("juz") ?? 0);
    const placeFilter = req.nextUrl.searchParams.get("place") ?? "";
    const surahFilter = Number(req.nextUrl.searchParams.get("surah") ?? 0);

    if (!q) {
      return NextResponse.json({
        surahs: [],
        verses: [],
        roots: [],
        totalVerses: 0,
        hasMore: false,
      });
    }

    const qLower = q.toLowerCase();
    const qCompact = qLower.replace(/[\s\-_'"`’]/g, "");
    const qNormAr = normalizeArabic(q);
    const hasArabic = /[\u0600-\u06FF]/.test(q);
    const isVerseKey = /^\d{1,3}:\d{1,3}$/.test(q);
    const isSurahNum = /^\d{1,3}$/.test(q);

    const allSurahs = await db.select().from(surahs).orderBy(asc(surahs.id));
    const surahMap = new Map(allSurahs.map((s) => [s.id, s]));

    // Alias matching (yaseen, baqara, fatiha, kahf, etc.)
    const aliasIds = new Set<number>(SURAH_ALIASES[qCompact] ?? []);
    if (!hasArabic && qCompact.length >= 3) {
      for (const [alias, ids] of Object.entries(SURAH_ALIASES)) {
        if (alias.includes(qCompact) || qCompact.includes(alias)) {
          ids.forEach((id) => aliasIds.add(id));
        }
      }
    }

    const matchedSurahs = allSurahs
      .filter((s) => {
        if (placeFilter && s.revelationPlace !== placeFilter) return false;
        if (juzFilter > 0 && s.juzStart !== juzFilter) return false;
        if (isSurahNum) return s.id === Number(q);
        if (isVerseKey) return s.id === Number(q.split(":")[0]);
        if (aliasIds.has(s.id)) return true;
        const tCompact = s.nameTranslit.toLowerCase().replace(/[\s\-_'"`’]/g, "");
        return (
          s.nameTranslit.toLowerCase().includes(qLower) ||
          tCompact.includes(qCompact) ||
          s.nameEnglish.toLowerCase().includes(qLower) ||
          (hasArabic && normalizeArabic(s.nameArabic).includes(qNormAr))
        );
      })
      .slice(0, 10);

    // Exact verse key lookup
    if (isVerseKey) {
      const exact = await db
        .select()
        .from(verses)
        .where(eq(verses.verseKey, q))
        .limit(1);
      return NextResponse.json({
        surahs: matchedSurahs,
        roots: [],
        totalVerses: exact.length,
        hasMore: false,
        verses: exact.map((v) => ({
          verseKey: v.verseKey,
          surahId: v.surahId,
          surahName: surahMap.get(v.surahId)?.nameTranslit ?? `Surah ${v.surahId}`,
          pageNumber: v.pageNumber,
          textUthmani: v.textUthmani,
          translationEn: v.translationEn,
        })),
      });
    }

    // Exact surah number lookup
    if (isSurahNum) {
      const sid = Number(q);
      const opening =
        sid >= 1 && sid <= 114
          ? await db
              .select()
              .from(verses)
              .where(and(eq(verses.surahId, sid), lte(verses.ayahNumber, 5)))
              .orderBy(asc(verses.ayahNumber))
          : [];
      return NextResponse.json({
        surahs: matchedSurahs,
        roots: [],
        totalVerses: opening.length,
        hasMore: false,
        verses: opening.map((v) => ({
          verseKey: v.verseKey,
          surahId: v.surahId,
          surahName: surahMap.get(v.surahId)?.nameTranslit ?? `Surah ${v.surahId}`,
          pageNumber: v.pageNumber,
          textUthmani: v.textUthmani,
          translationEn: v.translationEn,
        })),
      });
    }

    // Fast indexed lookup in dedicated `roots` table (Fix #8)
    let matchedRoots: Array<{
      rootArabic: string;
      rootLatin: string;
      rootMeaning: string;
      rootFrequency: number;
      sampleWord: string;
      sampleVerseKey: string;
      matchingVerseKeys: string[];
      localMatches: number;
    }> = [];

    if ((hasArabic && qNormAr.length >= 2) || (!hasArabic && qLower.length >= 3)) {
      const spacedAr = hasArabic ? formatArabicRootQuery(q) : "";
      const compactLat = !hasArabic ? normalizeLatinRoot(q) : "";
      const rootCond = hasArabic
        ? or(
            eq(roots.rootArabic, spacedAr),
            ilike(roots.rootArabic, `%${spacedAr}%`)
          )
        : or(
            ilike(roots.rootLatin, `%${compactLat.split("").join("%")}%`),
            ilike(roots.rootMeaning, `%${qLower}%`)
          );
      const rRows = await db
        .select()
        .from(roots)
        .where(rootCond)
        .orderBy(desc(roots.frequency))
        .limit(8);

      // Prefer exact Latin root match when user types e.g. "r-h-m" or "sbr"
      const filtered = !hasArabic
        ? rRows.filter(
            (r) =>
              normalizeLatinRoot(r.rootLatin) === compactLat ||
              r.rootMeaning.toLowerCase().includes(qLower)
          )
        : rRows;

      matchedRoots = filtered.slice(0, 6).map((r) => ({
        rootArabic: r.rootArabic,
        rootLatin: r.rootLatin,
        rootMeaning: r.rootMeaning,
        rootFrequency: r.frequency,
        sampleWord: r.sampleWord,
        sampleVerseKey: r.sampleVerseKey,
        matchingVerseKeys: r.sampleKeys ?? [],
        localMatches: r.verseCount,
      }));
    }

    // Build filtered SQL conditions for full-Quran verse search
    const conds = [];
    if (hasArabic) {
      conds.push(ilike(verses.textClean, `%${qNormAr}%`));
    } else {
      conds.push(
        or(
          ilike(verses.translationEn, `%${q}%`),
          ilike(verses.transliteration, `%${q}%`)
        )
      );
    }
    if (juzFilter > 0) conds.push(eq(verses.juz, juzFilter));
    if (surahFilter > 0) conds.push(eq(verses.surahId, surahFilter));
    if (placeFilter) {
      const placeIds = allSurahs
        .filter((s) => s.revelationPlace === placeFilter)
        .map((s) => s.id);
      if (placeIds.length > 0) conds.push(inArray(verses.surahId, placeIds));
    }

    const whereClause = conds.length === 1 ? conds[0] : and(...conds);
    const [verseRows, [{ total }]] = await Promise.all([
      db
        .select()
        .from(verses)
        .where(whereClause)
        .orderBy(asc(verses.surahId), asc(verses.ayahNumber))
        .limit(limit)
        .offset(offset),
      db
        .select({ total: sql<number>`count(*)::int` })
        .from(verses)
        .where(whereClause),
    ]);

    let finalVerses = verseRows;
    let totalCount = total;
    if (offset === 0 && finalVerses.length < 4 && matchedRoots.length > 0) {
      const rootKeys = matchedRoots
        .flatMap((r) => r.matchingVerseKeys)
        .filter((k) => !finalVerses.some((v) => v.verseKey === k))
        .slice(0, 12);
      if (rootKeys.length > 0) {
        const extra = await db
          .select()
          .from(verses)
          .where(inArray(verses.verseKey, rootKeys))
          .orderBy(asc(verses.surahId), asc(verses.ayahNumber));
        finalVerses = [...finalVerses, ...extra];
        totalCount = Math.max(totalCount, finalVerses.length);
      }
    }

    return NextResponse.json({
      surahs: matchedSurahs,
      roots: matchedRoots,
      totalVerses: totalCount,
      hasMore: offset + limit < total,
      verses: finalVerses.map((v) => ({
        verseKey: v.verseKey,
        surahId: v.surahId,
        surahName: surahMap.get(v.surahId)?.nameTranslit ?? `Surah ${v.surahId}`,
        pageNumber: v.pageNumber,
        textUthmani: v.textUthmani,
        translationEn: v.translationEn,
      })),
    });
  } catch (err) {
    console.error("GET /api/search error:", err);
    return NextResponse.json({ error: "Search failed" }, { status: 500 });
  }
}

function desc(col: typeof roots.frequency) {
  return sql`${col} DESC`;
}
