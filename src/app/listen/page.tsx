"use client";
import { PageError, PageLoading } from "@/components/PageStatus";
import { useEffect, useState } from "react";
import { ListenHubClient } from "@/components/ListenHubClient";
import { loadMeta } from "@/lib/static-api";
import type { SurahDTO } from "@/lib/types";
export default function StaticListenPage() {
  const [surahs, setSurahs] = useState<SurahDTO[] | null>(null);
  const [error, setError] = useState(false);
  useEffect(() => {
    let active = true;
    loadMeta().then((m) => { if (active) setSurahs(m.surahs); }).catch(() => { if (active) setError(true); });
    return () => { active = false; };
  }, []);
  if (error) return <PageError subject="reciters" />;
  if (!surahs) return <PageLoading label="Loading reciters…" />;
  return <ListenHubClient surahs={surahs} />;
}
