"use client";

import { useEffect, useMemo, useState } from "react";
import { Flame } from "lucide-react";
import { computeStreak } from "@/lib/streak";
import { localDateKey } from "@/lib/local-date";
import { getLocalLog } from "@/lib/static-api";
import type { ReadingLogDTO } from "@/lib/types";

function message(current: number, readToday: boolean, best: number) {
  if (readToday) return current > 1 ? `${current} days in a row. May Allah accept it.` : "You read today. A good start.";
  if (current > 0) return `${current} ${current === 1 ? "day" : "days"} so far. A few verses today keeps it going.`;
  return best > 0 ? "A fresh start today. Even one verse counts." : "Read a few verses to begin your first streak.";
}

/** A soft reading streak. Missing a day is never shown as failure; it simply starts a new run. */
export function HomeStreak({ initialLog }: { initialLog: ReadingLogDTO[] }) {
  const [log, setLog] = useState(initialLog);
  useEffect(() => {
    const refresh = () => setLog(getLocalLog());
    window.addEventListener("tilawah:history", refresh);
    return () => window.removeEventListener("tilawah:history", refresh);
  }, []);
  const s = useMemo(() => computeStreak(log, localDateKey()), [log]);

  return (
    <section aria-labelledby="home-streak-title" className="rounded-3xl border border-line bg-surface p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <div className="flex min-w-0 items-center gap-3">
          <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${s.current > 0 ? "bg-gold-soft text-gold" : "bg-wash text-ink-muted"}`}>
            <Flame className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h2 id="home-streak-title" className="font-serif text-xl font-semibold text-ink">
              {s.current > 0 ? `${s.current}-day reading streak` : "Reading streak"}
            </h2>
            <p className="text-xs leading-5 text-ink-muted">{message(s.current, s.readToday, s.best)}</p>
          </div>
        </div>
        <div className="flex items-center gap-4">
          <ol className="flex gap-1.5" aria-label={`${s.daysThisWeek} of the last 7 days read`}>
            {s.week.map((d) => (
              <li key={d.date} className="flex flex-col items-center gap-1" aria-label={`${d.date}${d.read ? ", read" : ""}`}>
                <span className={`h-7 w-7 rounded-full border sm:h-8 sm:w-8 ${d.read ? "border-accent bg-accent" : d.today ? "border-accent/60 bg-surface" : "border-line bg-wash"}`} />
                <span className={`text-[10px] ${d.today ? "font-semibold text-accent" : "text-ink-muted"}`}>{d.label}</span>
              </li>
            ))}
          </ol>
          {s.best > 1 && <p className="hidden text-right text-[11px] leading-4 text-ink-muted sm:block">Best<br /><span className="font-serif text-base font-semibold text-ink">{s.best}</span></p>}
        </div>
      </div>
    </section>
  );
}
