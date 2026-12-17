"use client";
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { HifzHubClient } from "@/components/HifzHubClient";
import { getAllLocalMutashabihat, getHydratedSalah, getLocalHifzRanges, getLocalKhatam, loadMeta } from "@/lib/static-api";

function HifzLoader() {
  const sp = useSearchParams();
  const rawTab = sp.get("tab");
  const tab = rawTab === "ranges" || rawTab === "mutashabihat" || rawTab === "khatam" ? rawTab : "salah";
  const [props, setProps] = useState<Parameters<typeof HifzHubClient>[0] | null>(null);
  useEffect(() => {
    Promise.all([loadMeta(), getHydratedSalah(), getLocalHifzRanges(), getAllLocalMutashabihat()]).then(([meta, slots, ranges, mut]) => {
      setProps({ initialTab: tab, surahs: meta.surahs, initialSlots: slots, initialRanges: ranges, mutashabihatList: mut, initialKhatam: getLocalKhatam() });
    });
  }, [tab]);
  if (!props) return <div className="py-28 text-center text-sm text-ink-muted">Loading Hifz Hub…</div>;
  return <HifzHubClient key={tab} {...props} />;
}
export default function StaticHifzPage() {
  return <Suspense fallback={null}><HifzLoader /></Suspense>;
}
