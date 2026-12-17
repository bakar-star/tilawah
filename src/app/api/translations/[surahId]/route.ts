import { NextRequest, NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { translationsCache, verses } from "@/db/schema";
import { TRANSLATION_EDITIONS } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ surahId: string }> }
) {
  try {
    const { surahId: raw } = await context.params;
    const surahId = Number(raw);
    if (!Number.isInteger(surahId) || surahId < 1 || surahId > 114) {
      return NextResponse.json({ error: "Invalid surah" }, { status: 400 });
    }
    const edition = req.nextUrl.searchParams.get("edition") ?? "sahih";
    const meta = TRANSLATION_EDITIONS.find((e) => e.id === edition);
    if (!meta) {
      return NextResponse.json({ error: "Unknown translation edition" }, { status: 400 });
    }

    if (edition === "sahih") {
      const rows = await db
        .select({ verseKey: verses.verseKey, translationEn: verses.translationEn })
        .from(verses)
        .where(eq(verses.surahId, surahId));
      const map: Record<string, string> = {};
      for (const r of rows) map[r.verseKey] = r.translationEn;
      return NextResponse.json({ edition, surahId, verses: map });
    }

    // Check PostgreSQL cache
    const [cached] = await db
      .select()
      .from(translationsCache)
      .where(
        and(
          eq(translationsCache.edition, edition),
          eq(translationsCache.surahId, surahId)
        )
      );
    if (cached && Object.keys(cached.versesMap).length > 0) {
      return NextResponse.json({ edition, surahId, verses: cached.versesMap });
    }

    // Fetch from fawazahmed0/quran-api CDN & cache in Postgres
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 7000);
    const res = await fetch(
      `https://cdn.jsdelivr.net/gh/fawazahmed0/quran-api@1/editions/${meta.cdn}/${surahId}.json`,
      { signal: controller.signal }
    );
    clearTimeout(timer);
    if (!res.ok) {
      return NextResponse.json(
        { error: "Translation currently unavailable" },
        { status: 502 }
      );
    }
    const data = (await res.json()) as {
      chapter?: Array<{ chapter: number; verse: number; text: string }>;
    };
    const map: Record<string, string> = {};
    for (const item of data.chapter ?? []) {
      map[`${item.chapter}:${item.verse}`] = (item.text ?? "").trim();
    }

    if (Object.keys(map).length > 0) {
      await db
        .insert(translationsCache)
        .values({ edition, surahId, versesMap: map, updatedAt: new Date() })
        .onConflictDoUpdate({
          target: [translationsCache.edition, translationsCache.surahId],
          set: { versesMap: map, updatedAt: new Date() },
        });
    }

    return NextResponse.json({ edition, surahId, verses: map });
  } catch (err) {
    console.error("GET /api/translations error:", err);
    return NextResponse.json({ error: "Failed to load translation" }, { status: 500 });
  }
}
