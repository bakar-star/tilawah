import { test } from "node:test";
import assert from "node:assert/strict";
import { pagesNeeded, ramadanPlan } from "../src/lib/khatam-plan";
import { buildWeeklyReview } from "../src/lib/weekly-review";
import type { MistakeMarkerDTO } from "../src/lib/types";

test("next Ramadan is found from December 2026 and spans a full month", () => {
  const p = ramadanPlan(new Date(2026, 11, 19, 12));
  assert.equal(p.inRamadan, false);
  assert.ok(["2027-02-07", "2027-02-08", "2027-02-09"].includes(p.startDate), p.startDate);
  assert.ok(p.targetDays === 29 || p.targetDays === 30);
  assert.ok(p.daysUntil > 45 && p.daysUntil < 60);
});

test("mid-Ramadan plans only the days that are left", () => {
  const p = ramadanPlan(new Date(2027, 1, 20, 12));
  assert.equal(p.inRamadan, true);
  assert.equal(p.startDate, "2027-02-20");
  assert.ok(p.targetDays >= 17 && p.targetDays <= 19, String(p.targetDays));
});

test("page maths covers a full khatam and a late start", () => {
  assert.deepEqual(pagesNeeded(1, 30), { remainingPages: 604, pagesPerDay: 21, pagesPerPrayer: 5 });
  assert.equal(pagesNeeded(604, 3).remainingPages, 1);
  assert.equal(pagesNeeded(9999, 0).pagesPerDay, 1);
});

const now = new Date("2026-12-19T12:00:00Z");
const m = (id: number, verseKey: string, daysAgo: number, severity: "amber" | "red", wordText: string): MistakeMarkerDTO =>
  ({ id, verseKey, wordPosition: 1, wordText, severity, note: "", createdAt: new Date(now.getTime() - daysAgo * 86_400_000).toISOString() });

test("weekly review counts only the last seven days and compares to the week before", () => {
  const r = buildWeeklyReview([m(1, "2:5", 1, "red", "a"), m(2, "2:5", 2, "amber", "b"), m(3, "3:1", 3, "amber", "a"), m(4, "2:9", 9, "amber", "c"), m(5, "2:9", 30, "amber", "c")], now);
  assert.equal(r.flagged, 3);
  assert.equal(r.redFlags, 1);
  assert.equal(r.previousWeek, 1);
  assert.equal(r.verses, 2);
  assert.equal(r.surahs, 2);
  assert.equal(r.top[0].verseKey, "2:5");
  assert.equal(r.top[0].weight, 3);
  assert.deepEqual(r.recurringWords, ["a"]);
});

test("weekly review ignores bad or future dates", () => {
  const bad = { ...m(1, "1:1", 0, "red", "x"), createdAt: "nope" };
  const future = m(2, "1:2", -2, "red", "y");
  assert.equal(buildWeeklyReview([bad, future], now).flagged, 0);
});
