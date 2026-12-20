"use client";

import { useEffect, useRef, useState } from "react";
import { BACKUP_FIELD, GUEST_PREFIX, MERGE_KEYS, MERGE_LABEL, planGuestMerge, type MergePlan } from "@/lib/guest-merge";
import { useDialogFocus } from "@/lib/use-dialog-focus";
import { useTilawah } from "./TilawahProvider";

const accountKey = (uid: string, key: string) => `tilawah-gh-v1:user:${uid}:${key}`;
const decidedKey = (uid: string) => `tilawah-gh-v1:guest-decided:${uid}`;
const laterKey = (uid: string) => `tilawah:guest-later:${uid}`;

function clearGuest() {
  for (const key of MERGE_KEYS) localStorage.removeItem(GUEST_PREFIX + key);
}

/** Offered once after sign-in when this device holds guest data the account doesn't have. */
export function GuestMergePrompt({ uid }: { uid: string }) {
  const { showToast, isOnline } = useTilawah();
  const [plan, setPlan] = useState<MergePlan | null>(null);
  const [busy, setBusy] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const close = () => { try { sessionStorage.setItem(laterKey(uid), "1"); } catch {} setPlan(null); };
  useDialogFocus(plan !== null && !busy, box, close);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        if (localStorage.getItem(decidedKey(uid)) === "1" || sessionStorage.getItem(laterKey(uid)) === "1") return;
        const next = planGuestMerge((scope, key) => localStorage.getItem(scope === "guest" ? GUEST_PREFIX + key : accountKey(uid, key)));
        if (next.total > 0) setPlan(next);
      } catch {}
    }, 0);
    return () => window.clearTimeout(timer);
  }, [uid]);

  if (!plan) return null;

  const finish = () => { try { localStorage.setItem(decidedKey(uid), "1"); } catch {} setPlan(null); };
  const discard = () => { try { clearGuest(); } catch {} finish(); showToast("Device-only data removed."); };
  const merge = async () => {
    setBusy(true);
    try {
      const body: Record<string, unknown> = {};
      for (const c of plan.changes) body[BACKUP_FIELD[c.key]] = c.value;
      const res = await fetch("/api/backup", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      if (!res.ok) throw new Error("import failed");
      clearGuest();
      finish();
      showToast("Added to your account.", "success");
      window.setTimeout(() => window.location.reload(), 600);
    } catch { showToast("Couldn’t add it. Nothing was changed. Check your connection and try again.", "gold"); setBusy(false); }
  };

  return (
    <div className="responsive-modal-viewport fixed inset-0 z-[70] flex items-end justify-center bg-black/50 sm:items-center" onClick={() => { if (!busy) close(); }}>
      <div ref={box} role="dialog" aria-modal="true" aria-labelledby="guest-merge-title" tabIndex={-1} onClick={(e) => e.stopPropagation()} className="responsive-modal-panel w-full max-w-md rounded-3xl border border-line bg-surface p-6 shadow-xl outline-none">
        <h2 id="guest-merge-title" className="font-serif text-2xl font-semibold text-ink">Bring this device’s data into your account?</h2>
        <p className="mt-2 text-sm leading-6 text-ink-soft">You used Tilawah here before signing in. Your account’s data stays as it is; we’d only add what isn’t in it yet:</p>
        <ul className="mt-3 space-y-1 text-sm text-ink">
          {plan.changes.map((c) => <li key={c.key} className="flex justify-between gap-3 rounded-xl bg-wash px-3 py-2"><span>{MERGE_LABEL[c.key]}</span><span className="tabular-nums text-ink-muted">+{c.added}</span></li>)}
        </ul>
        {!isOnline && <p role="alert" className="mt-3 text-xs text-ink-muted">You’re offline. Reconnect to add this to your account.</p>}
        <div className="mt-5 flex flex-col gap-2">
          <button type="button" disabled={busy || !isOnline} onClick={() => void merge()} className="min-h-11 rounded-full bg-accent px-4 text-sm font-semibold text-white disabled:opacity-50">{busy ? "Adding…" : "Add to my account"}</button>
          <button type="button" disabled={busy} onClick={discard} className="min-h-11 rounded-full border border-line px-4 text-sm font-semibold text-ink-soft disabled:opacity-50">Discard device data</button>
          <button type="button" disabled={busy} onClick={close} className="min-h-11 rounded-full px-4 text-sm font-semibold text-ink-muted disabled:opacity-50">Decide later</button>
        </div>
      </div>
    </div>
  );
}
