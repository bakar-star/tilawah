import { test } from "node:test";
import assert from "node:assert/strict";
import { ALL_ITEMS, parseFavourites, searchItems, toggleFavourite } from "../src/lib/adhkar-tools";
import { parseTasbih, reset, tap, undo } from "../src/lib/tasbih";

test("search finds duas by transliteration, meaning, Arabic and category", () => {
  assert.ok(searchItems("kursi").some((d) => d.id === "kursi"));
  assert.ok(searchItems("Ahyana").length > 0, "transliteration, any case");
  assert.ok(searchItems("travel").length > 0, "category label");
  assert.ok(searchItems("الْقَيُّومُ").some((d) => d.id === "kursi"), "Arabic with marks");
  assert.ok(searchItems("اللَّهُمَّ").length > 5, "diacritics are ignored");
  assert.equal(searchItems("zzzzqq").length, 0);
  assert.equal(searchItems("   ").length, ALL_ITEMS.length);
});

test("every word must match, so extra words narrow the list", () => {
  assert.ok(searchItems("sleep allahumma").length <= searchItems("sleep").length);
});

test("favourites are parsed defensively and toggle cleanly", () => {
  assert.deepEqual(parseFavourites(null), []);
  assert.deepEqual(parseFavourites("{bad"), []);
  assert.deepEqual(parseFavourites('["a",3,"a","b"]'), ["a", "b"]);
  assert.deepEqual(toggleFavourite(["a"], "b"), ["a", "b"]);
  assert.deepEqual(toggleFavourite(["a", "b"], "a"), ["b"]);
});

test("tasbih counts, reports the target once, undoes and resets", () => {
  let s = { count: 32, target: 33 };
  const first = tap(s); assert.equal(first.reached, true); s = first.state;
  assert.equal(tap(s).reached, false);
  assert.equal(undo({ count: 0, target: 0 }).count, 0);
  assert.equal(reset({ count: 9, target: 99 }).count, 0);
  assert.equal(tap({ count: 5, target: 0 }).reached, false);
});

test("saved tasbih state is validated", () => {
  assert.deepEqual(parseTasbih(null), { count: 0, target: 0 });
  assert.deepEqual(parseTasbih('{"count":-4,"target":7}'), { count: 0, target: 0 });
  assert.deepEqual(parseTasbih('{"count":12,"target":33}'), { count: 12, target: 33 });
});
