import { test } from "node:test";
import assert from "node:assert/strict";
import { getLocalPreferences } from "../src/lib/static-api";

test("legacy Mushaf fit defaults are promoted once, while later opt-outs are respected", () => {
  const values = new Map<string, string>();
  const storage = {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => { values.set(key, String(value)); },
    removeItem: (key: string) => { values.delete(key); },
  };
  const previousStorage = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  Object.defineProperty(globalThis, "localStorage", { value: storage, configurable: true });

  try {
    const preferencesKey = "tilawah-gh-v1:guest:prefs";
    values.set(preferencesKey, JSON.stringify({ workspaceId: "legacy", fitPageMode: false }));

    const migrated = getLocalPreferences();
    assert.equal(migrated.fitPageMode, true);
    assert.equal(JSON.parse(values.get(preferencesKey) ?? "{}").fitPageMode, true);

    values.set(preferencesKey, JSON.stringify({ ...migrated, fitPageMode: false }));
    assert.equal(getLocalPreferences().fitPageMode, false);
  } finally {
    if (previousStorage) Object.defineProperty(globalThis, "localStorage", previousStorage);
    else Reflect.deleteProperty(globalThis, "localStorage");
  }
});
