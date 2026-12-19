/**
 * Firebase emulator rules tests for private circles (docs/circles-plan.md step 1-2).
 *
 * This file is intentionally NOT matched by `npm test` (the unit tests mock
 * fetch and need no emulator). Run it with:
 *
 *   npm run test:emulator
 *
 * which starts the Firestore emulator via firebase-tools and then runs this
 * file with FIRESTORE_EMULATOR_HOST set. Requires a Java runtime for the
 * emulator (CI installs one — see .github/workflows/circles-rules.yml).
 *
 * NOTE: the dev-only `firebase` package is pinned exactly to 12.8.0, the
 * release whose internal @firebase/app is 0.14.7 — the version this app
 * already depends on. Newer firebase releases bundle a different
 * @firebase/app, and having two copies breaks @firebase/rules-unit-testing's
 * compat Firestore ("Service firestore is not available"). Keep the pin (or
 * bump the app's @firebase/app to match) if this suite stops starting.
 */
import { after, afterEach, before, test } from "node:test";
import assert from "node:assert/strict";
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestContext,
  type RulesTestEnvironment,
} from "@firebase/rules-unit-testing";
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  setDoc,
  Timestamp,
  updateDoc,
  writeBatch,
  type Firestore,
} from "firebase/firestore";

const OWNER = "owner-uid";
const MEMBER = "member-uid";
const OUTSIDER = "outsider-uid";
const CIRCLE = "circle-1";
const WEEK = "2026-12-14";

let testEnv: RulesTestEnvironment;

function dbOf(context: RulesTestContext): Firestore {
  return context.firestore() as unknown as Firestore;
}
function ownerDb() {
  return dbOf(testEnv.authenticatedContext(OWNER));
}
function memberDb() {
  return dbOf(testEnv.authenticatedContext(MEMBER));
}
function outsiderDb() {
  return dbOf(testEnv.authenticatedContext(OUTSIDER));
}

const circleData = (overrides: Record<string, unknown> = {}) => ({
  name: "Family Circle",
  ownerUid: OWNER,
  weeklyGoalPages: 7,
  createdAt: Timestamp.now(),
  ...overrides,
});
const memberData = (overrides: Record<string, unknown> = {}) => ({
  joinedAt: Timestamp.now(),
  weekStart: WEEK,
  reachedGoal: false,
  ...overrides,
});
const inviteData = (circleId: string, expiresInMs: number, overrides: Record<string, unknown> = {}) => ({
  circleId,
  expiresAt: Timestamp.fromMillis(Date.now() + expiresInMs),
  ...overrides,
});
const DAY = 24 * 60 * 60 * 1000;

async function seedCircle(withMember = true, withInvite = true) {
  await testEnv.withSecurityRulesDisabled(async (context) => {
    const db = dbOf(context);
    await setDoc(doc(db, `circles/${CIRCLE}`), circleData());
    await setDoc(doc(db, `circles/${CIRCLE}/members/${OWNER}`), memberData());
    if (withMember) {
      await setDoc(doc(db, `circles/${CIRCLE}/members/${MEMBER}`), memberData({ inviteCode: "seed-code" }));
    }
    if (withInvite) {
      await setDoc(doc(db, "circleInvites/valid-code"), inviteData(CIRCLE, DAY));
    }
  });
}

before(async () => {
  // The emulator is started by `firebase emulators:exec` (npm run test:emulator),
  // which loads firestore.rules from firebase.json itself, so no rules are
  // passed here (passing them makes the library PUT them via the emulator API).
  // FIRESTORE_EMULATOR_HOST is set by emulators:exec; default to the
  // firebase.json emulator address for manually started emulators.
  const emulatorHost = process.env.FIRESTORE_EMULATOR_HOST ?? "127.0.0.1:8080";
  const separator = emulatorHost.lastIndexOf(":");
  const host = emulatorHost.slice(0, separator).replace(/^\[|\]$/g, "");
  const port = Number(emulatorHost.slice(separator + 1)) || 8080;
  console.log(`# DEBUG emulator target ${host}:${port} hub=${process.env.FIREBASE_EMULATOR_HUB ?? "(unset)"}`);
  testEnv = await initializeTestEnvironment({
    projectId: "demo-tilawah",
    firestore: { host, port },
  });
  console.log(`# DEBUG discovered emulators ${JSON.stringify(testEnv.emulators)}`);
  try {
    const probe = await fetch(`http://${host}:${port}/emulator/v1/projects/demo-tilawah/databases/(default)/documents?pageSize=1`);
    console.log(`# DEBUG probe GET documents status=${probe.status} body=${(await probe.text()).slice(0, 160)}`);
  } catch (e) {
    console.log(`# DEBUG probe failed ${e instanceof Error ? e.message : String(e)}`);
  }
});

afterEach(async () => {
  await testEnv.clearFirestore();
});

after(async () => {
  await testEnv.cleanup();
});

// --- Plan step 1: membership reads -------------------------------------------

