import { NextRequest, NextResponse } from "next/server";
import { asc, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { roots, surahs, verses, verseWords } from "@/db/schema";

export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ root: string }> }
) {
  try {
    const { root } = await context.params;
    const decoded = decodeURIComponent(root).trim();
    const spaced = decoded.replace(/\s+/g, "").split("").join(" ");
    const limit = Math.min(60, Math.max(10, Number(req.nextUrl.searchParams.get("limit") ?? 30)));
    const offset = Math.max(0, Number(req.nextUrl.searchParams.get("offset") ?? 0));

    const [rootRow] = await db
      .select()
      .from(roots)
      .where(eq(roots.rootArabic, spaced));
    if (!rootRow) {
      return NextResponse.json({ error: "Root not found" }, { status: 404 });
    }

    const occRows = await db
      .select({
        verseKey: verseWords.verseKey,
        textUthmani: verseWords.textUthmani,
        meaningEn: verseWords.meaningEn,
        lemma: verseWords.lemma,
        pos: verseWords.pos,
      })
      .from(verseWords)
      .where(eq(verseWords.rootArabic, spaced))
      .orderBy(asc(verseWords.id));

    const byVerse = new Map<string, string[]>();
    for (const r of occRows) {
      const list = byVerse.get(r.verseKey) ?? [];
      list.push(r.textUthmani);
      byVerse.set(r.verseKey, list);
    }

    const allKeys = Array.from(byVerse.keys());
    const sliceKeys = allKeys.slice(offset, offset + limit);
    const [vRows, sRows] = await Promise.all([
      sliceKeys.length > 0
        ? db.select().from(verses).where(inArray(verses.verseKey, sliceKeys)).orderBy(asc(verses.surahId), asc(verses.ayahNumber))
        : Promise.resolve([]),
      db.select({ id: surahs.id, nameTranslit: surahs.nameTranslit }).from(surahs),
    ]);
    const sMap = new Map(sRows.map((s) => [s.id, s.nameTranslit]));

    return NextResponse.json({
      root: rootRow,
      totalVerses: allKeys.length,
      hasMore: offset + limit < allKeys.length,
      verses: vRows.map((v) => ({
        verseKey: v.verseKey,
        surahId: v.surahId,
        surahName: sMap.get(v.surahId) ?? `Surah ${v.surahId}`,
        pageNumber: v.pageNumber,
        textUthmani: v.textUthmani,
        translationEn: v.translationEn,
        matchedWords: byVerse.get(v.verseKey) ?? [],
      })),
    });
  } catch (err) {
    console.error("GET /api/roots/[root] error:", err);
    return NextResponse.json({ error: "Failed to load root verses" }, { status: 500 });
  }
}
