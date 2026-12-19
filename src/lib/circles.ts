"use client";

import type { User } from "@firebase/auth";
import { getFirebaseAuth } from "./firebase-client";
import { localDateKey } from "./local-date";
import type { ReadingLogDTO } from "./types";

/**
 * Private circles: a small invite-only group with one shared weekly page goal.
 *
 * Privacy contract (see docs/circles-plan.md and firestore.rules):
 * - The only per-member signal that ever leaves the device is `reachedGoal`
 *   (true/false) plus the `weekStart` it belongs to. Page counts, verses read
 *   and notes stay on the device; they are only used locally to decide
 *   whether this member has reached the goal.
 * - Invite codes are long random strings, expire within 7 days, and are
 *   never listed or read back by clients (enforced in Firestore rules).
 * - The UI only ever shows the aggregate ("3 of 5 reached this week's
 *   goal"), never who has or has not reached it.
 */

export const CIRCLE_INVITE_TTL_DAYS = 7;
export const CIRCLE_NAME_MAX_LENGTH = 40;
export const CIRCLE_GOAL_MAX_PAGES = 604;

export interface CircleDoc {
  id: string;
  name: string;
  ownerUid: string;
  weeklyGoalPages: number;
  createdAt: string;
}

export interface MemberDoc {
  uid: string;
  joinedAt: string;
  weekStart: string;
  reachedGoal: boolean;
}

export interface CircleSummary {
  circle: CircleDoc;
  memberCount: number;
  reachedCount: number;
  weekStart: string;
  myReachedGoal: boolean;
  isOwner: boolean;
}

export interface CircleDetail extends CircleSummary {
  members: MemberDoc[];
}

// ---------------------------------------------------------------------------
// Pure helpers (weekly rollover, aggregation, ids, invite links)
// ---------------------------------------------------------------------------

/** Monday of the local week containing `date`, as a YYYY-MM-DD key. */
export function weekStartKey(date = new Date()): string {
  const day = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const mondayOffset = (day.getDay() + 6) % 7; // Monday = 0 ... Sunday = 6
  day.setDate(day.getDate() - mondayOffset);
  return localDateKey(day);
}

/** Pages read on this device since `weekStart` (YYYY-MM-DD keys compare lexicographically). */
export function pagesReadSince(log: readonly ReadingLogDTO[], weekStart: string): number {
  return log.reduce((total, entry) => (entry.date >= weekStart ? total + Math.max(0, entry.pagesRead || 0) : total), 0);
}

/** True when this device's reading log already meets the weekly goal. */
export function reachedGoalFromLog(
  log: readonly ReadingLogDTO[],
  weekStart: string,
  weeklyGoalPages: number,
): boolean {
  return weeklyGoalPages > 0 && pagesReadSince(log, weekStart) >= weeklyGoalPages;
}

/**
 * Weekly rollover: the patch to apply to a member document the first time it
 * is opened in a new week, or when the device log newly shows the goal met.
 * Returns null when nothing needs to be written. Within a week `reachedGoal`
 * is monotonic: once true it is never set back to false.
 */
export function rolloverPatch(
  current: { weekStart: string; reachedGoal: boolean },
  currentWeekStart: string,
  reachedNow: boolean,
): { weekStart: string; reachedGoal: boolean } | null {
  if (current.weekStart !== currentWeekStart) {
    return { weekStart: currentWeekStart, reachedGoal: reachedNow };
  }
  if (reachedNow && !current.reachedGoal) {
    return { weekStart: currentWeekStart, reachedGoal: true };
  }
  return null;
}

/**
 * Aggregate for the encouragement line. Members who have not opened their
 * circle yet this week carry a stale `weekStart` and count as not reached,
 * but still count toward the total.
 */
export function summarizeWeek(
  members: readonly { weekStart: string; reachedGoal: boolean }[],
  currentWeekStart: string,
): { total: number; reached: number } {
  return {
    total: members.length,
    reached: members.filter((m) => m.weekStart === currentWeekStart && m.reachedGoal).length,
  };
}

