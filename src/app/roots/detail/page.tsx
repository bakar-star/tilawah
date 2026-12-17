"use client";
import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowLeft, ArrowUpRight, Sparkles } from "lucide-react";
import { getRootConcordance } from "@/lib/static-api";

function RootDetailLoader() {
  const sp = useSearchParams();
  const rootParam = sp.get("root") ?? "";
  const [data, setData] = useState<Awaited<ReturnType<typeof getRootConcordance>>>(null);
  const [done, setDone] = useState(false);
  useEffect(() => {
    getRootConcordance(rootParam).then((d) => { setData(d); setDone(true); });
  }, [rootParam]);
  if (!done) return <div className="py-28 text-center text-sm text-ink-muted">Loading root concordance…</div>;
  if (!data) return <div className="py-28 text-center space-y-3"><p className="font-serif text-2xl">Root not found</p><Link href="/roots" className="text-sm text-accent hover:underline">← Back to roots</Link></div>;
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 pt-6 sm:pt-8 space-y-6">
      <Link href="/roots" className="inline-flex items-center gap-1.5 text-xs font-semibold text-accent hover:underline"><ArrowLeft className="w-3.5 h-3.5" /> Back to all roots</Link>
      <div className="rounded-3xl card-calm p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-2">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-gold"><Sparkles className="w-3.5 h-3.5" /> Root Concordance</span>
          <h1 className="font-serif text-3xl font-semibold text-ink flex items-baseline gap-3">
            <span className="arabic-display text-4xl font-bold">{data.root.rootArabic}</span>
            <span className="text-base font-mono text-ink-muted">({data.root.rootLatin})</span>
          </h1>
          <p className="text-sm text-ink-soft max-w-xl">{data.root.rootMeaning}</p>
        </div>
        <div className="flex sm:flex-col items-end gap-1.5 shrink-0">
          <span className="text-sm font-bold px-3.5 py-1.5 rounded-full bg-gold-soft text-gold border border-gold-line/60 tabular-nums">{data.root.frequency}× occurrences</span>
          <span className="text-xs text-ink-muted">across {data.totalVerses} verses</span>
        </div>
      </div>
      <div className="space-y-3">
        {data.verses.map((v) => v && (
          <div key={v.verseKey} className="rounded-2xl card-calm p-4 sm:p-5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold text-accent">{v.surahName} · {v.verseKey}</span>
                <div className="flex flex-wrap gap-1">{v.matchedWords.map((w) => <span key={w} className="arabic-display text-sm px-2 py-0.5 rounded bg-gold-soft text-gold font-bold">{w}</span>)}</div>
              </div>
              <Link href={`/reader?surah=${v.surahId}&verse=${v.verseKey}`} className="inline-flex items-center gap-1 text-xs font-medium text-ink-muted hover:text-accent">Open <ArrowUpRight className="w-3 h-3" /></Link>
            </div>
            <p dir="rtl" className="arabic-uthmani text-2xl text-ink text-right">{v.textUthmani}</p>
            <p className="font-serif text-sm text-ink-soft leading-relaxed">{v.translationEn}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
export default function StaticRootDetailPage() {
  return <Suspense fallback={null}><RootDetailLoader /></Suspense>;
}
