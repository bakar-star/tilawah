import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { asc, eq, inArray } from "drizzle-orm";
import { ArrowLeft, ArrowUpRight, Sparkles } from "lucide-react";
import { db } from "@/db";
import { roots, surahs, verses, verseWords } from "@/db/schema";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Root Concordance" };

export default async function RootDetailPage({
  params,
}: {
  params: Promise<{ root: string }>;
}) {
  const { root } = await params;
  const decoded = decodeURIComponent(root).trim();
  const spaced = decoded.replace(/\s+/g, "").split("").join(" ");

  const [rootRow] = await db.select().from(roots).where(eq(roots.rootArabic, spaced));
  if (!rootRow) notFound();

  const occ = await db
    .select({
      verseKey: verseWords.verseKey,
      textUthmani: verseWords.textUthmani,
      lemma: verseWords.lemma,
      pos: verseWords.pos,
    })
    .from(verseWords)
    .where(eq(verseWords.rootArabic, spaced))
    .orderBy(asc(verseWords.id));

  const wordsByVerse = new Map<string, Set<string>>();
  for (const r of occ) {
    const s = wordsByVerse.get(r.verseKey) ?? new Set<string>();
    s.add(r.textUthmani);
    wordsByVerse.set(r.verseKey, s);
  }
  const allKeys = Array.from(wordsByVerse.keys());
  const displayKeys = allKeys.slice(0, 60);

  const [vRows, sRows] = await Promise.all([
    displayKeys.length > 0
      ? db
          .select()
          .from(verses)
          .where(inArray(verses.verseKey, displayKeys))
          .orderBy(asc(verses.surahId), asc(verses.ayahNumber))
      : Promise.resolve([]),
    db.select({ id: surahs.id, nameTranslit: surahs.nameTranslit }).from(surahs),
  ]);
  const sMap = new Map(sRows.map((s) => [s.id, s.nameTranslit]));

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 pt-6 sm:pt-8 space-y-6">
      <Link href="/roots" className="inline-flex items-center gap-1.5 text-xs font-semibold text-accent hover:underline">
        <ArrowLeft className="w-3.5 h-3.5" /> Back to all roots
      </Link>

      <div className="rounded-3xl card-calm p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-2">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-gold">
            <Sparkles className="w-3.5 h-3.5" /> Root Concordance
          </span>
          <h1 className="font-serif text-3xl font-semibold text-ink flex items-baseline gap-3">
            <span className="arabic-display text-4xl font-bold">{rootRow.rootArabic}</span>
            <span className="text-base font-mono text-ink-muted">({rootRow.rootLatin})</span>
          </h1>
          <p className="text-sm text-ink-soft max-w-xl">{rootRow.rootMeaning}</p>
        </div>
        <div className="flex sm:flex-col items-end gap-1.5 shrink-0">
          <span className="text-sm font-bold px-3.5 py-1.5 rounded-full bg-gold-soft text-gold border border-gold-line/60 tabular-nums">
            {rootRow.frequency}× occurrences
          </span>
          <span className="text-xs text-ink-muted">across {allKeys.length} verses</span>
        </div>
      </div>

      <div className="space-y-3">
        {vRows.map((v) => (
          <div key={v.verseKey} className="rounded-2xl card-calm p-4 sm:p-5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold text-accent">
                  {sMap.get(v.surahId)} · {v.verseKey}
                </span>
                <div className="flex flex-wrap gap-1">
                  {Array.from(wordsByVerse.get(v.verseKey) ?? []).map((w) => (
                    <span key={w} className="arabic-display text-sm px-2 py-0.5 rounded bg-gold-soft text-gold font-bold">
                      {w}
                    </span>
                  ))}
                </div>
              </div>
              <Link
                href={`/reader?surah=${v.surahId}&verse=${v.verseKey}`}
                className="inline-flex items-center gap-1 text-xs font-medium text-ink-muted hover:text-accent shrink-0"
              >
                Open <ArrowUpRight className="w-3 h-3" />
              </Link>
            </div>
            <p dir="rtl" className="arabic-uthmani text-2xl text-ink text-right">{v.textUthmani}</p>
            <p className="font-serif text-sm text-ink-soft leading-relaxed">{v.translationEn}</p>
          </div>
        ))}
        {allKeys.length > 60 && (
          <p className="text-center text-xs text-ink-muted py-3">
            Showing first 60 of {allKeys.length} verses containing {rootRow.rootArabic}.
          </p>
        )}
      </div>
    </div>
  );
}
