"use client";

import { useMemo } from "react";
import { buildReadingHistory } from "@/lib/reading-history";
import { localDateKey } from "@/lib/local-date";
import type { ReadingLogDTO } from "@/lib/types";

const SHADE = ["bg-wash", "bg-accent/25", "bg-accent/55", "bg-accent"] as const;

/** Days you read, shown as a calm calendar. No streaks, no targets. */
export function ReadingHistoryCard({ log }: { log: ReadingLogDTO[] }) {
  const h = useMemo(() => buildReadingHistory(log, localDateKey(), 12), [log]);
  const summary = `You read on ${h.daysRead} ${h.daysRead === 1 ? "day" : "days"} in the last 12 weeks: ${h.totalVerses} verses${h.totalMinutes ? `, ${h.totalMinutes} minutes` : ""}.`;
  return (
    <section className="rounded-3xl border border-line bg-surface p-5 sm:p-6 lg:col-span-2" aria-labelledby="reading-history-title">
      <h2 id="reading-history-title" className="font-serif text-2xl font-semibold text-ink">Reading history</h2>
      <p className="mt-1 text-xs leading-5 text-ink-muted">A quiet look at the days you opened the Quran. Missing a day is just a gap, not a failure.</p>
      <div className="mt-4 overflow-x-auto pb-1">
        <div role="img" aria-label={summary} className="flex w-max gap-1.5">
          {h.weeks.map((week, wi) => (
            <div key={wi} className="flex flex-col gap-1.5">
              {week.map((cell, di) => cell
                ? <span key={di} title={`${cell.date}: ${cell.versesRead} verses`} className={`h-4 w-4 rounded-[5px] border border-line/60 sm:h-5 sm:w-5 ${SHADE[cell.level]}`} />
                : <span key={di} className="h-4 w-4 sm:h-5 sm:w-5" />)}
            </div>
          ))}
        </div>
      </div>
      <p className="mt-3 text-sm text-ink-soft">{summary}</p>
    </section>
  );
}
