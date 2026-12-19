import test from "node:test";
import assert from "node:assert/strict";
import { matchRecitation } from "../src/lib/recite-match";

const fatiha1 = ["بِسْمِ", "ٱللَّهِ", "ٱلرَّحْمَٰنِ", "ٱلرَّحِيمِ"];

test("full recitation without diacritics matches every word", () => {
  const r = matchRecitation(fatiha1, ["بسم", "الله", "الرحمن", "الرحيم"]);
  assert.equal(r.progress, 1);
});
test("unrelated speech does not match", () => {
  assert.equal(matchRecitation(fatiha1, ["مرحبا", "بكم", "اليوم"]).progress, 0);
});
test("one skipped word is tolerated but not counted", () => {
  const r = matchRecitation(fatiha1, ["بسم", "الرحمن", "الرحيم"]);
  assert.deepEqual(r.matched, [true, false, true, true]);
});
test("small recognition error is forgiven on longer words", () => {
  assert.ok(matchRecitation(fatiha1, ["بسم", "الله", "الرحمان", "الرحيم"]).progress === 1);
});
test("order matters: a later verse's words do not unlock this one", () => {
  assert.ok(matchRecitation(fatiha1, ["الرحيم"]).progress < 0.5);
});
