import { test } from "node:test";
import assert from "node:assert/strict";
import { getBootView, canOpenCachedWorkspace, type BootState } from "../src/lib/auth-gate";

const initial: BootState = { ready: false, key: "", error: "", signedOut: false };
test("blocks the app while authentication and workspace loading are pending", () => {
  assert.equal(getBootView(initial), "loading");
  assert.equal(getBootView({ ...initial, key: "user-id" }), "loading");
});
test("requires an account when signed out and after sign-out", () => {
  assert.equal(getBootView({ ...initial, ready: true, signedOut: true }), "auth");
  assert.equal(getBootView({ ...initial, ready: true }), "auth");
});
test("only opens the app for a loaded authenticated workspace", () => {
  assert.equal(getBootView({ ...initial, ready: true, key: "user-id" }), "app");
  assert.equal(getBootView({ ...initial, ready: true, key: "user-id", error: "offline" }), "error");
});

test("offline workspace access requires an existing account-specific cache", () => {
  assert.equal(canOpenCachedWorkspace(false, "1"), true);
  assert.equal(canOpenCachedWorkspace(false, null), false);
  assert.equal(canOpenCachedWorkspace(true, "1"), false);
});
