import { test } from "node:test";
import assert from "node:assert/strict";
import type { User } from "@firebase/auth";
import { initWorkspaceSync, workspaceRequest, isWorkspaceReadOnly, selectWorkspace, flushPendingWorkspace, conflictedWorkspaceKeys, oversizedWorkspaceKeys } from "../src/lib/static-api";

// Exercise the client interceptor without a network or Firebase credentials.
test("a cached account can make local edits offline and retains pending sync", async () => {
  const data = new Map<string, string>();
  const storage = {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => { data.set(key, String(value)); },
    removeItem: (key: string) => { data.delete(key); },
  };
  const events = new EventTarget();
  const networkFetch: typeof fetch = async () => { throw new Error("Unexpected network request"); };
  const fakeWindow = Object.assign(events, {
    location: { origin: "https://tilawah.test" },
    fetch: networkFetch,
    setTimeout,
  });
  Object.defineProperty(globalThis, "window", { value: fakeWindow, configurable: true });
  Object.defineProperty(globalThis, "localStorage", { value: storage, configurable: true });
  Object.defineProperty(globalThis, "navigator", { value: { onLine: false }, configurable: true });
  data.set("tilawah-gh-v1:user:offline-user:workspace-cached", "1");
  data.set("tilawah-gh-v1:user:offline-user:notes", JSON.stringify([{ id: 12, content: "cached" }]));
  const user = { uid: "offline-user", getIdToken: async () => "test-token" } as User;
  await selectWorkspace(user);
  assert.equal(isWorkspaceReadOnly(), false);
  initWorkspaceSync();
  const read = await workspaceRequest("/api/notes");
  assert.equal(read.status, 200);
  assert.equal((await read.json()).notes[0].content, "cached");
  const response = await workspaceRequest("/api/notes", { method: "POST", body: JSON.stringify({ verseKey: "1:1", note: "Saved offline" }) });
  assert.equal(response.status, 200);
  assert.equal((await response.json()).notes[0].note, "Saved offline");
  const saved = JSON.parse(data.get("tilawah-gh-v1:user:offline-user:sync-state")!);
  assert.equal(saved.notes.pending, true);
  assert.equal(JSON.parse(data.get("tilawah-gh-v1:user:offline-user:notes")!)[0].note, "Saved offline");
  const backup = await workspaceRequest("/api/backup", { method: "POST", body: "{}" });
  assert.equal(backup.status, 409);
  const originalFetch = globalThis.fetch;
  Object.defineProperty(globalThis, "navigator", { value: { onLine: true }, configurable: true });
  let writes = 0;
  globalThis.fetch = async (_input, init) => {
    if (init?.method === "PATCH") { writes++; return Response.json({ updateTime: "2026-12-20T10:00:00Z" }); }
    return Response.json({ fields: { json: { stringValue: JSON.stringify([{ id: 12, content: "cached" }]) } }, updateTime: "2026-12-19T10:00:00Z" });
  };
  try {
    await flushPendingWorkspace();
    assert.equal(writes, 1);
    assert.equal(JSON.parse(data.get("tilawah-gh-v1:user:offline-user:sync-state")!).notes.pending, false);
    // A later conditional-write conflict must preserve the local edit.
    Object.defineProperty(globalThis, "navigator", { value: { onLine: false }, configurable: true });
    await workspaceRequest("/api/notes", { method: "POST", body: JSON.stringify({ verseKey: "1:1", note: "New local edit" }) });
    Object.defineProperty(globalThis, "navigator", { value: { onLine: true }, configurable: true });
    globalThis.fetch = async () => new Response(null, { status: 412 });
    await flushPendingWorkspace();
    assert.deepEqual(conflictedWorkspaceKeys(), ["notes"]);
    assert.equal(JSON.parse(data.get("tilawah-gh-v1:user:offline-user:notes")!)[0].note, "New local edit");
    const state = JSON.parse(data.get("tilawah-gh-v1:user:offline-user:sync-state")!);
    state.history = { base: null, revision: null, pending: true };
    data.set("tilawah-gh-v1:user:offline-user:sync-state", JSON.stringify(state));
    data.set("tilawah-gh-v1:user:offline-user:history", JSON.stringify("x".repeat(850001)));
    await flushPendingWorkspace();
    assert.deepEqual(oversizedWorkspaceKeys(), ["history"]);
    assert.equal(JSON.parse(data.get("tilawah-gh-v1:user:offline-user:sync-state")!).history.pending, true);
  } finally { globalThis.fetch = originalFetch; }
});
