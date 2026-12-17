"use client";
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { PageError, PageLoading } from "@/components/PageStatus";
import { ReaderClient } from "@/components/reader/ReaderClient";
import { getHydratedBookmarks, getLocalMistakes, getLocalNotes, getLocalPreferences, getLocalVocab, loadMeta, loadPageBundle, loadSurahData } from "@/lib/static-api";
import type { EchoMultiplier, ReadingMode } from "@/lib/types";

function ReaderLoader() {
  const sp = useSearchParams();
  const [props, setProps] = useState<Parameters<typeof ReaderClient>[0] | null>(null);
  const [error, setError] = useState(false);
  const keySig = sp.toString();

  useEffect(() => {
    let active = true;
    (async () => {
      const prefs = getLocalPreferences();
      const [meta, bookmarks] = await Promise.all([loadMeta(), getHydratedBookmarks()]);
      const reqSurah = Number(sp.get("surah") ?? prefs.lastReadSurahId ?? 67);
      const reqVerse = sp.get("verse");
      const reqMode = sp.get("mode");
      const mode: ReadingMode = reqMode === "mushaf" || reqMode === "study" ? reqMode : sp.get("page") ? "mushaf" : reqVerse || sp.get("from") || sp.get("autoplay") === "1" ? "study" : prefs.readingMode;
      const surahData = (await loadSurahData(reqSurah)) ?? (await loadSurahData(67));
      if (!surahData) throw new Error("Surah unavailable");
      const targetV = reqVerse ? surahData.verses.find((v) => v.verseKey === reqVerse) : undefined;
      const reqPage = Number(sp.get("page") ?? (mode === "mushaf" ? targetV?.pageNumber ?? surahData.verses[0]?.pageNumber ?? 1 : 0));
      const initialPageBundle = mode === "mushaf" && reqPage >= 1 && reqPage <= 604 ? await loadPageBundle(reqPage) : null;
      let activeSurah = surahData;
      if (initialPageBundle && !initialPageBundle.verses.some((v) => v.surahId === surahData.surah.id)) {
        const psid = initialPageBundle.surahs[0]?.id;
        if (psid) activeSurah = (await loadSurahData(psid)) ?? surahData;
      }
      const from = sp.get("from");
      const echoRaw = sp.get("echo");
      const echo: EchoMultiplier | undefined = echoRaw === "1.5" ? 1.5 : echoRaw === "1" ? 1 : echoRaw === "0" ? 0 : undefined;
      const looperPreset = from ? { from, to: sp.get("to") ?? undefined, verseRepeat: Number(sp.get("vrep")) || undefined, blockRepeat: Number(sp.get("brep")) || undefined, echo } : undefined;
      if (!active) return;
      setProps({
        allSurahs: meta.surahs,
        availablePages: meta.pages,
        initialSurah: activeSurah.surah,
        initialVerses: activeSurah.verses,
        initialPageBundle,
        initialMode: initialPageBundle ? "mushaf" : "study",
        initialTargetVerse: reqVerse,
        shouldResumeScroll: sp.get("resume") === "1",
        autoPlaySurah: sp.get("autoplay") === "1",
        initialBookmarkedKeys: bookmarks.map((b) => b.verseKey),
        initialSavedRoots: getLocalVocab().map((v) => v.rootArabic),
        initialNotes: getLocalNotes().map((n) => ({ verseKey: n.verseKey, note: n.note })),
        initialMistakes: getLocalMistakes(),
        looperPreset,
      });
    })().catch(() => { if (active) setError(true); });
    return () => { active = false; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [keySig]);

  if (error) return <PageError subject="the reader" />;
  if (!props) return <PageLoading label="Opening Reader…" />;
  return <ReaderClient key={keySig || "default"} {...props} />;
}

export default function StaticReaderPage() {
  return <Suspense fallback={<PageLoading label="Opening Reader…" />}><ReaderLoader /></Suspense>;
}
