const fmt = new Intl.DateTimeFormat("en-u-ca-islamic-umalqura-nu-latn", { day: "numeric", month: "numeric", year: "numeric" });
export type H = { d: number; m: number; y: number };

export const MONTHS_EN = ["Muharram", "Safar", "Rabi' al-Awwal", "Rabi' al-Thani", "Jumada al-Awwal", "Jumada al-Thani", "Rajab", "Sha'ban", "Ramadan", "Shawwal", "Dhul-Qa'dah", "Dhul-Hijjah"];
export const MONTHS_AR = ["مُحَرَّم", "صَفَر", "رَبِيع الأَوَّل", "رَبِيع الآخِر", "جُمَادَىٰ الأُولَىٰ", "جُمَادَىٰ الآخِرَة", "رَجَب", "شَعْبَان", "رَمَضَان", "شَوَّال", "ذُو القَعْدَة", "ذُو الحِجَّة"];

export const hijri = (date: Date): H => {
  const p = fmt.formatToParts(date);
  const g = (t: string) => Number(p.find((x) => x.type === t)?.value);
  return { d: g("day"), m: g("month"), y: g("year") };
};
export const noon = (d = new Date()) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12);
export const addDays = (d: Date, n: number) => { const r = new Date(d); r.setDate(r.getDate() + n); return r; };
export const firstOfMonth = (d: Date) => addDays(d, -(hijri(d).d - 1));
export const shiftMonth = (first: Date, dir: 1 | -1) => {
  if (dir === -1) return firstOfMonth(addDays(first, -1));
  const n = addDays(first, 29);
  return hijri(n).d === 1 ? n : addDays(n, 1);
};
export const monthDays = (first: Date) => {
  const m = hijri(first).m;
  const out: Date[] = [];
  for (let i = 0; i < 30; i++) { const d = addDays(first, i); if (hijri(d).m !== m) break; out.push(d); }
  return out;
};

export type Ev = { label: string; note?: string };
const FIXED: Record<string, Ev> = {
  "1-1": { label: "Islamic New Year" },
  "1-9": { label: "Tasu'a", note: "Recommended to fast the 9th and 10th." },
  "1-10": { label: "Day of Ashura", note: "Recommended fast." },
  "9-1": { label: "Ramadan begins", note: "Fasting starts at Fajr." },
  "10-1": { label: "Eid al-Fitr", note: "Fasting is not allowed today." },
  "12-9": { label: "Day of Arafah", note: "Recommended fast for those not on Hajj." },
  "12-10": { label: "Eid al-Adha", note: "Fasting is not allowed today." },
  "12-11": { label: "Days of Tashreeq", note: "No fasting; days of eating and remembrance." },
  "12-12": { label: "Days of Tashreeq", note: "No fasting; days of eating and remembrance." },
  "12-13": { label: "Days of Tashreeq", note: "No fasting; days of eating and remembrance." },
};
export const eventFor = (h: H): Ev | null => {
  if (h.m === 9 && h.d >= 21 && h.d % 2 === 1) return { label: "Odd night of the last ten", note: "Seek Laylat al-Qadr. The night begins at Maghrib the evening before." };
  return FIXED[`${h.m}-${h.d}`] ?? null;
};
/** The white days (13th to 15th), a recommended monthly fast. */
export const isWhiteDay = (h: H) => h.d >= 13 && h.d <= 15 && !(h.m === 12 && h.d === 13);
