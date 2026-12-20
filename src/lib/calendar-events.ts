import { MONTHS_EN, addDays, hijri, monthDays } from "./hijri";

export interface ImportantDay {
  label: string;
  note?: string;
  /** First day (a Date at local noon) and last day. Equal for single days. */
  start: Date;
  end: Date;
  /** Hijri day numbers, for text like "13–15 Rajab". */
  fromDay: number;
  toDay: number;
}

type Rule = { m?: number; from: number; to: number | "end"; label: string; note?: string };

/** Well-established days and spans. Dates that scholars differ on (e.g. 27 Rajab, 15 Sha'ban) are left out on purpose. */
const RULES: Rule[] = [
  { m: 1, from: 1, to: 1, label: "Islamic New Year" },
  { m: 1, from: 9, to: 10, label: "Tasu'a and Ashura", note: "Recommended to fast the 9th and 10th." },
  { m: 9, from: 1, to: 1, label: "Ramadan begins", note: "Fasting starts at Fajr." },
  { m: 9, from: 21, to: "end", label: "Last ten nights of Ramadan", note: "Seek Laylat al-Qadr, especially on the odd nights (21, 23, 25, 27, 29). Each night begins at Maghrib the evening before." },
  { m: 10, from: 1, to: 1, label: "Eid al-Fitr", note: "Fasting is not allowed today." },
  { m: 10, from: 2, to: "end", label: "Six days of Shawwal", note: "Fasting any six days of Shawwal after Ramadan is recommended." },
  { m: 12, from: 1, to: 10, label: "First ten days of Dhul-Hijjah", note: "The best days of the year for good deeds. Fasting the first nine is recommended." },
  { m: 12, from: 9, to: 9, label: "Day of Arafah", note: "Recommended fast for those not on Hajj." },
  { m: 12, from: 10, to: 10, label: "Eid al-Adha", note: "Fasting is not allowed today." },
  { m: 12, from: 11, to: 13, label: "Days of Tashreeq", note: "No fasting; days of eating and remembrance." },
  // White days: every month, except that the 13th of Dhul-Hijjah is a day of Tashreeq.
  { from: 13, to: 15, label: "White days", note: "A recommended fast on the 13th, 14th and 15th of each month." },
];

const SACRED = new Set([1, 7, 11, 12]);
/** One line about the month itself, when there is one. */
export function monthNote(m: number): string | null {
  if (SACRED.has(m)) return "One of the four sacred months.";
  if (m === 8) return "The Prophet ﷺ fasted most of this month.";
  if (m === 9) return "The month of fasting and the Quran.";
  return null;
}

/** The important days and spans in the Hijri month that starts on `first`, in date order. */
export function importantDays(first: Date): ImportantDay[] {
  const days = monthDays(first);
  if (!days.length) return [];
  const m = hijri(first).m;
  const last = hijri(days[days.length - 1]).d;
  const at = (d: number) => days[Math.min(days.length, Math.max(1, d)) - 1];
  const out: ImportantDay[] = [];
  for (const r of RULES) {
    if (r.m !== undefined && r.m !== m) continue;
    let from = r.from;
    const to = r.to === "end" ? last : Math.min(r.to, last);
    if (r.label === "White days" && m === 12) from = 13 + 1; // skip the 13th: Tashreeq
    if (from > to) continue;
    out.push({ label: r.label, note: r.label === "White days" && m === 12 ? "The 14th and 15th. The 13th is a day of Tashreeq, when fasting is not allowed." : r.note, start: at(from), end: at(to), fromDay: from, toDay: to });
  }
  return out.sort((a, b) => a.start.getTime() - b.start.getTime() || b.end.getTime() - a.end.getTime());
}

/** Plain text for sharing. `fmt` turns a Date into text so callers pick the locale. */
export function shareText(items: ImportantDay[], first: Date, fmt: (d: Date) => string): string {
  const h = hijri(first);
  const lines = [`Important days in ${MONTHS_EN[h.m - 1]} ${h.y} AH`, ""];
  for (const it of items) {
    const days = it.fromDay === it.toDay ? `${it.fromDay}` : `${it.fromDay}–${it.toDay}`;
    const dates = it.start.getTime() === it.end.getTime() ? fmt(it.start) : `${fmt(it.start)} – ${fmt(it.end)}`;
    lines.push(`• ${it.label} (${days} ${MONTHS_EN[h.m - 1]}): ${dates}${it.note ? `. ${it.note}` : ""}`);
  }
  lines.push("", "Dates follow the Umm al-Qura calendar; local moon sighting can differ by a day.", "— Tilawah");
  return lines.join("\n");
}

/** First day of the Hijri month containing `date`. */
export const monthStart = (date: Date) => addDays(date, -(hijri(date).d - 1));
