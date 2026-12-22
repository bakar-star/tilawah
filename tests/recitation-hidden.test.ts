import test from "node:test";
import assert from "node:assert/strict";
import { pickHidden } from "../src/lib/recitation/hidden";
import { wordKey, type PassageWord } from "../src/lib/recitation/words";

const passage: PassageWord[] = [];
for (const ayah of [1, 2, 3, 4]) for (let w = 1; w <= 5; w++) passage.push({ surah: 1, ayah, word: w, text: "x", key: wordKey(1, ayah, w) });

test("hides the requested share, deterministic per seed, keeping cues", () => {
  const a = pickHidden(passage, { share: 0.5, wholeAyahs: false, cue: true, seed: 7 });
  const b = pickHidden(passage, { share: 0.5, wholeAyahs: false, cue: true, seed: 7 });
  assert.deepEqual([...a].sort(), [...b].sort());
  assert.equal(a.size, 8); // 16 non-cue words * 0.5
  for (const k of a) assert.ok(!k.endsWith(":1"));
  assert.notDeepEqual([...a].sort(), [...pickHidden(passage, { share: 0.5, wholeAyahs: false, cue: true, seed: 8 })].sort());
});
test("whole-ayah mode hides complete ayahs", () => {
  const h = pickHidden(passage, { share: 0.5, wholeAyahs: true, cue: true, seed: 3 });
  assert.equal(h.size, 10);
  const ayahs = new Set([...h].map((k) => k.split(":")[1]));
  assert.equal(ayahs.size, 2);
});
test("never hides nothing when share > 0", () => {
  assert.ok(pickHidden(passage, { share: 0.01, wholeAyahs: false, cue: false, seed: 1 }).size >= 1);
});
