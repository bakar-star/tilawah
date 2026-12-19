import { test } from "node:test";
import assert from "node:assert/strict";
import { buildRevisionQueue } from "../src/lib/revision-queue";
import type { HifzRangeDTO, MistakeMarkerDTO } from "../src/lib/types";

const range = (id: number, over: Partial<HifzRangeDTO> = {}): HifzRangeDTO => ({
  id, title: `r${id}`, surahId: 2, startVerseKey: "2:1", endVerseKey: "2:10", verseRepeat: 3, blockRepeat: 3, echoMultiplier: 1,
  confidence: "building", sessionsCompleted: 1, srsStage: "sabqi", easeFactor: 2.5, intervalDays: 3,
  nextReviewDate: "2026-12-19", lastPracticedAt: "2026-12-16T08:00:00Z", ...over,
});
const miss = (verseKey: string, severity: "amber" | "red" = "amber"): MistakeMarkerDTO => ({ id: Math.random(), verseKey, wordPosition: 1, wordText: "x", severity, note: "", createdAt: "" });

test("only due ranges are queued; future ranges are left alone", () => {
  const q = buildRevisionQueue([range(1), range(2, { nextReviewDate: "2026-12-25" })], [], "2026-12-19");
  assert.deepEqual(q.items.map((i) => i.range.id), [1]);
});

test("most overdue and weakest come first", () => {
  const q = buildRevisionQueue([
    range(1, { nextReviewDate: "2026-12-18" }),
    range(2, { nextReviewDate: "2026-12-10" }),
    range(3, { nextReviewDate: "2026-12-18", startVerseKey: "3:1", endVerseKey: "3:9", surahId: 3 }),
  ], [miss("3:4", "red"), miss("3:5", "red")], "2026-12-19");
  assert.deepEqual(q.items.map((i) => i.range.id), [2, 3, 1]);
  assert.equal(q.items[0].reason, "overdue");
});

test("a heavily flagged range not practised for days is pulled in early", () => {
  const q = buildRevisionQueue([range(1, { nextReviewDate: "2026-12-24" })], [miss("2:3", "red"), miss("2:4")], "2026-12-19");
  assert.equal(q.items[0]?.reason, "weak-spot");
  const recent = buildRevisionQueue([range(1, { nextReviewDate: "2026-12-24", lastPracticedAt: "2026-12-18T09:00:00Z" })], [miss("2:3", "red"), miss("2:4")], "2026-12-19");
  assert.equal(recent.items.length, 0);
});

test("the list is capped and reports what was deferred", () => {
  const many = Array.from({ length: 8 }, (_, i) => range(i + 1));
  const q = buildRevisionQueue(many, [], "2026-12-19", 5);
  assert.equal(q.items.length, 5);
  assert.equal(q.dueTotal, 8);
  assert.equal(q.deferred, 3);
});

test("mistakes in other surahs or outside the verse span do not count", () => {
  const q = buildRevisionQueue([range(1)], [miss("3:2", "red"), miss("2:11", "red")], "2026-12-19");
  assert.equal(q.items[0].mistakeWeight, 0);
});
