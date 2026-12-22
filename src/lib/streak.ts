import type { ReadingLogDTO } from "./types";

export interface StreakSummary {
  /** Consecutive days read. Still counts if you have not read yet today but did yesterday. */
  current: number;
  best: number;
  readToday: boolean;
  /** Last 7 days, oldest first, ending today. */
  week: Array<{ date: string; label: string; read: boolean; today: boolean }>;
  daysThisWeek: number;
}

const pad = (n: number) => String(n).padStart(2, "0");
const key = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parse = (k: string) => { const [y, m, d] = k.split("-").map(Number); return new Date(y, m - 1, d, 12); };
const isActive = (e: ReadingLogDTO) => e.versesRead > 0 || e.pagesRead > 0 || e.minutesRead > 0;

/**
 * A forgiving streak: a day only counts once you read, but today never breaks the chain
 * until the day is over, so opening the app in the morning still shows yesterday's streak.
 * `today` is a local date key (YYYY-MM-DD).
 */
export function computeStreak(log: ReadingLogDTO[], today: string): StreakSummary {
  const days = new Set(log.filter(isActive).map((e) => e.date));
  const end = parse(today);
  const prev = (d: Date, n = 1) => { const x = new Date(d); x.setDate(x.getDate() - n); return x; };

  const readToday = days.has(today);
  let current = 0;
  for (let cursor = readToday ? end : prev(end); days.has(key(cursor)); cursor = prev(cursor)) current++;

  const sorted = [...days].sort();
  let best = 0;
  let run = 0;
  let last: Date | null = null;
  for (const k of sorted) {
    const d = parse(k);
    run = last && Math.round((d.getTime() - last.getTime()) / 86400000) === 1 ? run + 1 : 1;
    best = Math.max(best, run);
    last = d;
  }

  const labels = ["S", "M", "T", "W", "T", "F", "S"];
  const week = Array.from({ length: 7 }, (_, i) => {
    const d = prev(end, 6 - i);
    const date = key(d);
    return { date, label: labels[d.getDay()], read: days.has(date), today: date === today };
  });
  return { current, best, readToday, week, daysThisWeek: week.filter((d) => d.read).length };
}
