import { NextRequest, NextResponse } from "next/server";
import { eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { moodPathways, verses } from "@/db/schema";
import { getAllSurahs, getMoodPathways } from "@/lib/queries";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const slug = req.nextUrl.searchParams.get("slug");
    if (!slug) {
      const moods = await getMoodPathways();
      return NextResponse.json({ moods });
    }

    const [mood] = await db
      .select()
      .from(moodPathways)
      .where(eq(moodPathways.slug, slug));
    if (!mood) {
      return NextResponse.json({ error: "Pathway not found" }, { status: 404 });
    }

    const [verseRows, allSurahs] = await Promise.all([
      mood.verseKeys.length > 0
        ? db.select().from(verses).where(inArray(verses.verseKey, mood.verseKeys))
        : Promise.resolve([]),
      getAllSurahs(),
    ]);
    const vMap = new Map(verseRows.map((v) => [v.verseKey, v]));
    const sMap = new Map(allSurahs.map((s) => [s.id, s]));

    const ordered = mood.verseKeys
      .map((k) => vMap.get(k))
      .filter((v): v is NonNullable<typeof v> => Boolean(v))
      .map((v) => ({
        verseKey: v.verseKey,
        surahId: v.surahId,
        surahName: sMap.get(v.surahId)?.nameTranslit ?? `Surah ${v.surahId}`,
        pageNumber: v.pageNumber,
        textUthmani: v.textUthmani,
        textIndopak: v.textIndopak,
        translationEn: v.translationEn,
        tafsirAsSadi: v.tafsirAsSadi,
      }));

    return NextResponse.json({ mood, verses: ordered });
  } catch (err) {
    console.error("GET /api/moods error:", err);
    return NextResponse.json({ error: "Failed to load pathways" }, { status: 500 });
  }
}