test("non-member and signed-out users cannot read the circle or its members", async () => {
  await seedCircle();
  const outsider = outsiderDb();
  await assertFails(getDoc(doc(outsider, `circles/${CIRCLE}`)));
  await assertFails(getDoc(doc(outsider, `circles/${CIRCLE}/members/${MEMBER}`)));
  await assertFails(getDocs(collection(outsider, `circles/${CIRCLE}/members`)));

  const anon = dbOf(testEnv.unauthenticatedContext());
  await assertFails(getDoc(doc(anon, `circles/${CIRCLE}`)));
  await assertFails(getDocs(collection(anon, `circles/${CIRCLE}/members`)));
});

test("members can read the circle and list members (needed for the group total)", async () => {
  await seedCircle();
  const member = memberDb();
  await assertSucceeds(getDoc(doc(member, `circles/${CIRCLE}`)));
  const members = await getDocs(collection(member, `circles/${CIRCLE}/members`));
  assert.equal(members.size, 2);
});

// --- Plan step 2: getAfter for the owner's batch-created member ---------------

test("owner can create circle and own member document in one batch (getAfter)", async () => {
  const db = ownerDb();
  const batch = writeBatch(db);
  batch.set(doc(db, `circles/${CIRCLE}`), circleData());
  batch.set(doc(db, `circles/${CIRCLE}/members/${OWNER}`), memberData()); // no inviteCode
  batch.set(doc(db, `users/${OWNER}/circles/${CIRCLE}`), { joinedAt: Timestamp.now() });
  await assertSucceeds(batch.commit());
});

test("owner can also create their member document after the circle exists", async () => {
  await testEnv.withSecurityRulesDisabled(async (context) => {
    await setDoc(doc(dbOf(context), `circles/${CIRCLE}`), circleData());
  });
  const db = ownerDb();
  await assertSucceeds(setDoc(doc(db, `circles/${CIRCLE}/members/${OWNER}`), memberData()));
});

// --- Plan step 1: invite joins -------------------------------------------------

test("joining with a valid, unexpired invite code succeeds", async () => {
  await seedCircle(false);
  const db = memberDb();
  await assertSucceeds(
    setDoc(doc(db, `circles/${CIRCLE}/members/${MEMBER}`), memberData({ inviteCode: "valid-code" })),
  );
});

test("joining with an expired invite code fails", async () => {
  await seedCircle(false, false);
  await testEnv.withSecurityRulesDisabled(async (context) => {
    await setDoc(doc(dbOf(context), "circleInvites/expired-code"), inviteData(CIRCLE, -3600_000));
  });
  const db = memberDb();
  await assertFails(setDoc(doc(db, `circles/${CIRCLE}/members/${MEMBER}`), memberData({ inviteCode: "expired-code" })));
});

test("joining with a wrong invite code fails", async () => {
  await seedCircle(false);
  const db = memberDb();
  await assertFails(setDoc(doc(db, `circles/${CIRCLE}/members/${MEMBER}`), memberData({ inviteCode: "nope" })));
});

test("joining a different circle with another circle's invite code fails", async () => {
  await seedCircle(false);
  await testEnv.withSecurityRulesDisabled(async (context) => {
    const admin = dbOf(context);
    await setDoc(doc(admin, "circles/other"), circleData({ ownerUid: OUTSIDER }));
    await setDoc(doc(admin, "circleInvites/other-code"), inviteData("other", DAY));
  });
  const db = memberDb();
  await assertFails(setDoc(doc(db, `circles/${CIRCLE}/members/${MEMBER}`), memberData({ inviteCode: "other-code" })));
});

test("joining without any invite code fails for non-owners", async () => {
  await seedCircle(false);
  const db = memberDb();
  await assertFails(setDoc(doc(db, `circles/${CIRCLE}/members/${MEMBER}`), memberData()));
});

// --- Plan step 1: writes are restricted to the owner of each member doc -------

test("a member cannot create, update, or delete another member's document", async () => {
  await seedCircle();
  const db = memberDb();
  await assertFails(setDoc(doc(db, `circles/${CIRCLE}/members/${OUTSIDER}`), memberData({ inviteCode: "valid-code" })));
  await assertFails(updateDoc(doc(db, `circles/${CIRCLE}/members/${OWNER}`), { reachedGoal: true }));
  await assertFails(deleteDoc(doc(db, `circles/${CIRCLE}/members/${OWNER}`)));
});

test("a member can update only their own weekStart/reachedGoal", async () => {
  await seedCircle();
  const db = memberDb();
  await assertSucceeds(updateDoc(doc(db, `circles/${CIRCLE}/members/${MEMBER}`), { reachedGoal: true }));
  await assertFails(updateDoc(doc(db, `circles/${CIRCLE}/members/${MEMBER}`), { inviteCode: "valid-code" }));
  await assertFails(
    updateDoc(doc(db, `circles/${CIRCLE}/members/${MEMBER}`), { joinedAt: Timestamp.now() }),
  );
});

