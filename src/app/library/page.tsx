"use client";
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { LibraryClient } from "@/components/LibraryClient";
import { getHydratedBookmarks, getHydratedThreads, getLocalLog, getLocalVocab, loadMeta } from "@/lib/static-api";

function LibraryLoader() {
  const sp = useSearchParams();
  const rawTab = sp.get("tab");
  const tab = rawTab === "vocab" || rawTab === "bookmarks" || rawTab === "offline" || rawTab === "backup" ? rawTab : "threads";
  const [props, setProps] = useState<Parameters<typeof LibraryClient>[0] | null>(null);
  useEffect(() => {
    Promise.all([loadMeta(), getHydratedThreads(), getHydratedBookmarks()]).then(([meta, threads, bookmarks]) => {
      setProps({ initialTab: tab, initialThreads: threads, initialVocab: getLocalVocab(), initialBookmarks: bookmarks, initialLog: getLocalLog(), surahs: meta.surahs });
    });
  }, [tab]);
  if (!props) return <div className="py-28 text-center text-sm text-ink-muted">Loading Library…</div>;
  return <LibraryClient key={tab} {...props} />;
}
export default function StaticLibraryPage() {
  return <Suspense fallback={null}><LibraryLoader /></Suspense>;
}
