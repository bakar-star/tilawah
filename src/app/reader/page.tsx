"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { PageError, PageLoading } from "@/components/PageStatus";
import { ReaderClient } from "@/components/reader/ReaderClient";
import { getHydratedBookmarks, getLocalMistakes, getLocalNotes, getLocalPreferences, getLocalVocab, loadMeta, loadPageBundle, loadSurahData } from "@/lib/static-api";
import { consumeReaderUrlUpdate } from "@/lib/reader-url";
import type { EchoMultiplier, ReadingMode } from "@/lib/types";

function ReaderLoader() {
  const sp = useSearchParams();
  const [props, setProps] = useState<Parameters<typeof ReaderClient>[0] | null>(null);
  const [instanceKey, setInstanceKey] = useState(0);
  const [error, setError] = useState(false);
  const hasLoadedRef = useRef(false);
  const keySig = sp.toString();

  useEffect(() => {
    const location = `${window.location.pathname}${window.location.search}`;
    const isInternalUpdate = consumeReaderUrlUpdate(location);
    if (isInternalUpdate && hasLoadedRef.current) return;

    let active = true;
    setError(false);
    const params = new URLSearchParams(keySig);
    (async () => {
      const prefs = getLocalPreferences();
      const [meta, bookmarks] = await Promise.all([loadMeta(), getHydratedBookmarks()]);
      const reqSurah = Number(params.get("surah") ?? prefs.lastReadSurahId ?? 67);
      const reqVerse = params.get("verse");
      const reqMode = params.get("mode");
      const mode: ReadingMode = reqMode === "mushaf" || reqMode === "study" ? reqMode : params.get("page") ? "mushaf" : reqVerse || params.get("from") || params.get("autoplay") === "1" ? "study" : prefs.readingMode;
      const surahData = (await loadSurahData(reqSurah)) ?? (await loadSurahData(67));
      if (!surahData) throw new Error("Surah unavailable");
      const targetV = reqVerse ? surahData.verses.find((v) => v.verseKey === reqVerse) : undefined;
      const reqPage = Number(params.get("page") ?? (mode === "mushaf" ? targetV?.pageNumber ?? surahData.verses[0]?.pageNumber ?? 1 : 0));
      const initialPageBundle = mode === "mushaf" && reqPage >= 1 && reqPage <= 604 ? await loadPageBundle(reqPage) : null;
      let activeSurah = surahData;
      if (initialPageBundle && !initialPageBundle.verses.some((v) => v.surahId === surahData.surah.id)) {
        const psid = initialPageBundle.surahs[0]?.id;
        if (psid) activeSurah = (await loadSurahData(psid)) ?? surahData;
      }
      const from = params.get("from");
      const echoRaw = params.get("echo");
      const echo: EchoMultiplier | undefined = echoRaw === "1.5" ? 1.5 : echoRaw === "1" ? 1 : echoRaw === "0" ? 0 : undefined;
      const looperPreset = from ? { from, to: params.get("to") ?? undefined, verseRepeat: Number(params.get("vrep")) || undefined, blockRepeat: Number(params.get("brep")) || undefined, echo } : undefined;
      if (!active) return;
      hasLoadedRef.current = true;
      setProps({
        allSurahs: meta.surahs,
        availablePages: meta.pages,
        initialSurah: activeSurah.surah,
        initialVerses: activeSurah.verses,
        initialPageBundle,
        initialMode: initialPageBundle ? "mushaf" : "study",
        initialTargetVerse: reqVerse,
        shouldResumeScroll: params.get("resume") === "1",
        autoPlaySurah: params.get("autoplay") === "1",
        initialBookmarkedKeys: bookmarks.map((b) => b.verseKey),
        initialSavedRoots: getLocalVocab().map((v) => v.rootArabic),
        initialNotes: getLocalNotes().map((n) => ({ verseKey: n.verseKey, note: n.note })),
        initialMistakes: getLocalMistakes(),
        looperPreset,
      });
      setInstanceKey((current) => current + 1);
    })().catch(() => { if (active) setError(true); });
    return () => { active = false; };
  }, [keySig]);

  if (error && !props) return <PageError subject="the reader" />;
  if (!props) return <PageLoading label="Opening Reader…" />;
  return <ReaderClient key={instanceKey} {...props} />;
}

export default function StaticReaderPage() {
  return <Suspense fallback={<PageLoading label="Opening Reader…" />}><ReaderLoader /></Suspense>;
}
