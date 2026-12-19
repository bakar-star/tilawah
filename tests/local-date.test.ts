import { test } from "node:test";
import assert from "node:assert/strict";
import { localDateKey, localPeriodKey } from "../src/lib/local-date";

test("daily keys follow the device calendar rather than UTC", () => {
  const previous = process.env.TZ;
  try {
    process.env.TZ = "Asia/Jakarta";
    assert.equal(localDateKey(new Date("2026-12-17T18:00:00Z")), "2026-12-18");
    process.env.TZ = "America/Los_Angeles";
    assert.equal(localDateKey(new Date("2026-12-18T02:00:00Z")), "2026-12-17");
  } finally { process.env.TZ = previous; }
});

test("Friday periods roll over on local Friday", () => {
  const previous = process.env.TZ;
  try {
    process.env.TZ = "Asia/Dubai";
    assert.equal(localPeriodKey("friday", new Date("2026-12-17T19:59:00Z")), "fri-2026-12-11");
    assert.equal(localPeriodKey("friday", new Date("2026-12-17T20:00:00Z")), "fri-2026-12-18");
  } finally { process.env.TZ = previous; }
});
