"use client";
import { PageError, PageLoading } from "@/components/PageStatus";
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { LibraryClient } from "@/components/LibraryClient";
import { getHydratedBookmarks, getHydratedNotes, getHydratedThreads, getLocalLog, getLocalVocab, loadMeta } from "@/lib/static-api";

function LibraryLoader() {
  const sp = useSearchParams();
  const rawTab = sp.get("tab");
  const tab = rawTab === "vocab" || rawTab === "bookmarks" || rawTab === "notes" || rawTab === "offline" || rawTab === "backup" ? rawTab : "threads";
  const [props, setProps] = useState<Parameters<typeof LibraryClient>[0] | null>(null);
  const [error, setError] = useState(false);
  useEffect(() => {
    let active = true;
    Promise.all([loadMeta(), getHydratedThreads(), getHydratedBookmarks(), getHydratedNotes()]).then(([meta, threads, bookmarks, notes]) => {
      if (active) setProps({ initialTab: tab, initialThreads: threads, initialVocab: getLocalVocab(), initialBookmarks: bookmarks, initialNotes: notes, initialLog: getLocalLog(), surahs: meta.surahs });
    }).catch(() => { if (active) setError(true); });
    return () => { active = false; };
  }, [tab]);
  if (error) return <PageError subject="the Library" />;
  if (!props) return <PageLoading label="Loading Library…" />;
  return <LibraryClient key={tab} {...props} />;
}
export default function StaticLibraryPage() {
  return <Suspense fallback={<PageLoading label="Loading Library…" />}><LibraryLoader /></Suspense>;
}
