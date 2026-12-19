"use client";

import { EmailAuthProvider, GoogleAuthProvider, deleteUser, reauthenticateWithCredential, reauthenticateWithPopup, type User } from "@firebase/auth";
import { getFirebaseAuth } from "./firebase-client";
import { SYNC_KEYS, readWorkspace, type SyncKey } from "./firebase-workspace";

const LS_PREFIX = "tilawah-gh-v1:";

export class OwnsCircleError extends Error {
  constructor() { super("owns-circle"); this.name = "OwnsCircleError"; }
}

function docsRoot() {
  const project = getFirebaseAuth().app.options.projectId;
  if (!project) throw new Error("Firebase project is not configured");
  return `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(project)}/databases/(default)/documents`;
}

async function call(user: User, url: string, method = "GET") {
  const token = await user.getIdToken();
  return fetch(url, { method, headers: { Authorization: `Bearer ${token}` } });
}

/** Everything stored for the account, as one readable JSON file. */
export async function buildExport(user: User): Promise<{ filename: string; json: string }> {
  const prefix = `${LS_PREFIX}user:${user.uid}:`;
  let source: "cloud" | "this-device" = "cloud";
  const raw: Partial<Record<SyncKey, string>> = navigator.onLine ? await readWorkspace(user).catch(() => ({})) : {};
  if (!navigator.onLine || Object.keys(raw).length === 0) {
    source = "this-device";
    for (const key of SYNC_KEYS) {
      const value = localStorage.getItem(prefix + key);
      if (value !== null) raw[key] = value;
    }
  }
  const data: Record<string, unknown> = {};
  for (const key of SYNC_KEYS) {
    const value = raw[key];
    if (typeof value !== "string") continue;
    try { data[key] = JSON.parse(value); } catch { data[key] = value; }
  }
  const payload = {
    app: "Tilawah",
    exportedAt: new Date().toISOString(),
    source,
    account: { uid: user.uid, email: user.email, displayName: user.displayName, createdAt: user.metadata.creationTime ?? null },
    workspace: data,
  };
  return { filename: `tilawah-my-data-${new Date().toISOString().slice(0, 10)}.json`, json: JSON.stringify(payload, null, 2) };
}

export function downloadText(filename: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: "application/json" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function usesPassword(user: User) { return user.providerData.some((p) => p.providerId === "password"); }
export function usesGoogle(user: User) { return user.providerData.some((p) => p.providerId === "google.com"); }

/** Confirms it's really the owner before anything is deleted. */
export async function reauthenticate(user: User, password: string) {
  if (usesPassword(user) && user.email) {
    await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email, password));
  } else if (usesGoogle(user)) {
    await reauthenticateWithPopup(user, new GoogleAuthProvider());
  }
}

async function removeCircleMemberships(user: User) {
  const root = docsRoot();
  const res = await call(user, `${root}/users/${encodeURIComponent(user.uid)}/circles?pageSize=100`);
  if (res.status === 404) return;
  if (!res.ok) throw new Error(`Unable to read circles (${res.status})`);
  const body = await res.json() as { documents?: Array<{ name: string }> };
  const ids = (body.documents ?? []).map((d) => decodeURIComponent(d.name.split("/").pop() ?? "")).filter(Boolean);
  // Check ownership first so nothing is deleted if the user still owns a circle.
  for (const id of ids) {
    const circle = await call(user, `${root}/circles/${encodeURIComponent(id)}`);
    if (!circle.ok) continue;
    const doc = await circle.json() as { fields?: { ownerUid?: { stringValue?: string } } };
    if (doc.fields?.ownerUid?.stringValue === user.uid) throw new OwnsCircleError();
  }
  for (const id of ids) {
    await call(user, `${root}/circles/${encodeURIComponent(id)}/members/${encodeURIComponent(user.uid)}`, "DELETE");
    await call(user, `${root}/users/${encodeURIComponent(user.uid)}/circles/${encodeURIComponent(id)}`, "DELETE");
  }
}

async function removeWorkspace(user: User) {
  const root = docsRoot();
  for (const key of SYNC_KEYS) {
    const res = await call(user, `${root}/users/${encodeURIComponent(user.uid)}/workspace/${encodeURIComponent(key)}`, "DELETE");
    if (!res.ok && res.status !== 404) throw new Error(`Unable to delete ${key} (${res.status})`);
  }
}

function clearLocal(uid: string) {
  const prefix = `${LS_PREFIX}user:${uid}:`;
  const doomed: string[] = [];
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (key && (key.startsWith(prefix) || key === "tilawah:last-read")) doomed.push(key);
  }
  doomed.forEach((key) => localStorage.removeItem(key));
}

/**
 * Re-authenticates, removes circle memberships and cloud workspace data,
 * deletes the sign-in account, then clears this device's copy.
 * Circle ownership is checked before anything is removed.
 */
export async function deleteAccountAndData(user: User, password: string) {
  await reauthenticate(user, password);
  await removeCircleMemberships(user);
  await removeWorkspace(user);
  const uid = user.uid;
  await deleteUser(user);
  clearLocal(uid);
}
