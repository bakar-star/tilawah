"use client";
import { useEffect, useState } from "react";
import { RootsExplorerClient } from "@/components/RootsExplorerClient";
import { loadMeta } from "@/lib/static-api";
import type { RootDTO } from "@/lib/types";
export default function StaticRootsPage() {
  const [data, setData] = useState<{ roots: RootDTO[]; total: number } | null>(null);
  useEffect(() => { loadMeta().then((m) => setData({ roots: m.roots.slice(0, 60), total: m.roots.length })); }, []);
  if (!data) return <div className="py-28 text-center text-sm text-ink-muted">Loading roots…</div>;
  return <RootsExplorerClient initialRoots={data.roots} initialTotal={data.total} />;
}