export function encouragementLine(total: number, reached: number): string {
  return `${reached} of ${total} reached this week's goal`;
}

const ID_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";

export function newCircleId(): string {
  const bytes = new Uint8Array(20);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => ID_ALPHABET[b % ID_ALPHABET.length]).join("");
}

/** Long, unguessable invite code (32 random bytes, base64url => 43 chars). */
export function newInviteCode(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function buildInviteLink(origin: string, basePath: string, circleId: string, code: string): string {
  return `${origin}${basePath}/circles/join?circle=${encodeURIComponent(circleId)}&code=${encodeURIComponent(code)}`;
}

export function parseInviteLink(url: string): { circleId: string; code: string } | null {
  try {
    const params = new URL(url).searchParams;
    const circleId = params.get("circle") ?? "";
    const code = params.get("code") ?? "";
    return circleId && code ? { circleId, code } : null;
  } catch {
    return null;
  }
}

/** Validates circle create/edit input the same way firestore.rules does. */
export function validateCircleInput(name: string, weeklyGoalPages: number): { name: string; weeklyGoalPages: number } {
  const trimmed = name.trim();
  if (!trimmed) throw new Error("Give your circle a name.");
  if (trimmed.length > CIRCLE_NAME_MAX_LENGTH) {
    throw new Error(`Circle names can be at most ${CIRCLE_NAME_MAX_LENGTH} characters.`);
  }
  if (!Number.isInteger(weeklyGoalPages) || weeklyGoalPages < 1 || weeklyGoalPages > CIRCLE_GOAL_MAX_PAGES) {
    throw new Error(`The weekly goal must be between 1 and ${CIRCLE_GOAL_MAX_PAGES} pages.`);
  }
  return { name: trimmed, weeklyGoalPages };
}

// ---------------------------------------------------------------------------
// Firestore REST client (same pattern as firebase-workspace.ts)
// ---------------------------------------------------------------------------

type Fields = Record<string, { stringValue?: string; integerValue?: string; booleanValue?: boolean; timestampValue?: string }>;
type RestDocument = { name: string; fields?: Fields };

const str = (value: string) => ({ stringValue: value });
const int = (value: number) => ({ integerValue: String(value) });
const bool = (value: boolean) => ({ booleanValue: value });
const ts = (value: Date) => ({ timestampValue: value.toISOString() });

function stringField(fields: Fields | undefined, key: string): string {
  const value = fields?.[key]?.stringValue;
  if (typeof value !== "string") throw new Error(`Invalid circle document (missing ${key})`);
  return value;
}

function documentsRoot(user: User): string {
  const project = getFirebaseAuth().app.options.projectId;
  if (!project) throw new Error("Firebase project is not configured");
  return `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(project)}/databases/(default)/documents`;
}

/** Resource-name prefix for :commit writes. This is NOT a URL: Firestore
 * expects names like "projects/<id>/databases/(default)/documents/..." and
 * rejects full API URLs with 400 INVALID_ARGUMENT. */
function documentsPath(user: User): string {
  const project = getFirebaseAuth().app.options.projectId;
  if (!project) throw new Error("Firebase project is not configured");
  return `projects/${project}/databases/(default)/documents`;
}

async function request(user: User, url: string, init: RequestInit = {}): Promise<Response> {
  const token = await user.getIdToken();
  return fetch(url, { ...init, headers: { ...init.headers, Authorization: `Bearer ${token}` } });
}

function permissionError(status: number): Error {
  return new Error(
    status === 403
      ? "Tilawah could not read or change that circle. The circle rules may not be deployed yet, or you are no longer a member."
      : `Circle request failed (${status}). Check your connection and try again.`,
  );
}

async function commit(user: User, writes: unknown[]): Promise<void> {
  const res = await request(user, `${documentsRoot(user)}:commit`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ writes }),
  });
  if (!res.ok) {
    const detail = await res.text().then((text) => {
      try {
        const parsed = JSON.parse(text) as { error?: { message?: unknown } };
        return typeof parsed.error?.message === "string" ? parsed.error.message : text;
      } catch {
        return text;
      }
    }).catch(() => "");
    const base = permissionError(res.status).message;
    throw new Error(detail ? `${base} (${detail.slice(0, 300)})` : base);
  }
}

