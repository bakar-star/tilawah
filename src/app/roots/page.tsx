"use client";
import { PageError, PageLoading } from "@/components/PageStatus";
import { useEffect, useState } from "react";
import { RootsExplorerClient } from "@/components/RootsExplorerClient";
import { loadMeta } from "@/lib/static-api";
import type { RootDTO } from "@/lib/types";
export default function StaticRootsPage() {
  const [data, setData] = useState<{ roots: RootDTO[]; total: number } | null>(null);
  const [error, setError] = useState(false);
  useEffect(() => {
    let active = true;
    loadMeta().then((m) => { if (active) setData({ roots: m.roots.slice(0, 60), total: m.roots.length }); }).catch(() => { if (active) setError(true); });
    return () => { active = false; };
  }, []);
  if (error) return <PageError subject="roots" />;
  if (!data) return <PageLoading label="Loading roots…" />;
  return <RootsExplorerClient initialRoots={data.roots} initialTotal={data.total} />;
}
