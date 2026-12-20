import { localDateKey } from "./local-date";
import type { HifzRangeDTO, MistakeMarkerDTO } from "./types";

export interface RevisionItem {
  range: HifzRangeDTO;
  /** Days past the due date (0 = due today). */
  overdueDays: number;
  /** Flagged-word weight inside the range (red counts double). */
  mistakeWeight: number;
  reason: "overdue" | "due" | "weak-spot";
  score: number;
}

export interface RevisionQueue { items: RevisionItem[]; dueTotal: number; deferred: number }

const DAY = 86_400_000;
const dayNumber = (iso: string) => Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) / DAY;
/** A stored timestamp (UTC) as the local calendar day it fell on. */
const localDayOf = (iso: string) => { const d = new Date(iso); return iso.length > 10 && !Number.isNaN(d.getTime()) ? localDateKey(d) : iso.slice(0, 10); };
const validDate = (iso: string) => /^\d{4}-\d{2}-\d{2}/.test(iso);

function inRange(verseKey: string, range: HifzRangeDTO): boolean {
  const [s, v] = verseKey.split(":").map(Number);
  const [rs, rv] = range.startVerseKey.split(":").map(Number);
  const [, re] = range.endVerseKey.split(":").map(Number);
  return s === rs && v >= rv && v <= re;
}

export function mistakeWeightFor(range: HifzRangeDTO, mistakes: MistakeMarkerDTO[]): number {
  return mistakes.reduce((sum, m) => (inRange(m.verseKey, range) ? sum + (m.severity === "red" ? 2 : 1) : sum), 0);
}

/**
 * A short, ordered daily revision list built from the existing SM-2 fields and mistake markers.
 * Due ranges come first (most overdue and weakest first); a range with a lot of flagged words
 * that hasn't been practised for 3+ days is pulled in even if not yet due. Capped so the list stays calm.
 * `today` is a local calendar date key (YYYY-MM-DD).
 */
export function buildRevisionQueue(ranges: HifzRangeDTO[], mistakes: MistakeMarkerDTO[], today: string, limit = 5): RevisionQueue {
  const t = dayNumber(today);
  const confidenceBoost = { new: 3, building: 1.5, solid: 0 } as const;
  const all: RevisionItem[] = [];
  for (const range of ranges) {
    const mistakeWeight = mistakeWeightFor(range, mistakes);
    const due = validDate(range.nextReviewDate) ? dayNumber(range.nextReviewDate) : t;
    const overdueDays = Math.max(0, t - due);
    const isDue = due <= t;
    const practised = validDate(range.lastPracticedAt) ? dayNumber(localDayOf(range.lastPracticedAt)) : t - 99;
    const weak = !isDue && mistakeWeight >= 3 && t - practised >= 3;
    if (!isDue && !weak) continue;
    const reason = overdueDays > 0 ? "overdue" : isDue ? "due" : "weak-spot";
    const score = Math.min(overdueDays, 14) * 2 + Math.min(mistakeWeight, 10) * 1.5 + confidenceBoost[range.confidence] + (weak ? 1 : 0);
    all.push({ range, overdueDays, mistakeWeight, reason, score });
  }
  all.sort((a, b) => b.score - a.score || b.overdueDays - a.overdueDays || a.range.id - b.range.id);
  const dueTotal = all.length;
  const n = Math.max(0, Math.floor(limit));
  return { items: all.slice(0, n), dueTotal, deferred: Math.max(0, dueTotal - n) };
}
