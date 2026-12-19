"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { onAuthStateChanged, type User } from "@firebase/auth";
import { CheckCircle2, Link2, Users } from "lucide-react";
import { getFirebaseAuth } from "@/lib/firebase-client";
import { getMyMember, joinCircle } from "@/lib/circles";
import { useTilawah } from "./TilawahProvider";
import { useAccountPrompt } from "./AccountPrompt";

/**
 * Invite landing page (/circles/join?circle=…&code=…).
 * The circle itself cannot be read before joining (members-only rules), so
 * this screen explains the invitation generically and joins on confirmation.
 * Guests (anonymous accounts) are asked to open an account before joining.
 */
export function CircleJoinClient() {
  const router = useRouter();
  const params = useSearchParams();
  const { showToast } = useTilawah();
  const { requireAccount } = useAccountPrompt();
  const circleId = params.get("circle") ?? "";
  const code = params.get("code") ?? "";
  const [user, setUser] = useState<User | null | undefined>(undefined);
  const [alreadyMember, setAlreadyMember] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);

  useEffect(() => {
    const stop = onAuthStateChanged(getFirebaseAuth(), (next) => {
      setUser(next);
      if (!next || !circleId) return;
      void getMyMember(next, circleId)
        .then((mine) => setAlreadyMember(Boolean(mine)))
        .catch(() => undefined);
    });
    return stop;
  }, [circleId]);

  async function join() {
    if (!user || busy) return;
    if (!requireAccount("Joining a circle needs an account.")) return;
    setBusy(true);
    setFailed(null);
    try {
      const outcome = await joinCircle(user, circleId, code);
      if (outcome === "already") {
        showToast("You are already in this circle.", "success");
      } else {
        showToast("Welcome to the circle. May it be a gentle encouragement.", "success");
      }
      router.push(`/circles/detail?id=${encodeURIComponent(circleId)}`);
    } catch (e) {
      setFailed(e instanceof Error ? e.message : "This invite link could not be used.");
    } finally {
      setBusy(false);
    }
  }

  if (!circleId || !code) {
    return (
      <div className="mx-auto max-w-xl px-4 pb-10 pt-16 text-center sm:px-6">
        <h1 className="font-serif text-3xl font-semibold text-ink">This invite link is incomplete</h1>
        <p className="mt-3 text-sm leading-6 text-ink-muted">
          The link needs both a circle and an invite code. Ask the person who invited you to send the full link again.
        </p>
        <Link href="/circles" className="mt-6 inline-block rounded-full bg-accent px-5 py-2.5 text-sm font-semibold text-white hover:bg-accent-hover">
          Go to your circles
        </Link>
      </div>
    );
  }

  if (user === undefined) {
    return <p className="py-28 text-center text-sm text-ink-muted" role="status">Loading your invitation…</p>;
  }

  return (
    <div className="mx-auto max-w-xl px-4 pb-10 pt-16 sm:px-6">
      <section className="rounded-3xl border border-line bg-surface p-6 text-center sm:p-8">
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-wash text-accent" aria-hidden="true">
          <Users className="h-7 w-7" />
        </span>
        <h1 className="mt-4 font-serif text-3xl font-semibold text-ink">
          {alreadyMember ? "You are already in this circle" : "You've been invited to a circle"}
        </h1>
        <p className="mx-auto mt-3 max-w-md text-sm leading-6 text-ink-muted">
          A private Tilawah circle shares one weekly page goal. Members only ever see a gentle group line — how many
          of you reached this week&apos;s goal. Your page counts, verses read, and notes always stay on your device.
        </p>

        {failed && (
          <p className="mt-5 rounded-xl border border-red-300 bg-red-50 p-3 text-sm text-red-800" role="alert">
            {failed} Invite links expire 7 days after they are created — ask for a new one if this keeps happening.
          </p>
        )}

        {alreadyMember ? (
          <p className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-accent">
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" /> You joined already — open it any time from Circles.
          </p>
        ) : (
          <button
            type="button"
            onClick={join}
            disabled={busy || !user}
            className="mt-6 inline-flex items-center gap-2 rounded-full bg-accent px-6 py-3 text-sm font-semibold text-white transition hover:bg-accent-hover disabled:opacity-50"
          >
            <Link2 className="h-4 w-4" aria-hidden="true" />
            {busy ? "Joining…" : "Join this circle"}
          </button>
        )}

        <p className="mt-6">
          <Link href="/circles" className="text-sm font-medium text-accent hover:underline">
            Back to your circles
          </Link>
        </p>
      </section>
    </div>
  );
}
