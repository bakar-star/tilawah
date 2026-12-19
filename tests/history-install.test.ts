import { test } from "node:test";
import assert from "node:assert/strict";
import { buildReadingHistory } from "../src/lib/reading-history";
import { decideInstallPrompt, isIosSafari } from "../src/lib/install-hint";

const log = (date: string, versesRead: number, minutesRead = 0) => ({ date, versesRead, pagesRead: 0, minutesRead });

test("history is a week-by-week grid that ends today and has no streak field", () => {
  const h = buildReadingHistory([log("2026-12-19", 10, 5), log("2026-12-18", 40, 12), log("2026-12-01", 0)], "2026-12-19", 4);
  assert.equal(h.weeks.length, 4);
  assert.ok(h.weeks.every((w) => w.length === 7));
  assert.equal(h.daysRead, 2);
  assert.equal(h.totalVerses, 50);
  assert.equal(h.totalMinutes, 17);
  assert.equal(Object.keys(h).includes("streak"), false);
  const last = h.weeks[3];
  assert.equal(last[5]?.date, "2026-12-18");
  assert.equal(last[5]?.level, 3);
  assert.equal(last[6]?.date, "2026-12-19");
  assert.equal(last[6]?.level, 1);
  assert.equal(h.weeks[0][0]?.date, "2026-11-22");
});

test("days after today are empty and a zero-verse entry is not a day read", () => {
  const h = buildReadingHistory([log("2026-12-16", 0)], "2026-12-16", 1);
  assert.equal(h.weeks[0][3]?.level, 0);
  assert.equal(h.weeks[0][4], null);
  assert.equal(h.daysRead, 0);
});

const base = { canInstall: true, ios: false, standalone: false, visits: 3, dismissedAt: null, now: 1_800_000_000_000 };
test("install prompt waits for a second visit and respects dismissal", () => {
  assert.equal(decideInstallPrompt(base), "native");
  assert.equal(decideInstallPrompt({ ...base, visits: 1 }), "none");
  assert.equal(decideInstallPrompt({ ...base, standalone: true }), "none");
  assert.equal(decideInstallPrompt({ ...base, dismissedAt: base.now - 5 * 86_400_000 }), "none");
  assert.equal(decideInstallPrompt({ ...base, dismissedAt: base.now - 31 * 86_400_000 }), "native");
});

test("iOS Safari gets instructions because it has no install event", () => {
  assert.equal(decideInstallPrompt({ ...base, canInstall: false, ios: true }), "ios");
  assert.equal(decideInstallPrompt({ ...base, canInstall: false, ios: false }), "none");
  assert.equal(isIosSafari("Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) Safari/604.1"), true);
  assert.equal(isIosSafari("Mozilla/5.0 (iPhone) CriOS/120 Safari/604.1"), false);
});
