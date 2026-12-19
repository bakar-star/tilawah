"use client";
import { useEffect, useState } from "react";
import { PageError, PageLoading } from "@/components/PageStatus";
import { PracticeClient } from "@/components/PracticeClient";
import { getAllLocalMutashabihat, getLocalHifzRanges, getLocalKhatam, getLocalMistakes, loadMeta } from "@/lib/static-api";

export default function PracticePage() {
  const [props, setProps] = useState<Parameters<typeof PracticeClient>[0] | null>(null);
  const [error, setError] = useState(false);
  useEffect(() => {
    let active = true;
    Promise.all([loadMeta(), getAllLocalMutashabihat(), getLocalHifzRanges()])
      .then(([meta, mut, ranges]) => { if (active) setProps({ surahs: meta.surahs, mutashabihat: mut, mistakes: getLocalMistakes(), khatam: getLocalKhatam(), ranges }); })
      .catch(() => { if (active) setError(true); });
    return () => { active = false; };
  }, []);
  if (error) return <PageError subject="Practice" />;
  if (!props) return <PageLoading label="Loading Practice…" />;
  return <PracticeClient {...props} />;
}
