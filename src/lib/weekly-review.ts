import type { MistakeMarkerDTO } from "./types";

export interface WeeklyReview {
  flagged: number;
  redFlags: number;
  verses: number;
  surahs: number;
  /** Flags in the 7 days before this week, for a gentle comparison. */
  previousWeek: number;
  /** Verses with the heaviest flags this week, strongest first. */
  top: Array<{ verseKey: string; weight: number; words: string[] }>;
  /** Words flagged in two or more different verses this week. */
  recurringWords: string[];
}

const DAY = 86_400_000;

/** A calm look back at stumbles flagged in the last 7 days. `now` is injectable for tests. */
export function buildWeeklyReview(mistakes: MistakeMarkerDTO[], now = new Date(), maxVerses = 5): WeeklyReview {
  const end = now.getTime();
  const weekStart = end - 7 * DAY;
  const prevStart = end - 14 * DAY;
  const byVerse = new Map<string, { weight: number; words: Set<string> }>();
  const wordVerses = new Map<string, Set<string>>();
  let flagged = 0, redFlags = 0, previousWeek = 0;
  for (const m of mistakes) {
    const t = Date.parse(m.createdAt);
    if (Number.isNaN(t) || t > end) continue;
    if (t < weekStart) { if (t >= prevStart) previousWeek++; continue; }
    flagged++;
    if (m.severity === "red") redFlags++;
    const cur = byVerse.get(m.verseKey) ?? { weight: 0, words: new Set<string>() };
    cur.weight += m.severity === "red" ? 2 : 1;
    if (m.wordText) cur.words.add(m.wordText);
    byVerse.set(m.verseKey, cur);
    if (m.wordText) {
      const set = wordVerses.get(m.wordText) ?? new Set<string>();
      set.add(m.verseKey);
      wordVerses.set(m.wordText, set);
    }
  }
  const top = [...byVerse.entries()]
    .map(([verseKey, v]) => ({ verseKey, weight: v.weight, words: [...v.words] }))
    .sort((a, b) => b.weight - a.weight || a.verseKey.localeCompare(b.verseKey, undefined, { numeric: true }))
    .slice(0, Math.max(0, maxVerses));
  return {
    flagged, redFlags, previousWeek,
    verses: byVerse.size,
    surahs: new Set([...byVerse.keys()].map((k) => k.split(":")[0])).size,
    top,
    recurringWords: [...wordVerses.entries()].filter(([, v]) => v.size >= 2).map(([w]) => w),
  };
}
