"use client";

import Link from "next/link";
import { useMemo } from "react";
import { CalendarCheck } from "lucide-react";
import { buildWeeklyReview } from "@/lib/weekly-review";
import type { MistakeMarkerDTO, SurahDTO } from "@/lib/types";

/** Quiet weekly look-back at flagged words. No grades, just where to look next. */
export function WeeklyReviewCard({ mistakes, surahs }: { mistakes: MistakeMarkerDTO[]; surahs: SurahDTO[] }) {
  const review = useMemo(() => buildWeeklyReview(mistakes), [mistakes]);
  const name = (key: string) => { const s = surahs.find((x) => x.id === Number(key.split(":")[0])); return `${s?.nameTranslit ?? "Surah " + key.split(":")[0]} ${key.split(":")[1]}`; };
  const trend = review.previousWeek === 0 ? "" : review.flagged < review.previousWeek ? "Fewer than last week." : review.flagged > review.previousWeek ? "A few more than last week, which is normal while you learn." : "About the same as last week.";
  return (
    <section className="mb-5 rounded-3xl card-calm p-5" aria-labelledby="weekly-review-title">
      <div className="flex items-center gap-2"><CalendarCheck className="h-4 w-4 text-accent" aria-hidden="true" /><h2 id="weekly-review-title" className="font-serif text-lg font-semibold text-ink">This week’s review</h2></div>
      {!review.flagged ? <p className="mt-2 text-sm text-ink-muted">Nothing flagged in the last 7 days.</p> : (
        <>
          <p className="mt-1 text-xs text-ink-muted">{review.flagged} flagged {review.flagged === 1 ? "word" : "words"} in {review.verses} {review.verses === 1 ? "verse" : "verses"} across {review.surahs} {review.surahs === 1 ? "surah" : "surahs"}. {trend}</p>
          <ul className="mt-3 space-y-2">
            {review.top.map((t) => { const [s, v] = t.verseKey.split(":"); return (
              <li key={t.verseKey} className="flex items-center justify-between gap-3 rounded-2xl border border-line bg-surface px-3.5 py-2.5">
                <div className="min-w-0"><p className="text-sm font-medium text-ink">{name(t.verseKey)}</p>{t.words.length > 0 && <p className="truncate text-xs text-ink-muted" dir="auto">{t.words.slice(0, 4).join(" · ")}</p>}</div>
                <Link href={`/reader?surah=${s}&verse=${encodeURIComponent(`${s}:${v}`)}`} className="inline-flex min-h-11 shrink-0 items-center rounded-full border border-line px-3 text-xs font-semibold text-accent">Open</Link>
              </li>); })}
          </ul>
          {review.recurringWords.length > 0 && <p className="mt-3 text-xs text-ink-muted" dir="auto">Words that tripped you in more than one verse: {review.recurringWords.slice(0, 5).join(" · ")}</p>}
        </>
      )}
    </section>
  );
}
