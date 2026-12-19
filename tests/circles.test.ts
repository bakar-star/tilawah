import { test, afterEach } from "node:test";
import assert from "node:assert/strict";
import type { User } from "@firebase/auth";
import {
  buildInviteLink,
  createCircle,
  createInvite,
  deleteCircle,
  encouragementLine,
  joinCircle,
  newCircleId,
  newInviteCode,
  pagesReadSince,
  parseInviteLink,
  reachedGoalFromLog,
  rolloverPatch,
  summarizeWeek,
  updateMyWeekStatus,
  validateCircleInput,
  weekStartKey,
} from "../src/lib/circles";
import type { ReadingLogDTO } from "../src/lib/types";

const originalFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = originalFetch;
});
const user = { uid: "owner-1", getIdToken: async () => "test-token" } as unknown as User;
const log = (...entries: Array<[string, number]>): ReadingLogDTO[] =>
  entries.map(([date, pagesRead]) => ({ date, pagesRead, versesRead: 0, minutesRead: 0 }));

test("weekStartKey is the local Monday and rolls over after the weekend", () => {
  const monday = new Date(2026, 11, 14, 12); // a Monday
  const keys = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(monday);
    d.setDate(d.getDate() + i);
    return weekStartKey(d);
  });
  assert.ok(keys.every((k) => k === keys[0]), `Mon-Sun share one weekStart, got ${keys.join(",")}`);
  const nextMonday = new Date(monday);
  nextMonday.setDate(nextMonday.getDate() + 7);
  assert.notEqual(weekStartKey(nextMonday), keys[0]);
  assert.equal(new Date(`${keys[0]}T12:00:00`).getDay(), 1, "weekStart is a Monday");
});

test("pagesReadSince counts only this week (boundary day included, prior week excluded)", () => {
  const entries = log(["2026-12-13", 40], ["2026-12-14", 3], ["2026-12-19", 4]);
  assert.equal(pagesReadSince(entries, "2026-12-14"), 7);
  assert.equal(reachedGoalFromLog(entries, "2026-12-14", 7), true);
  assert.equal(reachedGoalFromLog(entries, "2026-12-14", 8), false);
  assert.equal(reachedGoalFromLog(entries, "2026-12-14", 0), false);
});

test("rolloverPatch resets on a new week and never unsettles a reached goal", () => {
  assert.deepEqual(
    rolloverPatch({ weekStart: "2026-12-07", reachedGoal: true }, "2026-12-14", false),
    { weekStart: "2026-12-14", reachedGoal: false },
  );
  assert.deepEqual(
    rolloverPatch({ weekStart: "2026-12-07", reachedGoal: false }, "2026-12-14", true),
    { weekStart: "2026-12-14", reachedGoal: true },
  );
  assert.deepEqual(
    rolloverPatch({ weekStart: "2026-12-14", reachedGoal: false }, "2026-12-14", true),
    { weekStart: "2026-12-14", reachedGoal: true },
  );
  assert.equal(rolloverPatch({ weekStart: "2026-12-14", reachedGoal: true }, "2026-12-14", false), null);
  assert.equal(rolloverPatch({ weekStart: "2026-12-14", reachedGoal: false }, "2026-12-14", false), null);
});

test("summarizeWeek counts stale-week members in the total but not as reached", () => {
  const members = [
    { weekStart: "2026-12-14", reachedGoal: true },
    { weekStart: "2026-12-14", reachedGoal: false },
    { weekStart: "2026-12-07", reachedGoal: true }, // has not opened this week yet
  ];
  assert.deepEqual(summarizeWeek(members, "2026-12-14"), { total: 3, reached: 1 });
  assert.equal(encouragementLine(3, 1), "1 of 3 reached this week's goal");
});

test("invite codes are long, url-safe and unique; links round-trip", () => {
  const a = newInviteCode();
  const b = newInviteCode();
  assert.equal(a.length, 43);
  assert.match(a, /^[A-Za-z0-9_-]+$/);
  assert.notEqual(a, b);
  assert.ok(newCircleId().length >= 20);
  const link = buildInviteLink("https://tilawah.example", "/tilawah", "circle-1", a);
  assert.deepEqual(parseInviteLink(link), { circleId: "circle-1", code: a });
  assert.equal(parseInviteLink("https://x.example/circles"), null);
  assert.equal(parseInviteLink("not a url"), null);
});

test("validateCircleInput mirrors the rules limits", () => {
  assert.deepEqual(validateCircleInput("  Family ", 7), { name: "Family", weeklyGoalPages: 7 });
  assert.throws(() => validateCircleInput(" ", 7));
  assert.throws(() => validateCircleInput("x".repeat(41), 7));
  assert.throws(() => validateCircleInput("Family", 0));
  assert.throws(() => validateCircleInput("Family", 605));
  assert.throws(() => validateCircleInput("Family", 2.5));
});

