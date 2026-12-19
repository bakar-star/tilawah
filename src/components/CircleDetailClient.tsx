"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { onAuthStateChanged, type User } from "@firebase/auth";
import { ArrowLeft, CalendarCheck2, Copy, Link2, Trash2, UserMinus, Users } from "lucide-react";
import { getFirebaseAuth } from "@/lib/firebase-client";
import { getLocalLog } from "@/lib/static-api";
import {
  buildInviteLink,
  createInvite,
  deleteCircle,
  encouragementLine,
  getCircleDetail,
  leaveCircle,
  pagesReadSince,
  reachedGoalFromLog,
  removeMember,
  revokeInvite,
  rolloverPatch,
  summarizeWeek,
  updateCircle,
  updateMyWeekStatus,
  validateCircleInput,
  weekStartKey,
  type CircleDetail,
} from "@/lib/circles";
import { useTilawah } from "./TilawahProvider";

const inputClass =
  "mt-2 w-full rounded-xl border border-line bg-canvas px-4 py-3 text-sm text-ink outline-none transition focus:border-accent focus:ring-2 focus:ring-accent/15";
const secondaryButton =
  "inline-flex items-center gap-2 rounded-full border border-line bg-canvas px-4 py-2 text-xs font-semibold text-ink transition hover:border-accent/50 disabled:opacity-50";

interface StoredInvite {
  code: string;
  expiresAt: string;
}

function inviteStorageKey(circleId: string): string {
  return `tilawah:circle-invite:${circleId}`;
}

