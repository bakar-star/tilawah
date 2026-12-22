"use client";
import { useEffect, useState } from "react";
import { PageError, PageLoading } from "@/components/PageStatus";
import { ReciteClient } from "@/components/recite/ReciteClient";
import { loadMeta } from "@/lib/static-api";
import type { RecitationSessionDTO, SurahDTO } from "@/lib/types";

export default function RecitePage() {
  const [data, setData] = useState<{ surahs: SurahDTO[]; sessions: RecitationSessionDTO[] } | null>(null);
  const [error, setError] = useState(false);
  useEffect(() => {
    let active = true;
    Promise.all([loadMeta(), fetch("/api/recitations").then((r) => r.json() as Promise<{ sessions: RecitationSessionDTO[] }>)])
      .then(([meta, h]) => { if (active) setData({ surahs: meta.surahs, sessions: h.sessions ?? [] }); })
      .catch(() => { if (active) setError(true); });
    return () => { active = false; };
  }, []);
  if (error) return <PageError subject="Recitation practice" />;
  if (!data) return <PageLoading label="Loading recitation practice…" />;
  return <ReciteClient {...data} />;
}
