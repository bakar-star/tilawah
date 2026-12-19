import test from "node:test";
import assert from "node:assert/strict";
import { juzProgress } from "../src/lib/progress";

test("nothing read yet", () => assert.ok(juzProgress(1).every((x) => x === 0)));
test("first juz complete when on page 22", () => {
  const p = juzProgress(22);
  assert.equal(p[0], 1); assert.equal(p[1], 0);
});
test("halfway through juz 2 is fractional", () => {
  const p = juzProgress(32);
  assert.ok(p[1] > 0.45 && p[1] < 0.55);
});
test("whole mushaf", () => assert.ok(juzProgress(605).every((x) => x === 1)));
