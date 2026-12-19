import type { ReadingLogDTO } from "./types";

export interface HistoryCell { date: string; versesRead: number; level: 0 | 1 | 2 | 3 }
export interface ReadingHistory {
  /** Columns are weeks (oldest first); each has 7 cells, Sunday first. Days after today are null. */
  weeks: Array<Array<HistoryCell | null>>;
  daysRead: number;
  totalVerses: number;
  totalMinutes: number;
}

const key = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/** A quiet calendar of days you read. Deliberately has no streak or ranking. `today` is a local date key. */
export function buildReadingHistory(log: ReadingLogDTO[], today: string, weeks = 12): ReadingHistory {
  const byDate = new Map<string, ReadingLogDTO>();
  for (const e of log) byDate.set(e.date, e);
  const [y, m, d] = today.split("-").map(Number);
  const end = new Date(y, m - 1, d, 12);
  const start = new Date(end);
  start.setDate(end.getDate() - end.getDay() - (Math.max(1, weeks) - 1) * 7);
  const max = Math.max(0, ...log.map((e) => e.versesRead));
  const out: ReadingHistory = { weeks: [], daysRead: 0, totalVerses: 0, totalMinutes: 0 };
  for (let w = 0; w < weeks; w++) {
    const col: Array<HistoryCell | null> = [];
    for (let i = 0; i < 7; i++) {
      const day = new Date(start);
      day.setDate(start.getDate() + w * 7 + i);
      if (day > end) { col.push(null); continue; }
      const entry = byDate.get(key(day));
      const verses = entry?.versesRead ?? 0;
      const active = !!entry && (verses > 0 || entry.pagesRead > 0 || entry.minutesRead > 0);
      if (active) { out.daysRead++; out.totalVerses += verses; out.totalMinutes += entry!.minutesRead; }
      col.push({ date: key(day), versesRead: verses, level: !active ? 0 : max === 0 ? 1 : (Math.max(1, Math.ceil((3 * verses) / max)) as 1 | 2 | 3) });
    }
    out.weeks.push(col);
  }
  return out;
}
