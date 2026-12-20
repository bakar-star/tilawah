"use client";

import { useEffect, useState } from "react";
import { PageError, PageLoading } from "@/components/PageStatus";
import { DailyHubClient } from "@/components/daily/DailyHubClient";
import { getLocalWirds, loadMeta } from "@/lib/static-api";
import type { MoodPathwayDTO, WirdDTO } from "@/lib/types";

export default function DailyPage() {
  const [data, setData] = useState<{ moods: MoodPathwayDTO[]; wirds: WirdDTO[] } | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let active = true;
    loadMeta()
      .then((meta) => {
        if (active) setData({ moods: meta.moods, wirds: getLocalWirds() });
      })
      .catch(() => {
        if (active) setError(true);
      });
    return () => {
      active = false;
    };
  }, []);

  if (error) return <PageError subject="Daily" />;
  if (!data) return <PageLoading label="Opening your daily space…" />;
  return <DailyHubClient moods={data.moods} initialWirds={data.wirds} />;
}
