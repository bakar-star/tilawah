"use client";
import { useEffect, useState } from "react";
import { PageError, PageLoading } from "@/components/PageStatus";
import { HomeClient } from "@/components/HomeClient";
import { getAllLocalMutashabihat, getHydratedSalah, getLocalPreferences, getLocalVocab, getLocalWirds, loadMeta, loadSurahData, getHydratedThreads } from "@/lib/static-api";
import type { MoodPathwayDTO, MutashabihatDTO, SalahSlotDTO, SurahDTO, WirdDTO } from "@/lib/types";

export default function StaticHomePage() {
  const [data, setData] = useState<{
    lastRead: Parameters<typeof HomeClient>[0]["lastRead"];
    slots: SalahSlotDTO[];
    wirds: WirdDTO[];
    moods: MoodPathwayDTO[];
    surahs: SurahDTO[];
    featuredMut: MutashabihatDTO | null;
    stats: Parameters<typeof HomeClient>[0]["stats"];
  } | null>(null);

  const [error, setError] = useState(false);
  useEffect(() => {
    let active = true;
    (async () => {
      const prefs = getLocalPreferences();
      const [meta, slots, mutList, threads] = await Promise.all([loadMeta(), getHydratedSalah(), getAllLocalMutashabihat(), getHydratedThreads()]);
      const targetKey = prefs.lastReadVerseKey;
      const targetSid = Number(targetKey.split(":")[0]);
      const sd = targetKey && prefs.lastReadAt && targetSid ? await loadSurahData(targetSid) : null;
      const v = sd?.verses.find((x) => x.verseKey === targetKey);
      const lastRead = sd && v ? {
        verseKey: v.verseKey, surahId: sd.surah.id, surahName: sd.surah.nameTranslit,
        surahArabic: sd.surah.nameArabic, surahEnglish: sd.surah.nameEnglish,
        pageNumber: v.pageNumber, juz: v.juz, textUthmani: v.textUthmani,
        textIndopak: v.textIndopak, translationEn: v.translationEn, lastReadAt: prefs.lastReadAt,
      } : null;
      if (!active) return;
      setData({
        lastRead, slots, wirds: getLocalWirds(), moods: meta.moods, surahs: meta.surahs,
        featuredMut: mutList[0] ?? null,
        stats: { vocabCount: getLocalVocab().length, threadCount: threads.length, offlineCount: 0, mutashabihatCount: mutList.length },
      });
    })().catch(() => { if (active) setError(true); });
    return () => { active = false; };
  }, []);

  if (error) return <PageError subject="your home" />;
  if (!data) return <PageLoading label="Opening Tilawah…" />;
  return <HomeClient lastRead={data.lastRead} initialSlots={data.slots} initialWirds={data.wirds} moods={data.moods} surahs={data.surahs} featuredMutashabihat={data.featuredMut} stats={data.stats} />;
}
