import { test } from "node:test";
import assert from "node:assert/strict";
import type { User } from "@firebase/auth";
import { installStaticApiInterceptor, isWorkspaceReadOnly, selectWorkspace } from "../src/lib/static-api";

// Exercise the client interceptor without a network or Firebase credentials.
test("a cached account can read offline but cannot change or import personal data", async () => {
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
  });
  Object.defineProperty(globalThis, "window", { value: fakeWindow, configurable: true });
  Object.defineProperty(globalThis, "localStorage", { value: storage, configurable: true });
  Object.defineProperty(globalThis, "navigator", { value: { onLine: false }, configurable: true });
  data.set("tilawah-gh-v1:user:offline-user:workspace-cached", "1");
  data.set("tilawah-gh-v1:user:offline-user:notes", JSON.stringify([{ id: 12, content: "cached" }]));
  const user = { uid: "offline-user" } as User;
  await selectWorkspace(user);
  assert.equal(isWorkspaceReadOnly(), true);
  installStaticApiInterceptor();
  const read = await fakeWindow.fetch("/api/notes");
  assert.equal(read.status, 200);
  assert.equal((await read.json()).notes[0].content, "cached");
  let errors = 0;
  events.addEventListener("tilawah:sync-error", () => { errors++; });
  for (const path of ["/api/notes", "/api/preferences", "/api/backup"]) {
    const response = await fakeWindow.fetch(path, { method: "POST", body: "{}" });
    assert.equal(response.status, 503, path);
  }
  assert.equal(errors, 3);
  assert.equal(JSON.parse(data.get("tilawah-gh-v1:user:offline-user:notes")!)[0].content, "cached");
});
