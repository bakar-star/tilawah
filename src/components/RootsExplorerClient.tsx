"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Loader2, Search, Sparkles } from "lucide-react";
import type { RootDTO } from "@/lib/types";
import { SectionBackLink } from "./SectionBackLink";

export function RootsExplorerClient({
  initialRoots,
  initialTotal,
}: {
  initialRoots: RootDTO[];
  initialTotal: number;
}) {
  const [roots, setRoots] = useState<RootDTO[]>(initialRoots);
  const [total, setTotal] = useState(initialTotal);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const t = window.setTimeout(async () => {
      setLoading(true);
      try {
        const res = await fetch(`/api/roots?q=${encodeURIComponent(query.trim())}&limit=60`);
        if (res.ok) {
          const d = (await res.json()) as { roots: RootDTO[]; total: number };
          setRoots(d.roots);
          setTotal(d.total);
        }
      } finally {
        setLoading(false);
      }
    }, 180);
    return () => window.clearTimeout(t);
  }, [query]);

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-6 sm:pt-8 space-y-6">
      <SectionBackLink href="/read" label="Read" />
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl font-semibold text-ink flex items-center gap-2.5">
            <Sparkles className="w-7 h-7 text-gold" />
            Quranic Roots &amp; Morphology
          </h1>
          <p className="text-sm text-ink-muted mt-1">
            Explore all {total.toLocaleString()} Arabic roots across 50,268 rooted words. Tap any root to see every verse where it appears.
          </p>
        </div>

        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-ink-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search root (رحم, r-h-m, mercy)…"
            className="w-full pl-9 pr-3 py-2.5 rounded-full border border-line bg-surface text-xs sm:text-sm text-ink focus:outline-none focus:border-accent"
          />
        </div>
      </div>

      {loading ? (
        <div className="py-16 flex justify-center text-ink-muted gap-2 text-sm">
          <Loader2 className="w-4 h-4 animate-spin text-accent" /> Searching roots…
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {roots.map((r) => (
            <Link
              key={r.rootArabic}
              href={`/roots/detail/?root=${encodeURIComponent(r.rootArabic.replace(/\s+/g, ""))}`}
              className="group rounded-2xl card-calm p-4 hover:border-accent/50 transition-colors flex flex-col justify-between gap-2.5"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="arabic-display text-2xl font-bold text-ink">{r.rootArabic}</span>
                  <span className="ml-2 text-xs font-mono text-ink-muted">{r.rootLatin}</span>
                </div>
                <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-gold-soft text-gold border border-gold-line/60 tabular-nums">
                  {r.frequency}×
                </span>
              </div>
              <p className="text-xs text-ink-soft leading-relaxed line-clamp-2">{r.rootMeaning}</p>
              <div className="flex items-center justify-between pt-2 border-t border-line/70 text-[11px] text-ink-muted">
                <span>
                  {r.verseCount} verses · e.g.{" "}
                  <span className="arabic-display text-sm text-accent">{r.sampleWord}</span>
                </span>
                <ArrowUpRight className="w-3.5 h-3.5 text-accent group-hover:translate-x-0.5 transition-transform" />
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
