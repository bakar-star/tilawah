import type { Metadata } from "next";
import {
  getAllSurahs,
  getAllThreads,
  getBookmarks,
  getReadingLog,
  getVocabItems,
} from "@/lib/queries";
import { LibraryClient } from "@/components/LibraryClient";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Library — Threads, Roots & Offline" };

export default async function LibraryPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const rawTab = Array.isArray(sp.tab) ? sp.tab[0] : sp.tab;
  const initialTab =
    rawTab === "vocab" || rawTab === "bookmarks" || rawTab === "offline" || rawTab === "backup"
      ? rawTab
      : "threads";

  const [threads, vocab, bookmarks, log, surahs] = await Promise.all([
    getAllThreads(),
    getVocabItems(),
    getBookmarks(),
    getReadingLog(),
    getAllSurahs(),
  ]);

  return (
    <LibraryClient
      key={initialTab}
      initialTab={initialTab}
      initialThreads={threads}
      initialVocab={vocab}
      initialBookmarks={bookmarks}
      initialLog={log}
      surahs={surahs}
    />
  );
}
