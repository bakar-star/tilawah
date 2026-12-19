"use client";

import Link from "next/link";
import { useMemo } from "react";
import { CheckCircle2, Repeat } from "lucide-react";
import { buildRevisionQueue } from "@/lib/revision-queue";
import { localDateKey } from "@/lib/local-date";
import type { HifzRangeDTO, MistakeMarkerDTO } from "@/lib/types";

const REASON = { overdue: "Overdue", due: "Due today", "weak-spot": "Weak spot" } as const;

/** A short, calm daily revision list. No streaks, no scores. */
export function RevisionQueueCard({ ranges, mistakes, onReview }: {
  ranges: HifzRangeDTO[];
  mistakes: MistakeMarkerDTO[];
  onReview: (id: number, quality: 1 | 3 | 5) => void;
}) {
  const queue = useMemo(() => buildRevisionQueue(ranges, mistakes, localDateKey()), [ranges, mistakes]);
  return (
    <section className="rounded-3xl card-calm p-5" aria-labelledby="revision-queue-title">
      <div className="flex items-center gap-2"><Repeat className="h-4 w-4 text-accent" aria-hidden="true" /><h2 id="revision-queue-title" className="font-serif text-lg font-semibold text-ink">Today’s revision</h2></div>
      {!queue.items.length ? (
        <p className="mt-3 flex items-center gap-2 text-sm text-ink-muted"><CheckCircle2 className="h-4 w-4 text-accent" aria-hidden="true" />Nothing due. Your next review will appear here when it’s time.</p>
      ) : (
        <>
          <p className="mt-1 text-xs text-ink-muted">{queue.items.length} to revise{queue.deferred ? ` · ${queue.deferred} more can wait for tomorrow` : ""}. Most overdue and weakest first.</p>
          <ul className="mt-4 space-y-3">
            {queue.items.map(({ range, reason, overdueDays, mistakeWeight }) => (
              <li key={range.id} className="rounded-2xl border border-line bg-surface p-3.5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="break-words font-medium text-ink">{range.title}</p>
                    <p className="mt-0.5 text-xs text-ink-muted">{REASON[reason]}{overdueDays > 1 ? ` · ${overdueDays} days` : ""}{mistakeWeight ? ` · ${mistakeWeight} flagged` : ""}</p>
                  </div>
                  <Link href={`/reader?surah=${range.surahId}&verse=${encodeURIComponent(range.startVerseKey)}`} className="inline-flex min-h-11 items-center rounded-full border border-line px-3 text-xs font-semibold text-accent">Open</Link>
                </div>
                <div className="mt-3 grid grid-cols-3 gap-2" role="group" aria-label={`How did ${range.title} go?`}>
                  <button type="button" onClick={() => onReview(range.id, 1)} className="min-h-11 rounded-full border border-line text-xs font-semibold text-ink-soft hover:bg-wash">Needs work</button>
                  <button type="button" onClick={() => onReview(range.id, 3)} className="min-h-11 rounded-full border border-line text-xs font-semibold text-ink-soft hover:bg-wash">Good</button>
                  <button type="button" onClick={() => onReview(range.id, 5)} className="min-h-11 rounded-full bg-accent text-xs font-semibold text-white">Solid</button>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
