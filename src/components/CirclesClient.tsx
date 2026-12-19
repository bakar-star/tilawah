"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { onAuthStateChanged, type User } from "@firebase/auth";
import { ArrowRight, Link2, Plus, Users } from "lucide-react";
import { getFirebaseAuth } from "@/lib/firebase-client";
import {
  CIRCLE_GOAL_MAX_PAGES,
  CIRCLE_NAME_MAX_LENGTH,
  createCircle,
  encouragementLine,
  listMyCircles,
  parseInviteLink,
  validateCircleInput,
  type CircleSummary,
} from "@/lib/circles";
import { EmptyState } from "./EmptyState";
import { useTilawah } from "./TilawahProvider";
import { useAccountPrompt } from "./AccountPrompt";

const inputClass =
  "mt-2 w-full rounded-xl border border-line bg-canvas px-4 py-3 text-sm text-ink outline-none transition focus:border-accent focus:ring-2 focus:ring-accent/15";

export function CirclesClient() {
  const router = useRouter();
  const { showToast } = useTilawah();
  const { requireAccount } = useAccountPrompt();
  const [user, setUser] = useState<User | null>(null);
  const [circles, setCircles] = useState<CircleSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [goal, setGoal] = useState("7");
  const [inviteLink, setInviteLink] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async (current: User) => {
    try {
      setCircles(await listMyCircles(current));
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Your circles could not be loaded.");
    }
  }, []);

  useEffect(() => {
    const stop = onAuthStateChanged(getFirebaseAuth(), (next) => {
      setUser(next);
      if (next) void load(next);
    });
    return stop;
  }, [load]);

  async function submitCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user) return;
    if (!requireAccount("Circles are shared with other people, so creating one needs an account.")) return;
    setBusy(true);
    try {
      const valid = validateCircleInput(name, Number(goal));
      const circleId = await createCircle(user, valid.name, valid.weeklyGoalPages);
      showToast("Circle created. Share an invite link when you're ready.", "success");
      router.push(`/circles/detail?id=${encodeURIComponent(circleId)}`);
    } catch (e) {
      showToast(e instanceof Error ? e.message : "The circle could not be created.");
    } finally {
      setBusy(false);
    }
  }

  function submitJoin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!requireAccount("Joining a circle needs an account.")) return;
    const parsed = parseInviteLink(inviteLink.trim());
    if (!parsed) {
      showToast("That doesn't look like a Tilawah invite link. Paste the full link you were sent.");
      return;
    }
    router.push(`/circles/join?circle=${encodeURIComponent(parsed.circleId)}&code=${encodeURIComponent(parsed.code)}`);
  }

  if (!user) return <div className="py-28 text-center text-sm text-ink-muted" role="status">Loading your circles…</div>;

  return (
    <div className="mx-auto max-w-3xl px-4 pb-10 pt-8 sm:px-6 sm:pt-10">
      <div className="mb-7">
        <p className="text-xs font-bold uppercase tracking-[.16em] text-accent">Together, gently</p>
        <h1 className="mt-2 font-serif text-4xl font-semibold tracking-tight text-ink">Circles</h1>
        <p className="mt-2 max-w-xl text-sm leading-6 text-ink-muted">
          A small, invite-only circle with one shared weekly page goal. Only whether you reached the goal is shared —
          never your page counts, verses, or notes. No leaderboards, no streaks.
        </p>
      </div>

      {error && (
        <p className="mb-5 rounded-xl border border-red-300 bg-red-50 p-3 text-sm text-red-800" role="alert">
          {error} If the circle rules have not been deployed to this project yet, circles will not load.
        </p>
      )}

      {circles === null && !error ? (
        <p className="py-16 text-center text-sm text-ink-muted" role="status">Loading your circles…</p>
      ) : circles && circles.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No circles yet"
          description="Create a circle for family or a hifz class, or join one with an invite link someone shared with you."
        />
      ) : (
        <ul className="space-y-3">
          {(circles ?? []).map(({ circle, memberCount, reachedCount, isOwner }) => (
            <li key={circle.id}>
              <Link
                href={`/circles/detail?id=${encodeURIComponent(circle.id)}`}
                className="flex items-center gap-4 rounded-3xl border border-line bg-surface p-5 transition hover:border-accent/40"
              >
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-wash text-accent" aria-hidden="true">
                  <Users className="h-6 w-6" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-serif text-xl font-semibold text-ink">{circle.name}</span>
                  <span className="mt-0.5 block text-sm text-ink-muted">
                    {encouragementLine(memberCount, reachedCount)} · shared goal {circle.weeklyGoalPages} pages/week
                    {isOwner ? " · you own this circle" : ""}
                  </span>
                </span>
                <ArrowRight className="h-4 w-4 shrink-0 text-ink-muted" aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ul>
      )}

      <div className="mt-8 grid gap-5 md:grid-cols-2">
        <section className="rounded-3xl border border-line bg-surface p-6" aria-labelledby="create-circle-heading">
          <h2 id="create-circle-heading" className="flex items-center gap-2 font-serif text-2xl font-semibold text-ink">
            <Plus className="h-5 w-5 text-accent" aria-hidden="true" /> Start a circle
          </h2>
          <p className="mt-1 text-sm leading-5 text-ink-muted">For family, friends, or a hifz class. You can invite people afterwards.</p>
          <form onSubmit={submitCreate} className="mt-4 space-y-4">
            <label className="block text-sm font-semibold text-ink">
              Circle name
              <input
                className={inputClass}
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={CIRCLE_NAME_MAX_LENGTH}
                placeholder="The Rahman Family"
                required
              />
            </label>
            <label className="block text-sm font-semibold text-ink">
              Weekly goal (pages)
              <input
                className={inputClass}
                type="number"
                inputMode="numeric"
                min={1}
                max={CIRCLE_GOAL_MAX_PAGES}
                value={goal}
                onChange={(e) => setGoal(e.target.value)}
                required
              />
              <span className="mt-1 block text-xs font-normal text-ink-muted">One shared goal for the whole circle, between 1 and {CIRCLE_GOAL_MAX_PAGES} pages.</span>
            </label>
            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-xl bg-accent px-4 py-3 text-sm font-semibold text-white transition hover:bg-accent-hover disabled:opacity-50"
            >
              {busy ? "Creating…" : "Create circle"}
            </button>
          </form>
        </section>

        <section className="rounded-3xl border border-line bg-surface p-6" aria-labelledby="join-circle-heading">
          <h2 id="join-circle-heading" className="flex items-center gap-2 font-serif text-2xl font-semibold text-ink">
            <Link2 className="h-5 w-5 text-accent" aria-hidden="true" /> Join with an invite link
          </h2>
          <p className="mt-1 text-sm leading-5 text-ink-muted">Paste the invite link you received. Invite links expire after 7 days.</p>
          <form onSubmit={submitJoin} className="mt-4 space-y-4">
            <label className="block text-sm font-semibold text-ink">
              Invite link
              <input
                className={inputClass}
                value={inviteLink}
                onChange={(e) => setInviteLink(e.target.value)}
                placeholder="https://…/circles/join?circle=…&code=…"
                inputMode="url"
                required
              />
            </label>
            <button
              type="submit"
              className="w-full rounded-xl border border-line bg-canvas px-4 py-3 text-sm font-semibold text-ink transition hover:border-accent/50 disabled:opacity-50"
            >
              Continue to join
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}
