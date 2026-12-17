import {
  getAllMutashabihat,
  getAllSurahs,
  getAllThreads,
  getMoodPathways,
  getOfflinePacks,
  getPreferences,
  getSalahSlots,
  getVerseByKey,
  getVocabItems,
  getWirds,
} from "@/lib/queries";
import { HomeClient } from "@/components/HomeClient";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [
    prefs,
    slots,
    wirds,
    moods,
    surahs,
    mutList,
    vocab,
    threads,
    packs,
  ] = await Promise.all([
    getPreferences(),
    getSalahSlots(),
    getWirds(),
    getMoodPathways(),
    getAllSurahs(),
    getAllMutashabihat(),
    getVocabItems(),
    getAllThreads(),
    getOfflinePacks(),
  ]);

  const lastReadRow =
    (await getVerseByKey(prefs.lastReadVerseKey)) ??
    (await getVerseByKey("67:1"));

  const lastRead =
    lastReadRow && lastReadRow.surah
      ? {
          verseKey: lastReadRow.verse.verseKey,
          surahId: lastReadRow.surah.id,
          surahName: lastReadRow.surah.nameTranslit,
          surahArabic: lastReadRow.surah.nameArabic,
          surahEnglish: lastReadRow.surah.nameEnglish,
          pageNumber: lastReadRow.verse.pageNumber,
          juz: lastReadRow.verse.juz,
          textUthmani: lastReadRow.verse.textUthmani,
          textIndopak: lastReadRow.verse.textIndopak,
          translationEn: lastReadRow.verse.translationEn,
          lastReadAt: prefs.lastReadAt,
        }
      : null;

  return (
    <HomeClient
      lastRead={lastRead}
      initialSlots={slots}
      initialWirds={wirds}
      moods={moods}
      surahs={surahs}
      featuredMutashabihat={mutList[0] ?? null}
      stats={{
        vocabCount: vocab.length,
        threadCount: threads.length,
        offlineCount: packs.length,
        mutashabihatCount: mutList.length,
      }}
    />
  );
}
