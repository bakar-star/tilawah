"use client";
import { useMemo } from "react";
import type { HifzRangeDTO, KhatamPlanDTO } from "@/lib/types";
import { getUpcomingPrayer, PRAYERS } from "@/lib/types";
import { juzProgress, TOTAL_PAGES } from "@/lib/progress";
import { downloadProgressCard } from "@/lib/progress-card";
import Link from "next/link";

/** Thirty "books", one per juz, that fill as the Khatam plan advances. */
export function ProgressShelf({ khatam }: { khatam: KhatamPlanDTO | null }) {
  const page = khatam?.currentPage ?? 1;
  const fractions = useMemo(() => juzProgress(page), [page]);
  const pagesRead = Math.max(0, Math.min(TOTAL_PAGES, page - 1));
  const done = fractions.filter((f) => f >= 1).length;
  return (
    <section aria-label="Your Quran shelf" className="space-y-3 rounded-3xl border border-line bg-surface p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-serif text-xl font-semibold text-ink">Your shelf</h2>
        <p className="text-sm text-ink-muted tabular-nums">{khatam ? `${pagesRead} of ${TOTAL_PAGES} pages · ${done} of 30 juz` : "Start a Khatam plan to fill your shelf"}</p>
      </div>
      <ol className="grid grid-cols-10 gap-1.5 sm:grid-cols-15" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(1.6rem, 1fr))" }}>
        {fractions.map((f, i) => (
          <li key={i} title={`Juz ${i + 1} · ${Math.round(f * 100)}%`} aria-label={`Juz ${i + 1}, ${Math.round(f * 100)} percent`}
            className="relative h-20 overflow-hidden rounded-md border border-gold-line bg-wash">
            <span className="absolute inset-x-0 bottom-0 transition-[height] duration-500" style={{ height: `${f * 100}%`, background: f >= 1 ? "var(--gold-primary)" : "var(--accent-primary)", opacity: f >= 1 ? 0.85 : 0.7 }} />
            <span className="absolute inset-x-0 top-1 text-center text-[10px] font-semibold text-ink-soft tabular-nums">{i + 1}</span>
          </li>
        ))}
      </ol>
      <button type="button" disabled={!khatam} onClick={() => void downloadProgressCard({ fractions, pagesRead })}
        className="min-h-11 rounded-full border border-line px-4 text-sm font-semibold text-accent hover:border-accent/50 disabled:opacity-50">
        Save progress card
      </button>
    </section>
  );
}

/** A small recitation target for the coming prayer, taken from what the learner is memorising. */
export function PrayerPlan({ ranges }: { ranges: HifzRangeDTO[] }) {
  const prayer = getUpcomingPrayer();
  const meta = PRAYERS.find((p) => p.key === prayer);
  const range = useMemo(() => {
    const rank = { building: 0, new: 1, solid: 2 } as const;
    return [...ranges].sort((a, b) => rank[a.confidence] - rank[b.confidence])[0] ?? null;
  }, [ranges]);
  if (!meta) return null;
  const count = prayer === "fajr" ? 10 : 5;
  return (
    <section aria-label="Next prayer plan" className={`salah-${prayer} space-y-1 rounded-3xl border border-line bg-surface p-5`}>
      <h2 className="salah-chip font-serif text-xl font-semibold">Before {meta.name}</h2>
      {range ? (
        <p className="text-sm text-ink-soft">
          Rehearse about {count} verses of <strong>{range.title}</strong> so they’re fresh in your prayer. {meta.recitationStyle}.{" "}
          <Link href={`/reader?surah=${range.surahId}&verse=${range.startVerseKey}`} className="font-semibold text-accent hover:underline">Open in Reader</Link>
        </p>
      ) : (
        <p className="text-sm text-ink-soft">Add a memorisation range in the Hifz hub and your next prayer will suggest what to rehearse. <Link href="/hifz?tab=ranges" className="font-semibold text-accent hover:underline">Add a range</Link></p>
      )}
    </section>
  );
}