function readStoredInvite(circleId: string): StoredInvite | null {
  try {
    const raw = localStorage.getItem(inviteStorageKey(circleId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredInvite;
    return typeof parsed.code === "string" && typeof parsed.expiresAt === "string" ? parsed : null;
  } catch {
    return null;
  }
}

export function CircleDetailClient({ circleId }: { circleId: string }) {
  const router = useRouter();
  const { showToast } = useTilawah();
  const [user, setUser] = useState<User | null>(null);
  const [detail, setDetail] = useState<CircleDetail | null | undefined>(undefined);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [invite, setInvite] = useState<StoredInvite | null>(null);
  const [inviteExpired, setInviteExpired] = useState(false);
  const [confirmRemoveUid, setConfirmRemoveUid] = useState<string | null>(null);
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [editName, setEditName] = useState("");
  const [editGoal, setEditGoal] = useState("7");

  const load = useCallback(async (current: User) => {
    const fresh = await getCircleDetail(current, circleId);
    setDetail(fresh);
    if (fresh) {
      setEditName(fresh.circle.name);
      setEditGoal(String(fresh.circle.weeklyGoalPages));
    }
    return fresh;
  }, [circleId]);

  useEffect(() => {
    const stop = onAuthStateChanged(getFirebaseAuth(), (next) => {
      setUser(next);
      if (!next) return;
      const stored = readStoredInvite(circleId);
      setInvite(stored);
      setInviteExpired(stored ? new Date(stored.expiresAt).getTime() <= Date.now() : false);
      void (async () => {
        try {
          const fresh = await load(next);
          if (!fresh) return;
          // Weekly rollover (docs/circles-plan.md step 5): the first time a
          // member opens the circle in a new week, reset weekStart (and only
          // ever flip reachedGoal to true, never back within the same week).
          const mine = fresh.members.find((m) => m.uid === next.uid);
          if (!mine) return;
          const reachedNow = reachedGoalFromLog(getLocalLog(), fresh.weekStart, fresh.circle.weeklyGoalPages);
          const patch = rolloverPatch(mine, fresh.weekStart, reachedNow);
          if (patch) {
            await updateMyWeekStatus(next, circleId, patch);
            await load(next);
          }
        } catch (e) {
          setNotice(e instanceof Error ? `${e.message} Your view may be out of date.` : "This circle could not be updated.");
        }
      })();
    });
    return stop;
    // Run once per mount/account; reloads happen explicitly after actions.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function markReached() {
    if (!user || !detail || busy) return;
    setBusy(true);
    try {
      await updateMyWeekStatus(user, circleId, { weekStart: detail.weekStart, reachedGoal: true });
      await load(user);
      showToast("Well done — your circle can see the group total move.", "success");
    } catch (e) {
      showToast(e instanceof Error ? e.message : "Could not update this week's goal.");
    } finally {
      setBusy(false);
    }
  }

  async function generateInvite() {
    if (!user || busy) return;
    setBusy(true);
    try {
      const created = await createInvite(user, circleId);
      const stored = { code: created.code, expiresAt: created.expiresAt };
      try {
        localStorage.setItem(inviteStorageKey(circleId), JSON.stringify(stored));
      } catch {
        // Non-fatal: the link is shown below even if it cannot be kept here.
      }
      setInvite(stored);
      setInviteExpired(new Date(stored.expiresAt).getTime() <= Date.now());
      showToast("Invite link created. It expires in 7 days.", "success");
    } catch (e) {
      showToast(e instanceof Error ? e.message : "The invite link could not be created.");
    } finally {
      setBusy(false);
    }
  }

  async function copyInvite() {
    if (!invite) return;
    const link = buildInviteLink(window.location.origin, process.env.NEXT_PUBLIC_BASE_PATH ?? "", circleId, invite.code);
    try {
      await navigator.clipboard.writeText(link);
      showToast("Invite link copied.", "success");
    } catch {
      showToast("Copy failed — select the link and copy it manually.");
    }
  }

  async function revokeStoredInvite() {
    if (!user || !invite || busy) return;
    setBusy(true);
    try {
      await revokeInvite(user, invite.code);
      try {
        localStorage.removeItem(inviteStorageKey(circleId));
      } catch {
        // ignore
      }
      setInvite(null);
      setInviteExpired(false);
      showToast("Invite link revoked. Anyone who already joined stays in the circle.", "success");
    } catch (e) {
      showToast(e instanceof Error ? e.message : "The invite link could not be revoked.");
    } finally {
      setBusy(false);
    }
  }

  async function saveSettings(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user || busy) return;
    setBusy(true);
    try {
      const valid = validateCircleInput(editName, Number(editGoal));
      await updateCircle(user, circleId, valid.name, valid.weeklyGoalPages);
      await load(user);
      showToast("Circle settings saved.", "success");
    } catch (e) {
      showToast(e instanceof Error ? e.message : "Settings could not be saved.");
    } finally {
      setBusy(false);
    }
  }

  async function remove(uid: string) {
    if (!user || busy) return;
    setBusy(true);
    try {
      await removeMember(user, circleId, uid);
      setConfirmRemoveUid(null);
      await load(user);
      showToast("Member removed.", "success");
    } catch (e) {
      showToast(e instanceof Error ? e.message : "That member could not be removed.");
    } finally {
      setBusy(false);
    }
  }

  async function leave() {
    if (!user || busy) return;
    setBusy(true);
    try {
      await leaveCircle(user, circleId);
      showToast("You left the circle. Take care.", "success");
      router.push("/circles");
    } catch (e) {
      showToast(e instanceof Error ? e.message : "You could not leave this circle.");
      setBusy(false);
    }
  }

  async function destroy() {
    if (!user || !detail || busy) return;
    setBusy(true);
    try {
      await deleteCircle(user, circleId, detail.members);
      showToast("Circle deleted.", "success");
      router.push("/circles");
    } catch (e) {
      showToast(e instanceof Error ? e.message : "The circle could not be deleted.");
      setBusy(false);
    }
  }

  if (detail === undefined || !user) {
    return <p className="py-28 text-center text-sm text-ink-muted" role="status">Loading this circle…</p>;
  }

  if (detail === null) {
    return (
      <div className="mx-auto max-w-xl px-4 pb-10 pt-16 text-center sm:px-6">
        <h1 className="font-serif text-3xl font-semibold text-ink">This circle isn&apos;t available</h1>
        <p className="mt-3 text-sm leading-6 text-ink-muted">
          It may have been deleted, or you may no longer be a member. If someone removed you, only they can invite you back.
        </p>
        <Link href="/circles" className="mt-6 inline-flex items-center gap-2 rounded-full bg-accent px-5 py-2.5 text-sm font-semibold text-white hover:bg-accent-hover">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back to your circles
        </Link>
      </div>
    );
  }

  const { circle, memberCount, reachedCount, isOwner, members } = detail;
  const myLocalPages = pagesReadSince(getLocalLog(), detail.weekStart);
  const inviteLink = invite
    ? buildInviteLink(window.location.origin, process.env.NEXT_PUBLIC_BASE_PATH ?? "", circleId, invite.code)
    : null;
  const summary = summarizeWeek(members, weekStartKey());

  return (
    <div className="mx-auto max-w-3xl px-4 pb-10 pt-8 sm:px-6 sm:pt-10">
      <Link href="/circles" className="inline-flex items-center gap-1.5 text-sm font-medium text-accent hover:underline">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> All circles
      </Link>

      <header className="mt-4 rounded-3xl bg-[#104a39] p-6 text-white sm:p-8">
        <p className="text-xs font-semibold uppercase tracking-[.15em] text-[#e0c68f]">Private circle</p>
        <h1 className="mt-1 break-words font-serif text-3xl font-semibold">{circle.name}</h1>
        <p className="mt-2 text-sm text-white/75">
          Shared weekly goal: {circle.weeklyGoalPages} {circle.weeklyGoalPages === 1 ? "page" : "pages"} · {memberCount}{" "}
          {memberCount === 1 ? "member" : "members"}
        </p>
        <p className="mt-4 font-serif text-2xl" aria-live="polite">
          {encouragementLine(memberCount, summary.reached)}
        </p>
        <p className="mt-1 text-xs text-white/60">Only this group total is shown — nobody sees who has or hasn&apos;t reached it.</p>
      </header>

      {notice && (
        <p className="mt-5 rounded-xl border border-red-300 bg-red-50 p-3 text-sm text-red-800" role="alert">{notice}</p>
      )}

      <section className="mt-5 rounded-3xl border border-line bg-surface p-6" aria-labelledby="your-week-heading">
        <h2 id="your-week-heading" className="flex items-center gap-2 font-serif text-2xl font-semibold text-ink">
          <CalendarCheck2 className="h-5 w-5 text-accent" aria-hidden="true" /> Your week
        </h2>
        {detail.myReachedGoal ? (
          <p className="mt-2 text-sm leading-6 text-ink-soft">
            You&apos;ve reached this week&apos;s goal. May Allah bless your reading — the circle sees only the group total rise.
          </p>
        ) : (
          <>
            <p className="mt-2 text-sm leading-6 text-ink-soft">
              On this device you have read {myLocalPages} {myLocalPages === 1 ? "page" : "pages"} this week. Page counts
              never leave your device — only the reached-goal mark below is shared with the circle.
            </p>
            <button
              type="button"
              onClick={markReached}
              disabled={busy}
              className="mt-4 inline-flex items-center gap-2 rounded-full bg-accent px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-accent-hover disabled:opacity-50"
            >
              I reached this week&apos;s goal
            </button>
          </>
        )}
      </section>

      {isOwner && (
        <>
          <section className="mt-5 rounded-3xl border border-line bg-surface p-6" aria-labelledby="invite-heading">
            <h2 id="invite-heading" className="flex items-center gap-2 font-serif text-2xl font-semibold text-ink">
              <Link2 className="h-5 w-5 text-accent" aria-hidden="true" /> Invite people
            </h2>
            <p className="mt-2 text-sm leading-6 text-ink-muted">
              Anyone with a Tilawah account who opens the link can join, until it expires in 7 days. Links can never be
              listed or browsed — only someone you send the link to can use it.
            </p>
            {invite && !inviteExpired ? (
              <div className="mt-4">
                <p className="break-all rounded-xl border border-line bg-canvas px-4 py-3 text-sm text-ink-soft" aria-label="Current invite link">
                  {inviteLink}
                </p>
                <p className="mt-1 text-xs text-ink-muted">
                  Expires {new Date(invite.expiresAt).toLocaleDateString(undefined, { month: "long", day: "numeric", year: "numeric" })}.
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button type="button" onClick={copyInvite} className={secondaryButton}>
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" /> Copy link
                  </button>
                  <button type="button" onClick={generateInvite} disabled={busy} className={secondaryButton}>
                    Create another link
                  </button>
                  <button type="button" onClick={revokeStoredInvite} disabled={busy} className={secondaryButton}>
                    Revoke this link
                  </button>
                </div>
              </div>
            ) : (
              <>
                {inviteExpired && (
                  <p className="mt-3 text-sm text-ink-muted">Your last invite link has expired. Create a fresh one to invite more people.</p>
                )}
                <button
                  type="button"
                  onClick={generateInvite}
                  disabled={busy}
                  className="mt-4 inline-flex items-center gap-2 rounded-full bg-accent px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-accent-hover disabled:opacity-50"
                >
                  <Link2 className="h-4 w-4" aria-hidden="true" />
                  {busy ? "Creating…" : inviteExpired ? "Create a new invite link" : "Create invite link"}
                </button>
              </>
            )}
          </section>

          <section className="mt-5 rounded-3xl border border-line bg-surface p-6" aria-labelledby="members-heading">
            <h2 id="members-heading" className="flex items-center gap-2 font-serif text-2xl font-semibold text-ink">
              <Users className="h-5 w-5 text-accent" aria-hidden="true" /> Members
            </h2>
            <p className="mt-2 text-sm leading-6 text-ink-muted">
              Goal progress stays private, even from you as owner — only the group total above is visible. You can remove
              someone if they ask to leave or should no longer be in the circle.
            </p>
            <ul className="mt-4 divide-y divide-line">
              {members.map((member) => (
                <li key={member.uid} className="flex items-center justify-between gap-3 py-3">
                  <span className="min-w-0 text-sm text-ink-soft">
                    <span className="font-mono text-[13px]" title={member.uid}>{member.uid.slice(0, 8)}…</span>
                    <span className="mt-0.5 block text-xs text-ink-muted">
                      {member.uid === user.uid ? "You (owner) · " : ""}
                      joined {member.joinedAt ? new Date(member.joinedAt).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" }) : "—"}
                    </span>
                  </span>
                  {member.uid !== user.uid &&
                    (confirmRemoveUid === member.uid ? (
                      <span className="inline-flex shrink-0 items-center gap-2">
                        <button type="button" onClick={() => remove(member.uid)} disabled={busy} className="rounded-full bg-red-600 px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50">
                          Confirm remove
                        </button>
                        <button type="button" onClick={() => setConfirmRemoveUid(null)} className={secondaryButton}>Keep</button>
                      </span>
                    ) : (
                      <button type="button" onClick={() => setConfirmRemoveUid(member.uid)} className={`${secondaryButton} shrink-0`}>
                        <UserMinus className="h-3.5 w-3.5" aria-hidden="true" /> Remove
                      </button>
                    ))}
                </li>
              ))}
            </ul>
          </section>

          <section className="mt-5 rounded-3xl border border-line bg-surface p-6" aria-labelledby="settings-heading">
            <h2 id="settings-heading" className="font-serif text-2xl font-semibold text-ink">Circle settings</h2>
            <form onSubmit={saveSettings} className="mt-4 grid gap-4 sm:grid-cols-2">
              <label className="block text-sm font-semibold text-ink">
                Circle name
                <input className={inputClass} value={editName} onChange={(e) => setEditName(e.target.value)} maxLength={40} required />
              </label>
              <label className="block text-sm font-semibold text-ink">
                Weekly goal (pages)
                <input className={inputClass} type="number" inputMode="numeric" min={1} max={604} value={editGoal} onChange={(e) => setEditGoal(e.target.value)} required />
              </label>
              <button type="submit" disabled={busy} className="rounded-full bg-accent px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-accent-hover disabled:opacity-50 sm:col-span-2">
                Save settings
              </button>
            </form>
          </section>

          <section className="mt-5 rounded-3xl border border-red-200 bg-surface p-6" aria-labelledby="danger-heading">
            <h2 id="danger-heading" className="flex items-center gap-2 font-serif text-2xl font-semibold text-red-700">
              <Trash2 className="h-5 w-5" aria-hidden="true" /> Delete this circle
            </h2>
            <p className="mt-2 text-sm leading-6 text-ink-muted">
              Deleting removes the circle for everyone. This cannot be undone. To hand ownership to someone else, ask them
              to start a new circle — ownership transfer isn&apos;t supported yet.
            </p>
            {confirmDelete ? (
              <div className="mt-4 flex flex-wrap gap-2">
                <button type="button" onClick={destroy} disabled={busy} className="rounded-full bg-red-600 px-4 py-2 text-xs font-semibold text-white disabled:opacity-50">
                  Yes, delete for everyone
                </button>
                <button type="button" onClick={() => setConfirmDelete(false)} className={secondaryButton}>Keep the circle</button>
              </div>
            ) : (
              <button type="button" onClick={() => setConfirmDelete(true)} className="mt-4 rounded-full border border-red-300 px-4 py-2 text-xs font-semibold text-red-700 transition hover:bg-red-50">
                Delete circle…
              </button>
            )}
          </section>
        </>
      )}

      {!isOwner && (
        <section className="mt-5 rounded-3xl border border-line bg-surface p-6" aria-labelledby="leave-heading">
          <h2 id="leave-heading" className="font-serif text-2xl font-semibold text-ink">Leave this circle</h2>
          <p className="mt-2 text-sm leading-6 text-ink-muted">
            Leaving removes you immediately and deletes your goal mark. You can rejoin later with a new invite link.
          </p>
          {confirmLeave ? (
            <div className="mt-4 flex flex-wrap gap-2">
              <button type="button" onClick={leave} disabled={busy} className="rounded-full bg-red-600 px-4 py-2 text-xs font-semibold text-white disabled:opacity-50">
                Yes, leave
              </button>
              <button type="button" onClick={() => setConfirmLeave(false)} className={secondaryButton}>Stay</button>
            </div>
          ) : (
            <button type="button" onClick={() => setConfirmLeave(true)} className="mt-4 rounded-full border border-red-300 px-4 py-2 text-xs font-semibold text-red-700 transition hover:bg-red-50">
              Leave circle…
            </button>
          )}
        </section>
      )}
    </div>
  );
}