/** GET one document; 404/403 (not a member, or deleted) resolve to null. */
async function getDocument(user: User, path: string): Promise<RestDocument | null> {
  const res = await request(user, `${documentsRoot(user)}/${path}`);
  if (res.status === 404 || res.status === 403) return null;
  if (!res.ok) throw permissionError(res.status);
  return (await res.json()) as RestDocument;
}

async function listCollection(user: User, path: string): Promise<RestDocument[]> {
  const docs: RestDocument[] = [];
  let pageToken = "";
  do {
    const url = new URL(`${documentsRoot(user)}/${path}`);
    url.searchParams.set("pageSize", "100");
    if (pageToken) url.searchParams.set("pageToken", pageToken);
    const res = await request(user, url.toString());
    if (!res.ok) throw permissionError(res.status);
    const body = (await res.json()) as { documents?: RestDocument[]; nextPageToken?: string };
    docs.push(...(body.documents ?? []));
    pageToken = body.nextPageToken ?? "";
  } while (pageToken);
  return docs;
}

async function deleteDocument(user: User, path: string): Promise<void> {
  const res = await request(user, `${documentsRoot(user)}/${path}`, { method: "DELETE" });
  if (res.status === 404) return; // already gone
  if (!res.ok) throw permissionError(res.status);
}

function toCircle(doc: RestDocument): CircleDoc {
  const goal = Number(doc.fields?.weeklyGoalPages?.integerValue);
  return {
    id: decodeURIComponent(doc.name.split("/").pop() ?? ""),
    name: stringField(doc.fields, "name"),
    ownerUid: stringField(doc.fields, "ownerUid"),
    weeklyGoalPages: Number.isFinite(goal) ? goal : 0,
    createdAt: doc.fields?.createdAt?.timestampValue ?? "",
  };
}

function toMember(doc: RestDocument): MemberDoc {
  return {
    uid: decodeURIComponent(doc.name.split("/").pop() ?? ""),
    joinedAt: doc.fields?.joinedAt?.timestampValue ?? "",
    weekStart: doc.fields?.weekStart?.stringValue ?? "",
    reachedGoal: doc.fields?.reachedGoal?.booleanValue === true,
  };
}

// ---------------------------------------------------------------------------
// Circle operations
// ---------------------------------------------------------------------------

/**
 * Creates a circle, the owner's member document and the owner's membership
 * index in one batch commit. The member create relies on `getAfter` in the
 * rules to see the circle created alongside it (see docs/circles-plan.md).
 */
export async function createCircle(user: User, name: string, weeklyGoalPages: number): Promise<string> {
  const valid = validateCircleInput(name, weeklyGoalPages);
  const root = documentsPath(user);
  const circleId = newCircleId();
  const now = new Date();
  await commit(user, [
    {
      update: {
        name: `${root}/circles/${circleId}`,
        fields: {
          name: str(valid.name),
          ownerUid: str(user.uid),
          weeklyGoalPages: int(valid.weeklyGoalPages),
          createdAt: ts(now),
        },
      },
      currentDocument: { exists: false },
    },
    {
      update: {
        name: `${root}/circles/${circleId}/members/${user.uid}`,
        fields: { joinedAt: ts(now), weekStart: str(weekStartKey(now)), reachedGoal: bool(false) },
      },
      currentDocument: { exists: false },
    },
    {
      update: { name: `${root}/users/${user.uid}/circles/${circleId}`, fields: { joinedAt: ts(now) } },
      currentDocument: { exists: false },
    },
  ]);
  return circleId;
}

