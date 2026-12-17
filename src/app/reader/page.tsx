import type { Metadata } from "next";
import {
  getAllSurahs,
  getAvailablePages,
  getBookmarks,
  getMistakeMarkers,
  getPageWithVerses,
  getPreferences,
  getSurahWithVerses,
  getUserNotes,
  getVocabItems,
} from "@/lib/queries";
import type { EchoMultiplier, ReadingMode } from "@/lib/types";
import { ReaderClient } from "@/components/reader/ReaderClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Reader — Full Quran",
};

export default async function ReaderPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const pick = (k: string) => {
    const v = sp[k];
    return Array.isArray(v) ? v[0] : v;
  };

  const [allSurahs, availablePages, prefs, bookmarks, vocab, notes, mistakes] =
    await Promise.all([
      getAllSurahs(),
      getAvailablePages(),
      getPreferences(),
      getBookmarks(),
      getVocabItems(),
      getUserNotes(),
      getMistakeMarkers(),
    ]);

  const requestedSurah = Number(pick("surah") ?? prefs.lastReadSurahId ?? 67);
  const requestedVerse = pick("verse") ?? null;
  const requestedMode = pick("mode");
  const mode: ReadingMode =
    requestedMode === "mushaf" || requestedMode === "study"
      ? requestedMode
      : pick("page")
      ? "mushaf"
      : requestedVerse || pick("from") || pick("autoplay") === "1"
      ? "study"
      : prefs.readingMode;

  const surahData =
    (await getSurahWithVerses(requestedSurah)) ??
    (await getSurahWithVerses(67)) ??
    (await getSurahWithVerses(1));

  if (!surahData) {
    return (
      <div className="max-w-xl mx-auto py-24 px-6 text-center space-y-2">
        <h1 className="font-serif text-2xl font-semibold">Library is empty</h1>
        <p className="text-sm text-ink-muted">Run the seed script to populate the Quran.</p>
      </div>
    );
  }

  const targetVerseObj = requestedVerse
    ? surahData.verses.find((v) => v.verseKey === requestedVerse)
    : undefined;

  const requestedPage = Number(
    pick("page") ??
      (mode === "mushaf"
        ? targetVerseObj?.pageNumber ?? surahData.verses[0]?.pageNumber ?? 1
        : 0)
  );

  const initialPageBundle =
    mode === "mushaf" && requestedPage >= 1 && requestedPage <= 604
      ? await getPageWithVerses(requestedPage)
      : null;

  let activeSurahData = surahData;
  if (
    initialPageBundle &&
    !initialPageBundle.verses.some((v) => v.surahId === surahData.surah.id)
  ) {
    const pageSurahId = initialPageBundle.surahs[0]?.id;
    if (pageSurahId) {
      activeSurahData = (await getSurahWithVerses(pageSurahId)) ?? surahData;
    }
  }

  const from = pick("from");
  const to = pick("to");
  const vrep = Number(pick("vrep"));
  const brep = Number(pick("brep"));
  const echoRaw = pick("echo");
  const echo: EchoMultiplier | undefined =
    echoRaw === "1.5" ? 1.5 : echoRaw === "1" ? 1 : echoRaw === "0" ? 0 : undefined;

  const looperPreset = from
    ? {
        from,
        to,
        verseRepeat: vrep >= 1 && vrep <= 10 ? vrep : undefined,
        blockRepeat: brep >= 1 && brep <= 10 ? brep : undefined,
        echo,
      }
    : undefined;

  const readerKey = `${activeSurahData.surah.id}-${initialPageBundle?.pageNumber ?? "s"}-${requestedVerse ?? ""}-${from ?? ""}-${pick("autoplay") ?? ""}`;

  return (
    <ReaderClient
      key={readerKey}
      allSurahs={allSurahs}
      availablePages={availablePages}
      initialSurah={activeSurahData.surah}
      initialVerses={activeSurahData.verses}
      initialPageBundle={initialPageBundle}
      initialMode={initialPageBundle ? "mushaf" : "study"}
      initialTargetVerse={requestedVerse}
      shouldResumeScroll={pick("resume") === "1"}
      autoPlaySurah={pick("autoplay") === "1"}
      initialBookmarkedKeys={bookmarks.map((b) => b.verseKey)}
      initialSavedRoots={vocab.map((v) => v.rootArabic)}
      initialNotes={notes.map((n) => ({ verseKey: n.verseKey, note: n.note }))}
      initialMistakes={mistakes}
      looperPreset={looperPreset}
    />
  );
}
