import { test } from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_PREFERENCES, TRANSLATION_EDITIONS, translationDir } from "../src/lib/types";

test("every translation edition has a unique id, a source folder and a language code", () => {
  const ids = TRANSLATION_EDITIONS.map((e) => e.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const e of TRANSLATION_EDITIONS) {
    assert.match(e.code, /^[a-z]{2}$/, e.id);
    assert.equal(e.cdn, e.id === "sahih" ? "" : e.id, e.id);
    if (e.id !== "sahih") assert.match(e.id, /^[a-z]{3}-[a-z0-9]+$/, "id matches the source folder name");
  }
});

test("the bundled default stays available and more languages were added", () => {
  assert.ok(TRANSLATION_EDITIONS.some((e) => e.id === DEFAULT_PREFERENCES.translationEdition));
  assert.ok(new Set(TRANSLATION_EDITIONS.map((e) => e.lang)).size >= 20);
});

test("right-to-left languages are marked, others are not", () => {
  assert.equal(translationDir("ur"), "rtl");
  assert.equal(translationDir("fa"), "rtl");
  assert.equal(translationDir("ha"), "ltr");
  assert.equal(translationDir(undefined), "ltr");
});

test("tafsir defaults to Ibn Kathir", () => {
  assert.equal(DEFAULT_PREFERENCES.tafsirScholar, "ibnKathir");
});
