import { test } from "node:test";
import assert from "node:assert/strict";
import { mergeValue, planGuestMerge } from "../src/lib/guest-merge";

test("lists keep the account's items and add only the guest's new ones", () => {
  const r = mergeValue("mistakes", [{ id: 1, n: "guest" }, { id: 2 }], [{ id: 1, n: "account" }]);
  assert.deepEqual(r.value, [{ id: 1, n: "account" }, { id: 2 }]);
  assert.equal(r.added, 1);
});

test("bookmarks and notes match on the verse, not the id", () => {
  const r = mergeValue("bookmarks", [{ id: 9, verseKey: "2:5" }, { id: 10, verseKey: "3:1" }], [{ id: 1, verseKey: "2:5" }]);
  assert.equal(r.added, 1);
  assert.deepEqual((r.value as Array<{ verseKey: string }>).map((b) => b.verseKey), ["2:5", "3:1"]);
});

test("history keeps the larger count for a shared day and adds new days", () => {
  const r = mergeValue("history", [
    { date: "2026-12-10", versesRead: 30, pagesRead: 2, minutesRead: 5 },
    { date: "2026-12-11", versesRead: 4, pagesRead: 0, minutesRead: 1 },
  ], [{ date: "2026-12-10", versesRead: 10, pagesRead: 5, minutesRead: 5 }]);
  assert.equal(r.added, 2);
  assert.deepEqual(r.value, [
    { date: "2026-12-11", versesRead: 4, pagesRead: 0, minutesRead: 1 },
    { date: "2026-12-10", versesRead: 30, pagesRead: 5, minutesRead: 5 },
  ]);
});

test("a khatam plan is only taken when the account has none", () => {
  const plan = { title: "g" };
  assert.deepEqual(mergeValue("khatam", plan, null), { value: plan, added: 1 });
  assert.equal(mergeValue("khatam", plan, { title: "a" }).added, 0);
});

test("starter items shared by guest and account are not offered for import", () => {
  const seeded = JSON.stringify([{ id: 1 }, { id: 2 }]);
  const store: Record<string, string> = { "guest:hifz": seeded, "account:hifz": seeded, "guest:notes": JSON.stringify([{ id: 5, verseKey: "1:1" }]) };
  const plan = planGuestMerge((scope, key) => store[`${scope}:${key}`] ?? null);
  assert.deepEqual(plan.changes.map((c) => c.key), ["notes"]);
  assert.equal(plan.total, 1);
});

test("corrupt guest data is ignored rather than crashing", () => {
  assert.equal(planGuestMerge((scope) => (scope === "guest" ? "{oops" : null)).total, 0);
});