test("extra fields are rejected everywhere (page counts never leave the device)", async () => {
  await seedCircle(false);
  const owner = ownerDb();
  await assertFails(setDoc(doc(owner, "circles/bad"), circleData({ pagesRead: 3 })));
  const member = memberDb();
  await assertFails(
    setDoc(doc(member, `circles/${CIRCLE}/members/${MEMBER}`), memberData({ inviteCode: "valid-code", pagesRead: 12 })),
  );
  await assertFails(setDoc(doc(owner, "circleInvites/x"), inviteData(CIRCLE, DAY, { note: "hi" })));
});

// --- Plan step 1: removal -------------------------------------------------------

test("owner can remove a member, and a member can leave", async () => {
  await seedCircle();
  await assertSucceeds(deleteDoc(doc(ownerDb(), `circles/${CIRCLE}/members/${MEMBER}`)));
  await testEnv.withSecurityRulesDisabled(async (context) => {
    await setDoc(doc(dbOf(context), `circles/${CIRCLE}/members/${MEMBER}`), memberData({ inviteCode: "valid-code" }));
  });
  await assertSucceeds(deleteDoc(doc(memberDb(), `circles/${CIRCLE}/members/${MEMBER}`)));
});

// --- Invites are write-only for clients -----------------------------------------

test("invite codes cannot be read or listed by any client, including the owner", async () => {
  await seedCircle();
  const owner = ownerDb();
  await assertFails(getDoc(doc(owner, "circleInvites/valid-code")));
  await assertFails(getDocs(collection(owner, "circleInvites")));
});

test("only the owner can create invites, expiring within 7 days", async () => {
  await seedCircle();
  await assertSucceeds(setDoc(doc(ownerDb(), "circleInvites/ok-code"), inviteData(CIRCLE, 7 * DAY)));
  await assertFails(setDoc(doc(ownerDb(), "circleInvites/long-code"), inviteData(CIRCLE, 8 * DAY)));
  await assertFails(setDoc(doc(ownerDb(), "circleInvites/past-code"), inviteData(CIRCLE, -DAY)));
  await assertFails(setDoc(doc(memberDb(), "circleInvites/member-code"), inviteData(CIRCLE, DAY)));
  await assertFails(setDoc(doc(ownerDb(), "circleInvites/other-circle"), inviteData("nope", DAY)));
  await assertSucceeds(deleteDoc(doc(ownerDb(), "circleInvites/ok-code")));
});

// --- Circle create/update validation --------------------------------------------

test("circle create/update enforce name and goal limits and owner immutability", async () => {
  const owner = ownerDb();
  await assertSucceeds(setDoc(doc(owner, `circles/${CIRCLE}`), circleData()));
  await assertFails(setDoc(doc(owner, "circles/goal0"), circleData({ weeklyGoalPages: 0 })));
  await assertFails(setDoc(doc(owner, "circles/goal605"), circleData({ weeklyGoalPages: 605 })));
  await assertFails(setDoc(doc(owner, "circles/noname"), circleData({ name: "" })));
  await assertFails(setDoc(doc(owner, "circles/longname"), circleData({ name: "x".repeat(41) })));
  await assertFails(setDoc(doc(memberDb(), "circles/notmine"), circleData())); // ownerUid is OWNER, not the member

  await assertSucceeds(updateDoc(doc(owner, `circles/${CIRCLE}`), { weeklyGoalPages: 10 }));
  await assertFails(updateDoc(doc(owner, `circles/${CIRCLE}`), { weeklyGoalPages: 0 }));
  await assertFails(updateDoc(doc(owner, `circles/${CIRCLE}`), { ownerUid: MEMBER }));
  await assertFails(updateDoc(doc(memberDb(), `circles/${CIRCLE}`), { name: "Hijacked" }));
});

// --- Membership index + workspace regression ------------------------------------

test("users can manage only their own circle index entries", async () => {
  await assertSucceeds(
    setDoc(doc(memberDb(), `users/${MEMBER}/circles/${CIRCLE}`), { joinedAt: Timestamp.now() }),
  );
  await assertSucceeds(getDocs(collection(memberDb(), `users/${MEMBER}/circles`)));
  await assertFails(getDocs(collection(outsiderDb(), `users/${MEMBER}/circles`)));
  await assertFails(setDoc(doc(outsiderDb(), `users/${MEMBER}/circles/${CIRCLE}`), { joinedAt: Timestamp.now() }));
});

test("existing workspace rules still isolate users after the merge", async () => {
  await testEnv.withSecurityRulesDisabled(async (context) => {
    await setDoc(doc(dbOf(context), `users/${OWNER}/workspace/prefs`), { json: "{}" });
  });
  await assertSucceeds(getDoc(doc(ownerDb(), `users/${OWNER}/workspace/prefs`)));
  await assertFails(getDoc(doc(memberDb(), `users/${OWNER}/workspace/prefs`)));
  await assertSucceeds(
    setDoc(doc(memberDb(), `users/${MEMBER}/workspace/notes`), { json: "[]" }),
  );
  await assertFails(setDoc(doc(memberDb(), `users/${MEMBER}/workspace/secret`), { json: "[]" }));
});
