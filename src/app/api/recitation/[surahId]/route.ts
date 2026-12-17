import { NextRequest, NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { recitationCache, type VerseTimestamp } from "@/db/schema";
import { getReciter, getSurahAudioUrl } from "@/lib/types";

export const dynamic = "force-dynamic";

type Segment = [number, number, number];

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ surahId: string }> }
) {
  try {
    const { surahId: raw } = await context.params;
    const surahId = Number(raw);
    if (!Number.isInteger(surahId) || surahId < 1 || surahId > 114) {
      return NextResponse.json({ error: "Invalid surah id" }, { status: 400 });
    }

    const reciterId = req.nextUrl.searchParams.get("reciter") ?? "Alafasy_128kbps";
    const reciter = getReciter(reciterId);
    const defaultAudioUrl = getSurahAudioUrl(surahId, reciter.id);

    // Reciters without a Quran.com timestamp feed play as continuous ayah audio
    if (!reciter.qdcId) {
      return NextResponse.json({
        surahId,
        reciterId: reciter.id,
        reciterName: reciter.name,
        audioUrl: defaultAudioUrl,
        timestamps: [] as VerseTimestamp[],
        hasTimestamps: false,
      });
    }

    const [cached] = await db
      .select()
      .from(recitationCache)
      .where(
        and(
          eq(recitationCache.reciterId, reciter.id),
          eq(recitationCache.surahId, surahId)
        )
      );

    // Entries cached before word-level segments existed are refreshed
    if (
      cached &&
      cached.timestamps.length > 0 &&
      cached.timestamps[0].segments !== undefined
    ) {
      return NextResponse.json({
        surahId,
        reciterId: reciter.id,
        reciterName: reciter.name,
        audioUrl: cached.audioUrl || defaultAudioUrl,
        timestamps: cached.timestamps,
        hasTimestamps: true,
      });
    }

    let audioUrl = defaultAudioUrl;
    let timestamps: VerseTimestamp[] = [];
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 6000);
      const res = await fetch(
        `https://api.quran.com/api/v4/chapter_recitations/${reciter.qdcId}/${surahId}?segments=true`,
        { signal: controller.signal }
      );
      clearTimeout(timer);
      if (res.ok) {
        const data = (await res.json()) as {
          audio_file?: {
            audio_url?: string;
            timestamps?: Array<{
              verse_key: string;
              timestamp_from: number;
              timestamp_to: number;
              segments?: number[][];
            }>;
          };
        };
        if (data.audio_file?.audio_url) {
          audioUrl = data.audio_file.audio_url;
        }
        if (Array.isArray(data.audio_file?.timestamps)) {
          timestamps = data.audio_file.timestamps.map((t) => ({
            verseKey: t.verse_key,
            fromMs: t.timestamp_from,
            toMs: t.timestamp_to,
            segments: (t.segments ?? []).map(
              (s) => [s[0], s[1], s[2]] as Segment
            ),
          }));
        }
        if (timestamps.length > 0) {
          await db
            .insert(recitationCache)
            .values({
              reciterId: reciter.id,
              surahId,
              audioUrl,
              timestamps,
              updatedAt: new Date(),
            })
            .onConflictDoUpdate({
              target: [recitationCache.reciterId, recitationCache.surahId],
              set: { audioUrl, timestamps, updatedAt: new Date() },
            });
        }
      }
    } catch {
      // Fall back to the direct full-Surah MP3 without sync data
    }

    return NextResponse.json({
      surahId,
      reciterId: reciter.id,
      reciterName: reciter.name,
      audioUrl,
      timestamps,
      hasTimestamps: timestamps.length > 0,
    });
  } catch (err) {
    console.error("GET /api/recitation/[surahId] error:", err);
    return NextResponse.json(
      { error: "Failed to load recitation" },
      { status: 500 }
    );
  }
}
