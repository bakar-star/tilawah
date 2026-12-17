import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { surahInfoCache, surahs } from "@/db/schema";

export const dynamic = "force-dynamic";

function stripHtml(html: string): string {
  return html
    .replace(/<\/(h\d|p|li)>/gi, "\n\n")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&amp;/g, "&")
    .replace(/&nbsp;/g, " ")
    .replace(/&#39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const surahId = Number(id);
    if (!Number.isInteger(surahId) || surahId < 1 || surahId > 114) {
      return NextResponse.json({ error: "Invalid surah" }, { status: 400 });
    }

    const [cached] = await db
      .select()
      .from(surahInfoCache)
      .where(eq(surahInfoCache.surahId, surahId));
    if (cached && cached.fullText) {
      return NextResponse.json(cached);
    }

    const [s] = await db.select().from(surahs).where(eq(surahs.id, surahId));
    let shortText = s?.summary ?? "";
    let fullText = s?.summary ?? "";
    let source = "Tilawah";

    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 5000);
      const res = await fetch(
        `https://api.quran.com/api/v4/chapters/${surahId}/info?language=en`,
        { signal: controller.signal }
      );
      clearTimeout(timer);
      if (res.ok) {
        const data = (await res.json()) as {
          chapter_info?: { short_text?: string; text?: string; source?: string };
        };
        if (data.chapter_info?.text) {
          shortText = data.chapter_info.short_text || shortText;
          fullText = stripHtml(data.chapter_info.text).slice(0, 6000);
          source = data.chapter_info.source || "Quran.com";
          await db
            .insert(surahInfoCache)
            .values({ surahId, shortText, fullText, source, updatedAt: new Date() })
            .onConflictDoUpdate({
              target: surahInfoCache.surahId,
              set: { shortText, fullText, source, updatedAt: new Date() },
            });
        }
      }
    } catch {
      // Fallback to Surah summary when offline
    }

    return NextResponse.json({ surahId, shortText, fullText, source });
  } catch (err) {
    console.error("GET /api/surahs/[id]/info error:", err);
    return NextResponse.json({ error: "Failed to load info" }, { status: 500 });
  }
}
