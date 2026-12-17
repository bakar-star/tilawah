"use client";
import { PageError, PageLoading } from "@/components/PageStatus";
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { HifzHubClient } from "@/components/HifzHubClient";
import { getAllLocalMutashabihat, getHydratedSalah, getLocalHifzRanges, getLocalKhatam, loadMeta } from "@/lib/static-api";

function HifzLoader() {
  const sp = useSearchParams();
  const rawTab = sp.get("tab");
  const tab = rawTab === "ranges" || rawTab === "mutashabihat" || rawTab === "khatam" ? rawTab : "salah";
  const [props, setProps] = useState<Parameters<typeof HifzHubClient>[0] | null>(null);
  const [error, setError] = useState(false);
  useEffect(() => {
    let active = true;
    Promise.all([loadMeta(), getHydratedSalah(), getLocalHifzRanges(), getAllLocalMutashabihat()]).then(([meta, slots, ranges, mut]) => {
      if (active) setProps({ initialTab: tab, surahs: meta.surahs, initialSlots: slots, initialRanges: ranges, mutashabihatList: mut, initialKhatam: getLocalKhatam() });
    }).catch(() => { if (active) setError(true); });
    return () => { active = false; };
  }, [tab]);
  if (error) return <PageError subject="the Hifz Hub" />;
  if (!props) return <PageLoading label="Loading Hifz Hub…" />;
  return <HifzHubClient key={tab} {...props} />;
}
export default function StaticHifzPage() {
  return <Suspense fallback={<PageLoading label="Loading Hifz Hub…" />}><HifzLoader /></Suspense>;
}
