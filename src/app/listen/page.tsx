"use client";
import { useEffect, useState } from "react";
import { ListenHubClient } from "@/components/ListenHubClient";
import { loadMeta } from "@/lib/static-api";
import type { SurahDTO } from "@/lib/types";
export default function StaticListenPage() {
  const [surahs, setSurahs] = useState<SurahDTO[] | null>(null);
  useEffect(() => { loadMeta().then((m) => setSurahs(m.surahs)); }, []);
  if (!surahs) return <div className="py-28 text-center text-sm text-ink-muted">Loading reciters…</div>;
  return <ListenHubClient surahs={surahs} />;
}
