import { test, afterEach } from "node:test";
import assert from "node:assert/strict";
import type { User } from "@firebase/auth";
import { readWorkspaceKey, writeWorkspaceKey, writeWorkspaceBatch } from "../src/lib/firebase-workspace";

const originalFetch = globalThis.fetch;
afterEach(() => { globalThis.fetch = originalFetch; });
const user = { uid: "test-user", getIdToken: async () => "test-token" } as User;

test("missing workspace document is treated as empty", async () => {
  globalThis.fetch = async () => new Response(null, { status: 404 });
  assert.deepEqual(await readWorkspaceKey(user, "notes"), { json: null, updateTime: null });
});

test("conditional save sends an authorization token and revision", async () => {
  globalThis.fetch = async (input, init) => {
    const url = new URL(String(input));
    assert.equal(url.searchParams.get("currentDocument.updateTime"), "2026-01-01T00:00:00.000Z");
    assert.equal((init?.headers as Record<string, string>).Authorization, "Bearer test-token");
    assert.equal(JSON.parse(String(init?.body)).fields.json.stringValue, "[]");
    return Response.json({ updateTime: "2026-01-02T00:00:00.000Z" });
  };
  assert.equal(await writeWorkspaceKey(user, "notes", "[]", "2026-01-01T00:00:00.000Z"), true);
});

test("conflicting update is rejected instead of overwriting", async () => {
  globalThis.fetch = async () => Response.json({ error: { status: "FAILED_PRECONDITION" } }, { status: 400 });
  assert.equal(await writeWorkspaceKey(user, "notes", "[]", "2026-01-01T00:00:00.000Z"), false);
});

test("backup uses one conditional commit", async () => {
  globalThis.fetch = async (input, init) => {
    assert.match(String(input), /documents:commit$/);
    const body = JSON.parse(String(init?.body));
    assert.equal(body.writes.length, 2);
    assert.deepEqual(body.writes[0].currentDocument, { exists: false });
    assert.deepEqual(body.writes[1].currentDocument, { updateTime: "2026-01-01T00:00:00.000Z" });
    return Response.json({});
  };
  assert.equal(await writeWorkspaceBatch(user, [
    { key: "notes", json: "[]", updateTime: null },
    { key: "prefs", json: "{}", updateTime: "2026-01-01T00:00:00.000Z" },
  ]), true);
});