/** Creates an invite that expires in 7 days. Codes are never listed back. */
export async function createInvite(user: User, circleId: string): Promise<{ code: string; expiresAt: string }> {
  const root = documentsRoot(user);
  const expiresAt = new Date(Date.now() + CIRCLE_INVITE_TTL_DAYS * 24 * 60 * 60 * 1000);
  for (let attempt = 0; attempt < 3; attempt++) {
    const code = newInviteCode();
    const url = new URL(`${root}/circleInvites/${encodeURIComponent(code)}`);
    url.searchParams.set("currentDocument.exists", "false");
    const res = await request(user, url.toString(), {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ fields: { circleId: str(circleId), expiresAt: ts(expiresAt) } }),
    });
    if (res.ok) return { code, expiresAt: expiresAt.toISOString() };
    if (res.status === 409 || res.status === 412) continue; // code collision; roll another
    throw permissionError(res.status);
  }
  throw new Error("Could not create an invite link. Please try again.");
}

/** Owner-only: rename the circle or change its weekly page goal. */
export async function updateCircle(user: User, circleId: string, name: string, weeklyGoalPages: number): Promise<void> {
  const valid = validateCircleInput(name, weeklyGoalPages);
  const url = new URL(`${documentsRoot(user)}/circles/${encodeURIComponent(circleId)}`);
  url.searchParams.append("updateMask.fieldPaths", "name");
  url.searchParams.append("updateMask.fieldPaths", "weeklyGoalPages");
  const res = await request(user, url.toString(), {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ fields: { name: str(valid.name), weeklyGoalPages: int(valid.weeklyGoalPages) } }),
  });
  if (!res.ok) throw permissionError(res.status);
}

export async function revokeInvite(user: User, code: string): Promise<void> {
  await deleteDocument(user, `circleInvites/${encodeURIComponent(code)}`);
}

/**
 * Joins with an invite code. Resolves to "joined" or "already" when the
 * caller is already a member; throws when the code is wrong, expired, or
 * belongs to a different circle (all enforced by the rules, not the client).
 */
export async function joinCircle(user: User, circleId: string, code: string): Promise<"joined" | "already"> {
  const root = documentsRoot(user);
  const url = new URL(`${root}/circles/${encodeURIComponent(circleId)}/members/${encodeURIComponent(user.uid)}`);
  url.searchParams.set("currentDocument.exists", "false");
  const res = await request(user, url.toString(), {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      fields: {
        joinedAt: ts(new Date()),
        weekStart: str(weekStartKey()),
        reachedGoal: bool(false),
        inviteCode: str(code),
      },
    }),
  });
  let outcome: "joined" | "already";
  if (res.ok) {
    outcome = "joined";
  } else if (res.status === 400 || res.status === 409 || res.status === 412) {
    // exists=false precondition failed: either already a member, or the
    // invite lookup in the rules failed validation and the write is invalid.
    if (await getMyMember(user, circleId)) {
      outcome = "already";
    } else {
      throw new Error("This invite link is invalid, expired, or for a different circle.");
    }
  } else {
    throw new Error("This invite link is invalid, expired, or for a different circle.");
  }
  // Membership index (best effort is not enough: surface failures so the
  // circle does not silently disappear from "my circles" on other devices).
  const indexUrl = `${root}/users/${encodeURIComponent(user.uid)}/circles/${encodeURIComponent(circleId)}`;
  const indexRes = await request(user, indexUrl, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ fields: { joinedAt: ts(new Date()) } }),
  });
  if (!indexRes.ok) throw permissionError(indexRes.status);
  return outcome;
}

export async function getCircle(user: User, circleId: string): Promise<CircleDoc | null> {
  const doc = await getDocument(user, `circles/${encodeURIComponent(circleId)}`);
  return doc ? toCircle(doc) : null;
}

export async function getMyMember(user: User, circleId: string): Promise<MemberDoc | null> {
  const doc = await getDocument(user, `circles/${encodeURIComponent(circleId)}/members/${encodeURIComponent(user.uid)}`);
  return doc ? toMember(doc) : null;
}

