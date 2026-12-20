import { test } from "node:test";
import assert from "node:assert/strict";
import { ALL_ITEMS, parseFavourites, readAdhkarCounts, searchItems, toggleFavourite, writeAdhkarCounts } from "../src/lib/adhkar-tools";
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

test("morning and evening adhkar counts persist safely for the current day", () => {
  const previousWindow = Object.getOwnPropertyDescriptor(globalThis, "window");
  const values = new Map<string, string>();
  const storage = {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => { values.set(key, value); },
  };
  Object.defineProperty(globalThis, "window", { configurable: true, value: { localStorage: storage } });
  try {
    writeAdhkarCounts("morning", { kursi: 1, ikhlas: 2 });
    assert.deepEqual(readAdhkarCounts("morning"), { kursi: 1, ikhlas: 2 });
    assert.deepEqual(readAdhkarCounts("evening"), {});
    const key = [...values.keys()][0];
    assert.match(key, /^tilawah:adhkar:\d{4}-\d{2}-\d{2}:morning$/);
    values.set(key, "{bad");
    assert.deepEqual(readAdhkarCounts("morning"), {});
  } finally {
    if (previousWindow) Object.defineProperty(globalThis, "window", previousWindow);
    else Reflect.deleteProperty(globalThis, "window");
  }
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

import { CATS } from "../src/lib/adhkar";

test("every category has duas and every dua is complete and uniquely identified", () => {
  const ids = ALL_ITEMS.map((d) => d.id);
  assert.equal(new Set(ids).size, ids.length, "duplicate id");
  for (const c of CATS) assert.ok(ALL_ITEMS.some((d) => d.cat === c.id), `${c.id} is empty`);
  assert.ok(CATS.length >= 18);
  for (const d of ALL_ITEMS) {
    assert.ok(d.ar && d.en && d.source, `${d.id} is missing text`);
    assert.ok(Number.isInteger(d.count) && d.count >= 1, `${d.id} count`);
    // Arabic field is Arabic script, marks and punctuation only, which catches pasted Latin or stray characters.
    assert.match(d.ar, /^[\u0600-\u06FF\u0750-\u077F\s،.؟:؛()\-]+$/u, `${d.id} has non-Arabic characters`);
    if (d.id !== "salam") assert.ok(!d.ar.includes("  "), `${d.id} double space`);
  }
});
