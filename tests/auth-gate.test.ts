import { test } from "node:test";
import assert from "node:assert/strict";
import { getBootView, canOpenCachedWorkspace, type BootState } from "../src/lib/auth-gate";

const initial: BootState = { ready: false, key: "", error: "", signedOut: false };
test("blocks the app while authentication and workspace loading are pending", () => {
  assert.equal(getBootView(initial), "loading");
  assert.equal(getBootView({ ...initial, key: "user-id" }), "loading");
});
test("opens the guest workspace when signed out", () => {
  assert.equal(getBootView({ ...initial, ready: true, signedOut: true }), "app");
  assert.equal(getBootView({ ...initial, ready: true }), "app");
});
test("handles a loaded authenticated workspace and errors", () => {
  assert.equal(getBootView({ ...initial, ready: true, key: "user-id" }), "app");
  assert.equal(getBootView({ ...initial, ready: true, key: "user-id", error: "offline" }), "error");
});

test("offline workspace access requires an existing account-specific cache", () => {
  assert.equal(canOpenCachedWorkspace(false, "1"), true);
  assert.equal(canOpenCachedWorkspace(false, null), false);
  assert.equal(canOpenCachedWorkspace(true, "1"), false);
});
