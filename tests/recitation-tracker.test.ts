import test from "node:test";
import assert from "node:assert/strict";
import { finalizeTracker, createTrackerState, reduceEvent, wordStatus, computeStats, listMistakes, restartFromAyah, type TrackerEvent } from "../src/lib/recitation/tracker";
import { wordKey, type PassageWord } from "../src/lib/recitation/words";

const passage: PassageWord[] = [];
for (const ayah of [1, 2]) for (let w = 1; w <= 3; w++) passage.push({ surah: 1, ayah, word: w, text: `w${ayah}${w}`, key: wordKey(1, ayah, w) });
const ref = (ayah: number, word: number) => ({ surah: 1, ayah, word });
const pos = (heard: ReturnType<typeof ref>, extra: Partial<TrackerEvent> = {}): TrackerEvent =>
  ({ type: "position", state: "locked", expected: heard, observed: [{ word: heard }], ...extra }) as TrackerEvent;
const run = (events: TrackerEvent[]) => events.reduce(reduceEvent, createTrackerState(passage));

test("locked position marks passed words and moves the cursor", () => {
  const s = run([pos(ref(1, 2))]);
  assert.equal(wordStatus(s, "1:1:1"), "matched");
  assert.equal(wordStatus(s, "1:1:2"), "current");
  assert.equal(wordStatus(s, "1:1:3"), "pending");
  assert.equal(wordStatus(s, "1:2:1"), "pending");
});

test("acquiring / ambiguous positions do not mark anything", () => {
  const s = run([{ type: "position", state: "ambiguous", expected: ref(1, 1), observed: [{ word: ref(2, 3) }] }]);
  assert.equal(computeStats(s).matched, 0);
});

test("withdrawn words go back to pending", () => {
  const s = run([pos(ref(1, 3)), pos(ref(1, 1), { withdrawn: [ref(1, 1), ref(1, 2)] })]);
  assert.equal(wordStatus(s, "1:1:2"), "pending");
  assert.equal(wordStatus(s, "1:1:1"), "current");
});

test("suspected is hidden, confirmed shows, resolved clears", () => {
  const base = { type: "checker", id: "c1", errorClass: "wrong_word", location: ref(1, 2), expected: "a", observed: "b" } as const;
  let s = run([pos(ref(1, 3)), { ...base, state: "suspected" }]);
  assert.equal(wordStatus(s, "1:1:2"), "matched");
  s = reduceEvent(s, { ...base, state: "confirmed" });
  assert.equal(wordStatus(s, "1:1:2"), "mistake");
  assert.equal(listMistakes(s)[0].kind, "wrong");
  s = reduceEvent(s, { ...base, state: "resolved" });
  assert.equal(wordStatus(s, "1:1:2"), "matched");
});

test("due omission shows while suspected; uncertain shows yellow", () => {
  let s = run([{ type: "checker", id: "o", state: "suspected", due: true, errorClass: "omitted_word", location: ref(1, 1) }]);
  assert.equal(wordStatus(s, "1:1:1"), "mistake");
  s = reduceEvent(s, { type: "checker", id: "o", state: "uncertain", errorClass: "omitted_word", location: ref(1, 1) });
  assert.equal(wordStatus(s, "1:1:1"), "uncertain");
});

test("pronunciation classes are ignored", () => {
  const s = run([{ type: "checker", id: "p", state: "confirmed", errorClass: "ghunna", location: ref(1, 1) }]);
  assert.equal(computeStats(s).mistakes, 0);
});

test("stats and restartFromAyah", () => {
  let s = run([
    pos(ref(1, 3)),
    { type: "checker", id: "m", state: "confirmed", errorClass: "omitted_word", location: ref(1, 2) },
  ]);
  let st = computeStats(s);
  assert.deepEqual([st.matched, st.mistakes, st.completedAyahs], [1, 1, 0]);
  assert.equal(st.accuracy, 0.5);
  s = restartFromAyah(s, 1);
  st = computeStats(s);
  assert.deepEqual([st.matched, st.mistakes], [0, 0]);
  assert.equal(s.cursor, "1:1:1");
});

test("finalize counts the word being heard when the mic stops", () => {
  let s = run([pos(ref(1, 3))]);
  assert.equal(wordStatus(s, "1:1:3"), "current");
  s = finalizeTracker(s);
  assert.equal(wordStatus(s, "1:1:3"), "matched");
  assert.equal(finalizeTracker(createTrackerState(passage)).passed["1:1:1"], undefined);
});
