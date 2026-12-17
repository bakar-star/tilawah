import { NextResponse } from "next/server";
import { asc } from "drizzle-orm";
import { db } from "@/db";
import { surahs, verses } from "@/db/schema";

export const dynamic = "force-dynamic";

/**
 * Lightweight full-Quran text bundle for one-tap offline download (Feature #38).
 * Returns all 114 surahs + all 6,236 verses (Arabic Uthmani, IndoPak, Warsh,
 * Tajweed markup, Sahih translation, transliteration, page/juz/line/sajdah/hizb).
 */
export async function GET() {
  try {
    const [allSurahs, allVerses] = await Promise.all([
      db.select().from(surahs).orderBy(asc(surahs.id)),
      db
        .select({
          verseKey: verses.verseKey,
          surahId: verses.surahId,
          ayahNumber: verses.ayahNumber,
          juz: verses.juz,
          pageNumber: verses.pageNumber,
          lineStart: verses.lineStart,
          lineEnd: verses.lineEnd,
          textUthmani: verses.textUthmani,
          textIndopak: verses.textIndopak,
          textWarsh: verses.textWarsh,
          tajweedText: verses.tajweedText,
          translationEn: verses.translationEn,
          transliteration: verses.transliteration,
          hizbQuarter: verses.hizbQuarter,
          ruku: verses.ruku,
          sajdah: verses.sajdah,
        })
        .from(verses)
        .orderBy(asc(verses.surahId), asc(verses.ayahNumber)),
    ]);

    return NextResponse.json(
      { surahs: allSurahs, verses: allVerses, cachedAt: new Date().toISOString() },
      { headers: { "Cache-Control": "public, max-age=86400" } }
    );
  } catch (err) {
    console.error("GET /api/offline-bundle error:", err);
    return NextResponse.json({ error: "Bundle failed" }, { status: 500 });
  }
}
