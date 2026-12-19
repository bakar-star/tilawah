import { addDays, firstOfMonth, hijri, noon } from "./hijri";
import { localDateKey } from "./local-date";

export interface RamadanPlan {
  /** True when `today` falls inside Ramadan. */
  inRamadan: boolean;
  /** Whole days until 1 Ramadan (0 if already in it). */
  daysUntil: number;
  /** First day Ramadan is counted from: 1 Ramadan, or today if it has already begun. */
  startDate: string;
  /** Days left in Ramadan, counting the start day (29 or 30 when a full month remains). */
  targetDays: number;
  title: string;
}

/** Plans a full khatam across the Ramadan that is running now, or the next one. Uses the Umm al-Qura calendar, which can differ from local moon sighting by a day. */
export function ramadanPlan(today = new Date()): RamadanPlan {
  const start = noon(today);
  const inRamadan = hijri(start).m === 9;
  let first = start;
  let daysUntil = 0;
  if (inRamadan) first = firstOfMonth(start);
  else {
    let found = false;
    for (let i = 1; i <= 400; i++) {
      const d = addDays(start, i);
      if (hijri(d).m === 9 && hijri(d).d === 1) { first = d; daysUntil = i; found = true; break; }
    }
    if (!found) throw new Error("Ramadan not found");
  }
  const from = inRamadan ? start : first;
  let targetDays = 0;
  for (let i = 0; i < 31; i++) { if (hijri(addDays(from, i)).m !== 9) break; targetDays++; }
  return { inRamadan, daysUntil, startDate: localDateKey(from), targetDays, title: `Ramadan ${hijri(first).y} Khatam` };
}

/** Pages to read each day and per prayer to finish in `days`, from `fromPage` to 604. */
export function pagesNeeded(fromPage: number, days: number) {
  const remainingPages = Math.max(0, 604 - Math.min(604, Math.max(1, Math.floor(fromPage))) + 1);
  const pagesPerDay = Math.ceil(remainingPages / Math.max(1, Math.floor(days)));
  return { remainingPages, pagesPerDay, pagesPerPrayer: Math.max(1, Math.ceil(pagesPerDay / 5)) };
}