test("createCircle writes circle, owner member and index in one batch (getAfter path)", async () => {
  let body: { writes: Array<{ update: { name: string; fields: Record<string, unknown> }; currentDocument: unknown }> } | null = null;
  globalThis.fetch = async (input, init) => {
    assert.match(String(input), /documents:commit$/);
    assert.equal((init?.headers as Record<string, string>).Authorization, "Bearer test-token");
    body = JSON.parse(String(init?.body));
    return Response.json({});
  };
  const id = await createCircle(user, "Family", 7);
  assert.ok(id);
  const writes = (body as unknown as { writes: Array<{ update: { name: string; fields: Record<string, unknown> }; currentDocument: unknown }> }).writes;
  assert.equal(writes.length, 3);
  assert.match(writes[0].update.name, new RegExp(`/circles/${id}$`));
  // Commit write names are resource names, NOT API URLs (URLs get a 400).
  for (const write of writes) {
    assert.ok(write.update.name.startsWith("projects/"), `resource name expected, got ${write.update.name}`);
    assert.ok(!write.update.name.startsWith("http"), `URL used as write name: ${write.update.name}`);
  }
  assert.deepEqual(writes[0].update.fields.ownerUid, { stringValue: "owner-1" });
  assert.deepEqual(writes[0].update.fields.weeklyGoalPages, { integerValue: "7" });
  // Owner member is created in the same commit, so the rules must allow it
  // via getAfter without any inviteCode (page counts are never sent).
  assert.match(writes[1].update.name, new RegExp(`/circles/${id}/members/owner-1$`));
  assert.deepEqual(writes[1].update.fields.reachedGoal, { booleanValue: false });
  assert.equal(typeof writes[1].update.fields.weekStart, "object");
  assert.equal("inviteCode" in writes[1].update.fields, false);
  assert.equal("pagesRead" in writes[1].update.fields, false);
  assert.match(writes[2].update.name, /\/users\/owner-1\/circles\//);
  for (const write of writes) assert.deepEqual(write.currentDocument, { exists: false });
});

test("deleteCircle deletes member and circle documents by resource name", async () => {
  let body: { writes: Array<{ delete?: string }> } | null = null;
  globalThis.fetch = async (input, init) => {
    if (String(input).endsWith(":commit")) body = JSON.parse(String(init?.body));
    return Response.json({});
  };
  await deleteCircle(user, "circle-1", [
    { uid: "owner-1", joinedAt: "", weekStart: "2026-12-14", reachedGoal: false },
    { uid: "member-2", joinedAt: "", weekStart: "2026-12-14", reachedGoal: true },
  ]);
  const writes = (body as unknown as { writes: Array<{ delete?: string }> }).writes;
  assert.equal(writes.length, 3);
  for (const write of writes) {
    assert.ok(write.delete?.startsWith("projects/"), `resource name expected, got ${write.delete}`);
  }
  assert.match(writes[2].delete!, /\/documents\/circles\/circle-1$/);
});

test("createInvite PATCHes a 7-day invite document guarded by exists=false", async () => {
  let seenUrl = "";
  let body: { fields: Record<string, unknown> } | null = null;
  globalThis.fetch = async (input, init) => {
    seenUrl = String(input);
    body = JSON.parse(String(init?.body));
    return Response.json({});
  };
  const invite = await createInvite(user, "circle-1");
  assert.match(seenUrl, /\/circleInvites\/[A-Za-z0-9_-]{43}/);
  assert.equal(new URL(seenUrl).searchParams.get("currentDocument.exists"), "false");
  assert.deepEqual(body!.fields.circleId, { stringValue: "circle-1" });
  const expires = new Date(String((body!.fields.expiresAt as { timestampValue: string }).timestampValue)).getTime();
  assert.ok(expires > Date.now() + 6 * 24 * 3600 * 1000 && expires < Date.now() + 7 * 24 * 3600 * 1000 + 3600 * 1000);
  assert.equal(invite.code.length, 43);
});

test("joinCircle sends the invite code once, then upserts the membership index", async () => {
  const calls: Array<{ url: string; method: string; body: { fields: Record<string, unknown> } | null }> = [];
  globalThis.fetch = async (input, init) => {
    calls.push({ url: String(input), method: init?.method ?? "GET", body: init?.body ? JSON.parse(String(init?.body)) : null });
    return Response.json({});
  };
  assert.equal(await joinCircle(user, "circle-1", "the-code"), "joined");
  assert.equal(calls.length, 2);
  assert.match(calls[0].url, /\/circles\/circle-1\/members\/owner-1/);
  assert.equal(new URL(calls[0].url).searchParams.get("currentDocument.exists"), "false");
  assert.deepEqual(calls[0].body!.fields.inviteCode, { stringValue: "the-code" });
  assert.deepEqual(calls[0].body!.fields.reachedGoal, { booleanValue: false });
  assert.match(calls[1].url, /\/users\/owner-1\/circles\/circle-1$/);
});

test("joinCircle reports an invalid or expired invite instead of claiming success", async () => {
  globalThis.fetch = async () => new Response(JSON.stringify({ error: { status: "PERMISSION_DENIED" } }), { status: 403 });
  await assert.rejects(() => joinCircle(user, "circle-1", "expired-code"), /invalid, expired/);
});

test("updateMyWeekStatus only ever sends weekStart and reachedGoal", async () => {
  let seenUrl = "";
  let body: { fields: Record<string, unknown> } | null = null;
  globalThis.fetch = async (input, init) => {
    seenUrl = String(input);
    body = JSON.parse(String(init?.body));
    return Response.json({});
  };
  await updateMyWeekStatus(user, "circle-1", { weekStart: "2026-12-14", reachedGoal: true });
  const params = new URL(seenUrl).searchParams;
  assert.deepEqual(params.getAll("updateMask.fieldPaths"), ["weekStart", "reachedGoal"]);
  assert.deepEqual(Object.keys(body!.fields).sort(), ["reachedGoal", "weekStart"]);
});
