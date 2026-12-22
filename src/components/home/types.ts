export interface LastReadSummary {
  verseKey: string;
  surahId: number;
  surahName: string;
  surahArabic: string;
  pageNumber: number;
  lastReadAt: string;
  mode?: "study" | "mushaf";
}