export async function listMembers(user: User, circleId: string): Promise<MemberDoc[]> {
  const docs = await listCollection(user, `circles/${encodeURIComponent(circleId)}/members`);
  return docs.map(toMember);
}

export async function listMyCircleIds(user: User): Promise<string[]> {
  const docs = await listCollection(user, `users/${encodeURIComponent(user.uid)}/circles`);
  return docs.map((doc) => decodeURIComponent(doc.name.split("/").pop() ?? "")).filter(Boolean);
}

export async function getCircleDetail(
  user: User,
  circleId: string,
  currentWeekStart: string = weekStartKey(),
): Promise<CircleDetail | null> {
  const circle = await getCircle(user, circleId);
  if (!circle) return null;
  const members = await listMembers(user, circleId);
  const mine = members.find((m) => m.uid === user.uid);
  const { total, reached } = summarizeWeek(members, currentWeekStart);
  return {
    circle,
    members,
    memberCount: total,
    reachedCount: reached,
    weekStart: currentWeekStart,
    myReachedGoal: mine?.weekStart === currentWeekStart ? mine.reachedGoal : false,
    isOwner: circle.ownerUid === user.uid,
  };
}

/** Lists the caller's circles, pruning index entries for deleted circles or removals. */
export async function listMyCircles(user: User): Promise<CircleSummary[]> {
  const ids = await listMyCircleIds(user);
  const summaries: CircleSummary[] = [];
  for (const id of ids) {
    const detail = await getCircleDetail(user, id).catch(() => null);
    if (!detail) {
      await deleteDocument(user, `users/${encodeURIComponent(user.uid)}/circles/${encodeURIComponent(id)}`).catch(() => undefined);
      continue;
    }
    const { members: _members, ...summary } = detail;
    summaries.push(summary);
  }
  return summaries;
}

/** Weekly rollover / goal update for the caller's own member document. */
export async function updateMyWeekStatus(
  user: User,
  circleId: string,
  patch: { weekStart: string; reachedGoal: boolean },
): Promise<void> {
  const url = new URL(
    `${documentsRoot(user)}/circles/${encodeURIComponent(circleId)}/members/${encodeURIComponent(user.uid)}`,
  );
  url.searchParams.append("updateMask.fieldPaths", "weekStart");
  url.searchParams.append("updateMask.fieldPaths", "reachedGoal");
  const res = await request(user, url.toString(), {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ fields: { weekStart: str(patch.weekStart), reachedGoal: bool(patch.reachedGoal) } }),
  });
  if (!res.ok) throw permissionError(res.status);
}

export async function leaveCircle(user: User, circleId: string): Promise<void> {
  await deleteDocument(user, `circles/${encodeURIComponent(circleId)}/members/${encodeURIComponent(user.uid)}`);
  await deleteDocument(user, `users/${encodeURIComponent(user.uid)}/circles/${encodeURIComponent(circleId)}`);
}

/** Owner-only: removes a member. Their stale index entry is pruned on their next list load. */
export async function removeMember(user: User, circleId: string, memberUid: string): Promise<void> {
  await deleteDocument(user, `circles/${encodeURIComponent(circleId)}/members/${encodeURIComponent(memberUid)}`);
}

/**
 * Owner-only: deletes the circle and every member document in one batch.
 * Other members' `users/{uid}/circles` index entries become stale and are
 * pruned by their clients the next time they list their circles.
 */
export async function deleteCircle(user: User, circleId: string, members: readonly MemberDoc[]): Promise<void> {
  const root = documentsPath(user);
  const writes = [
    ...members.map((m) => ({ delete: `${root}/circles/${encodeURIComponent(circleId)}/members/${encodeURIComponent(m.uid)}` })),
    { delete: `${root}/circles/${encodeURIComponent(circleId)}` },
  ];
  await commit(user, writes);
  await deleteDocument(user, `users/${encodeURIComponent(user.uid)}/circles/${encodeURIComponent(circleId)}`);
}
