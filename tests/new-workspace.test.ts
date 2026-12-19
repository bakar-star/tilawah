import { test } from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_PREFERENCES } from "../src/lib/types";

test("a fresh workspace has no fictitious last-read or ribbon", () => {
  assert.equal(DEFAULT_PREFERENCES.lastReadAt, "");
  assert.equal(DEFAULT_PREFERENCES.lastReadVerseKey, "");
  assert.equal(DEFAULT_PREFERENCES.ribbonVerseKey, "");
  assert.equal(DEFAULT_PREFERENCES.lastReadSurahId, 1);
});
