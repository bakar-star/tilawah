"use client";

import { useEffect, useState } from "react";
import { PageError, PageLoading } from "@/components/PageStatus";
import { HomeClient } from "@/components/HomeClient";
import type { LastReadSummary } from "@/components/home/types";
import { buildRevisionQueue } from "@/lib/revision-queue";
import type { ReadingLogDTO } from "@/lib/types";
import { localDateKey } from "@/lib/local-date";
import { getLocalHifzRanges, getLocalLog, getLocalMistakes, getLocalPreferences, loadSurahData } from "@/lib/static-api";

export default function StaticHomePage() {
  const [data, setData] = useState<{ lastRead: LastReadSummary | null; revisionCount: number; log: ReadingLogDTO[] } | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      const preferences = getLocalPreferences();
      const verseKey = preferences.lastReadVerseKey;
      const surahId = Number(verseKey.split(":")[0]);
      const surahData = verseKey && surahId ? await loadSurahData(surahId) : null;
      const verse = surahData?.verses.find((item) => item.verseKey === verseKey);
      const lastRead = surahData && verse ? {
        verseKey: verse.verseKey,
        surahId: surahData.surah.id,
        surahName: surahData.surah.nameTranslit,
        surahArabic: surahData.surah.nameArabic,
        pageNumber: verse.pageNumber,
        lastReadAt: preferences.lastReadAt,
        mode: preferences.readingMode === "mushaf" ? "mushaf" as const : "study" as const,
      } : null;
      const ranges = await getLocalHifzRanges();
      const revisionCount = buildRevisionQueue(ranges, getLocalMistakes(), localDateKey()).dueTotal;
      if (active) setData({ lastRead, revisionCount, log: getLocalLog() });
    })().catch(() => {
      if (active) setError(true);
    });
    return () => {
      active = false;
    };
  }, []);

  if (error) return <PageError subject="your home" />;
  if (!data) return <PageLoading label="Opening Tilawah…" />;
  return <HomeClient lastRead={data.lastRead} revisionCount={data.revisionCount} log={data.log} />;
}
