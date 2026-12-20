import { localDateKey } from "./local-date";

/** Whole calendar days from one date key to another (negative if `to` is earlier). Time zones play no part. */
export function daysBetween(from: string, to: string): number {
  const n = (k: string) => Date.UTC(+k.slice(0, 4), +k.slice(5, 7) - 1, +k.slice(8, 10)) / 86_400_000;
  return Math.round(n(to) - n(from));
}

const valid = (k: string) => /^\d{4}-\d{2}-\d{2}/.test(k);
/** True when a review date has arrived. Compares calendar days in the person's own time zone. */
export const isDue = (nextReviewDate: string, today: string) => !valid(nextReviewDate) || nextReviewDate.slice(0, 10) <= today;

export interface Schedulable { easeFactor: number; intervalDays: number }

/** SM-2 step for one review (quality 1 to 5). `now` is the person's local time. */
export function scheduleReview(r: Schedulable, quality: number, now = new Date()) {
  const q = Math.min(5, Math.max(0, Number(quality)));
  const easeFactor = Math.max(1.3, r.easeFactor + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02)));
  const intervalDays = q < 3 ? 1 : r.intervalDays <= 1 ? (q === 5 ? 4 : 2) : Math.round(r.intervalDays * easeFactor);
  const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + intervalDays, 12);
  return {
    easeFactor: Number(easeFactor.toFixed(2)),
    intervalDays,
    nextReviewDate: localDateKey(next),
    srsStage: (intervalDays >= 14 ? "manzil" : intervalDays >= 3 ? "sabqi" : "sabaq") as "manzil" | "sabqi" | "sabaq",
    confidence: (intervalDays >= 14 ? "solid" : intervalDays >= 3 ? "building" : "new") as "solid" | "building" | "new",
  };
}
