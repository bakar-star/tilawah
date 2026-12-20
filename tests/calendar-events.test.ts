import { test } from "node:test";
import assert from "node:assert/strict";
import { importantDays, monthNote, shareText } from "../src/lib/calendar-events";
import { addDays, firstOfMonth, hijri } from "../src/lib/hijri";

/** First day of the next Hijri month number `m` on or after `from`. */
function firstOf(m: number, from: Date): Date {
  for (let i = 0; i < 400; i++) { const d = addDays(from, i); const h = hijri(d); if (h.m === m && h.d === 1) return d; }
  throw new Error("month not found");
}
const start = new Date(2026, 0, 1, 12);
const fmt = (d: Date) => d.toISOString().slice(0, 10);

test("an ordinary month lists the white days as one span of three", () => {
  const rajab = importantDays(firstOf(7, start));
  const w = rajab.find((x) => x.label === "White days")!;
  assert.deepEqual([w.fromDay, w.toDay], [13, 15]);
  assert.equal(hijri(w.start).d, 13);
  assert.equal(hijri(w.end).d, 15);
});

test("Dhul-Hijjah has Arafah, Eid, Tashreeq and white days that skip the 13th", () => {
  const dh = importantDays(firstOf(12, start));
  const by = (l: string) => dh.find((x) => x.label === l)!;
  assert.equal(by("Day of Arafah").fromDay, 9);
  assert.equal(by("Eid al-Adha").fromDay, 10);
  assert.deepEqual([by("Days of Tashreeq").fromDay, by("Days of Tashreeq").toDay], [11, 13]);
  assert.deepEqual([by("White days").fromDay, by("White days").toDay], [14, 15]);
  assert.deepEqual([by("First ten days of Dhul-Hijjah").fromDay, by("First ten days of Dhul-Hijjah").toDay], [1, 10]);
});

test("Ramadan lists the last ten nights through the final day, and Shawwal its six days", () => {
  const ram = importantDays(firstOf(9, start));
  const last = ram.find((x) => x.label.startsWith("Last ten"))!;
  assert.equal(last.fromDay, 21);
  assert.ok(last.toDay === 29 || last.toDay === 30);
  assert.ok(importantDays(firstOf(10, start)).some((x) => x.label === "Six days of Shawwal" && x.fromDay === 2));
});

test("results come back in date order and never reach outside the month", () => {
  const first = firstOf(12, start);
  const items = importantDays(first);
  for (let i = 1; i < items.length; i++) assert.ok(items[i].start >= items[i - 1].start);
  for (const it of items) { assert.equal(hijri(it.start).m, 12); assert.equal(hijri(it.end).m, 12); }
  assert.equal(firstOfMonth(items[0].start).getTime(), first.getTime());
});

test("share text names the month, lists each day and keeps the sighting caveat", () => {
  const first = firstOf(1, start);
  const text = shareText(importantDays(first), first, fmt);
  assert.match(text, /^Important days in Muharram \d{4} AH/);
  assert.match(text, /Tasu'a and Ashura \(9–10 Muharram\)/);
  assert.match(text, /Umm al-Qura/);
  assert.match(text, /— Tilawah$/);
});

test("month notes exist for sacred months and Ramadan only where sound", () => {
  assert.match(monthNote(7)!, /sacred/);
  assert.match(monthNote(9)!, /Quran/);
  assert.equal(monthNote(2), null);
});
