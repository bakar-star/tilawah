"use client";

import type { User } from "@firebase/auth";
import { getFirebaseAuth } from "./firebase-client";

export const SYNC_KEYS = ["prefs", "salah", "wirds", "hifz", "vocab", "threads", "bookmarks", "notes", "mistakes", "khatam", "history", "custom-mut"] as const;
export type SyncKey = typeof SYNC_KEYS[number];
const MAX_BYTES = 850_000;

type Document = { fields?: { json?: { stringValue?: string } }; updateTime?: string };
function baseUrl(user: User) {
  const project = getFirebaseAuth().app.options.projectId;
  if (!project) throw new Error("Firebase project is not configured");
  return `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(project)}/databases/(default)/documents/users/${encodeURIComponent(user.uid)}/workspace`;
}
async function request(user: User, url: string, init: RequestInit = {}) {
  const token = await user.getIdToken();
  return fetch(url, { ...init, headers: { ...init.headers, Authorization: `Bearer ${token}` } });
}
export type WorkspaceSnapshot = Partial<Record<SyncKey, { json: string; updateTime: string }>>;
export async function readWorkspaceSnapshot(user: User): Promise<WorkspaceSnapshot> {
  const values: WorkspaceSnapshot = {};
  let pageToken = "";
  do {
    const url = new URL(baseUrl(user));
    url.searchParams.set("pageSize", "100");
    if (pageToken) url.searchParams.set("pageToken", pageToken);
    const res = await request(user, url.toString());
    if (!res.ok) throw new Error(`Unable to load workspace (${res.status})`);
    const body = await res.json() as { documents?: Array<Document & { name: string }>; nextPageToken?: string };
    for (const doc of body.documents ?? []) {
      const key = decodeURIComponent(doc.name.split("/").pop() ?? "") as SyncKey;
      const json = doc.fields?.json?.stringValue;
      if (SYNC_KEYS.includes(key)) {
        if (typeof json !== "string" || !doc.updateTime) throw new Error("Invalid workspace document");
        JSON.parse(json);
        values[key] = { json, updateTime: doc.updateTime };
      }
    }
    pageToken = body.nextPageToken ?? "";
  } while (pageToken);
  return values;
}
export async function readWorkspace(user: User): Promise<Partial<Record<SyncKey, string>>> {
  const snapshot = await readWorkspaceSnapshot(user);
  return Object.fromEntries(Object.entries(snapshot).map(([key, value]) => [key, value.json]));
}
export async function readWorkspaceKey(user: User, key: SyncKey): Promise<{ json: string | null; updateTime: string | null }> {
  const res = await request(user, `${baseUrl(user)}/${encodeURIComponent(key)}`);
  if (res.status === 404) return { json: null, updateTime: null };
  if (!res.ok) throw new Error(`Unable to read workspace (${res.status})`);
  const doc = await res.json() as Document;
  const json = doc.fields?.json?.stringValue;
  if (typeof json !== "string" || !doc.updateTime) throw new Error("Invalid workspace document");
  JSON.parse(json);
  return { json, updateTime: doc.updateTime };
}
export async function writeWorkspaceRevision(user: User, key: SyncKey, json: string, updateTime: string | null): Promise<string | null> {
  if (new TextEncoder().encode(json).length > MAX_BYTES) throw new Error("Workspace data is too large to sync");
  JSON.parse(json);
  const url = new URL(`${baseUrl(user)}/${encodeURIComponent(key)}`);
  if (updateTime) url.searchParams.set("currentDocument.updateTime", updateTime);
  else url.searchParams.set("currentDocument.exists", "false");
  const res = await request(user, url.toString(), { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ fields: { json: { stringValue: json } } }) });
  if (res.status === 409 || res.status === 412) return null;
  if (res.status === 400) {
    const body = await res.clone().json().catch(() => null) as { error?: { status?: string } } | null;
    if (body?.error?.status === "FAILED_PRECONDITION") return null;
  }
  if (!res.ok) throw new Error(`Unable to save workspace (${res.status})`);
  const doc = await res.json() as Document;
  if (!doc.updateTime) throw new Error("Save response missing revision");
  return doc.updateTime;
}
export async function writeWorkspaceKey(user: User, key: SyncKey, json: string, updateTime: string | null): Promise<boolean> {
  return (await writeWorkspaceRevision(user, key, json, updateTime)) !== null;
}

export async function writeWorkspaceBatch(user: User, items: Array<{ key: SyncKey; json: string; updateTime: string | null }>): Promise<boolean> {
  if (!items.length) return true;
  const project = getFirebaseAuth().app.options.projectId;
  if (!project) throw new Error("Firebase project is not configured");
  const root = `projects/${project}/databases/(default)/documents`;
  const writes = items.map(({ key, json, updateTime }) => {
    if (new TextEncoder().encode(json).length > MAX_BYTES) throw new Error("Workspace data is too large to sync");
    JSON.parse(json);
    return { update: { name: `${root}/users/${user.uid}/workspace/${key}`, fields: { json: { stringValue: json } } }, currentDocument: updateTime ? { updateTime } : { exists: false } };
  });
  const res = await request(user, `https://firestore.googleapis.com/v1/${root}:commit`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ writes }) });
  if (res.status === 409 || res.status === 412) return false;
  if (res.status === 400) {
    const body = await res.clone().json().catch(() => null) as { error?: { status?: string } } | null;
    if (body?.error?.status === "FAILED_PRECONDITION") return false;
  }
  if (!res.ok) throw new Error(`Unable to import workspace (${res.status})`);
  return true;
}
