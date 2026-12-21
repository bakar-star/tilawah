import { test } from "node:test";
import assert from "node:assert/strict";
import { computeStreak } from "../src/lib/streak";

const day = (date: string, versesRead = 5) => ({ date, versesRead, pagesRead: 0, minutesRead: 0 });

test("a streak counts consecutive days read", () => {
  const s = computeStreak([day("2026-12-19"), day("2026-12-20"), day("2026-12-21")], "2026-12-21");
  assert.equal(s.current, 3);
  assert.equal(s.readToday, true);
});

test("not reading yet today does not break yesterday's streak", () => {
  const s = computeStreak([day("2026-12-19"), day("2026-12-20")], "2026-12-21");
  assert.equal(s.current, 2);
  assert.equal(s.readToday, false);
});

test("a missed full day resets the current streak but keeps the best", () => {
  const s = computeStreak([day("2026-12-10"), day("2026-12-11"), day("2026-12-12"), day("2026-12-20")], "2026-12-21");
  assert.equal(s.current, 1);
  assert.equal(s.best, 3);
});

test("empty days and empty log count as nothing", () => {
  assert.equal(computeStreak([], "2026-12-21").current, 0);
  assert.equal(computeStreak([day("2026-12-21", 0)], "2026-12-21").readToday, false);
});

test("week strip spans the last seven days ending today", () => {
  const s = computeStreak([day("2026-12-21"), day("2026-12-18")], "2026-12-21");
  assert.equal(s.week.length, 7);
  assert.equal(s.week[0].date, "2026-12-15");
  assert.equal(s.week[6].today, true);
  assert.equal(s.daysThisWeek, 2);
});

test("streaks cross month and year boundaries", () => {
  const s = computeStreak([day("2026-12-30"), day("2026-12-31"), day("2027-01-01")], "2027-01-01");
  assert.equal(s.current, 3);
});
