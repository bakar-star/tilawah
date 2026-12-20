import { test } from "node:test";
import assert from "node:assert/strict";
import { daysBetween, isDue, scheduleReview } from "../src/lib/srs";

const fresh = { easeFactor: 2.5, intervalDays: 1 };

test("the next review is counted from the person's local day, even just after midnight", () => {
  // 00:30 local on 20 Dec. In a time zone ahead of UTC that is still 19 Dec in UTC.
  const r = scheduleReview(fresh, 5, new Date(2026, 11, 20, 0, 30));
  assert.equal(r.intervalDays, 4);
  assert.equal(r.nextReviewDate, "2026-12-24");
});

test("late evening local time does not slip into the next day either", () => {
  const r = scheduleReview(fresh, 1, new Date(2026, 11, 19, 23, 45));
  assert.equal(r.nextReviewDate, "2026-12-20");
});

test("intervals cross month and year ends", () => {
  const r = scheduleReview({ easeFactor: 2.5, intervalDays: 10 }, 5, new Date(2026, 11, 30, 9));
  assert.ok(r.intervalDays >= 14);
  assert.match(r.nextReviewDate, /^2027-01-/);
  assert.equal(r.srsStage, "manzil");
});

test("a failed recall resets to one day and lowers ease but never below 1.3", () => {
  const r = scheduleReview({ easeFactor: 1.3, intervalDays: 30 }, 1, new Date(2026, 5, 1));
  assert.equal(r.intervalDays, 1);
  assert.equal(r.easeFactor, 1.3);
  assert.equal(r.confidence, "new");
});

test("due means the local calendar day has arrived", () => {
  assert.equal(isDue("2026-12-20", "2026-12-20"), true);
  assert.equal(isDue("2026-12-21", "2026-12-20"), false);
  assert.equal(isDue("garbage", "2026-12-20"), true);
});

test("day counts ignore time zones and daylight saving", () => {
  assert.equal(daysBetween("2026-03-01", "2026-03-31"), 30);
  assert.equal(daysBetween("2026-12-31", "2027-01-01"), 1);
  assert.equal(daysBetween("2026-12-20", "2026-12-19"), -1);
});
