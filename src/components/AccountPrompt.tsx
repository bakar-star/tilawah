"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { EmailAuthProvider, GoogleAuthProvider, linkWithCredential, linkWithPopup, signOut } from "@firebase/auth";
import { Eye, EyeOff, X } from "lucide-react";
import { getFirebaseAuth } from "@/lib/firebase-client";
import { ACCOUNT_UPGRADED_EVENT, isGuestUser } from "@/lib/guest";

interface AccountPromptValue {
  /** Returns true when the user already has a full account. Otherwise opens the prompt and returns false. */
  requireAccount: (reason?: string) => boolean;
  openAccountPrompt: (reason?: string) => void;
}

const AccountPromptContext = createContext<AccountPromptValue | null>(null);

export function useAccountPrompt(): AccountPromptValue {
  const ctx = useContext(AccountPromptContext);
  if (!ctx) throw new Error("useAccountPrompt must be used inside AccountPromptProvider");
  return ctx;
}

function linkMessage(error: unknown): string {
  const code = typeof error === "object" && error !== null && "code" in error ? String(error.code) : "";
  const messages: Record<string, string> = {
    "auth/email-already-in-use": "An account already uses this email. Sign in to it instead.",
    "auth/credential-already-in-use": "That account already exists. Sign in to it instead.",
    "auth/weak-password": "Choose a stronger password (at least 6 characters).",
    "auth/invalid-email": "Enter a valid email address.",
    "auth/popup-closed-by-user": "The sign-in window was closed.",
    "auth/popup-blocked": "Your browser blocked the sign-in window. Allow pop-ups and try again.",
    "auth/operation-not-allowed": "This sign-in method is not enabled in Firebase.",
    "auth/network-request-failed": "Network error. Check your connection and try again.",
    "auth/too-many-requests": "Too many attempts. Please try again later.",
  };
  return messages[code] ?? "Unable to open your account. Please try again.";
}

export function AccountPromptProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [exists, setExists] = useState(false);
  const dialogRef = useRef<HTMLDivElement>(null);
  const returnFocus = useRef<HTMLElement | null>(null);

  const close = useCallback(() => {
    setOpen(false);
    setError(null);
    setExists(false);
    setPassword("");
    returnFocus.current?.focus();
  }, []);

  const openAccountPrompt = useCallback((why?: string) => {
    returnFocus.current = document.activeElement as HTMLElement | null;
    setReason(why ?? "");
    setError(null);
    setExists(false);
    setOpen(true);
  }, []);

  const requireAccount = useCallback((why?: string) => {
    let user = null;
    try { user = getFirebaseAuth().currentUser; } catch { /* treated as no account below */ }
    if (user && !isGuestUser(user)) return true;
    openAccountPrompt(why);
    return false;
  }, [openAccountPrompt]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") close(); };
    window.addEventListener("keydown", onKey);
    dialogRef.current?.querySelector<HTMLElement>("input, button")?.focus();
    return () => window.removeEventListener("keydown", onKey);
  }, [open, close]);

  async function finish(action: () => Promise<unknown>) {
    setBusy(true);
    setError(null);
    setExists(false);
    try {
      await action();
      // The sign-in provider is stored in the ID token, so refresh it before anything checks it.
      await getFirebaseAuth().currentUser?.getIdToken(true);
      window.dispatchEvent(new Event(ACCOUNT_UPGRADED_EVENT));
      setOpen(false);
      setPassword("");
    } catch (e) {
      const code = typeof e === "object" && e !== null && "code" in e ? String(e.code) : "";
      setExists(code === "auth/email-already-in-use" || code === "auth/credential-already-in-use");
      setError(linkMessage(e));
    } finally { setBusy(false); }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const user = getFirebaseAuth().currentUser;
    if (!user) return;
    void finish(() => linkWithCredential(user, EmailAuthProvider.credential(email.trim(), password)));
  }

  function google() {
    const user = getFirebaseAuth().currentUser;
    if (!user) return;
    void finish(() => linkWithPopup(user, new GoogleAuthProvider()));
  }

  const input = "mt-2 w-full rounded-xl border border-line bg-canvas px-4 py-3 text-sm text-ink outline-none transition focus:border-accent focus:ring-2 focus:ring-accent/15";

  return (
    <AccountPromptContext.Provider value={{ requireAccount, openAccountPrompt }}>
      {children}
      {open && (
        <div className="responsive-sheet-viewport fixed inset-0 z-[90] flex items-end justify-center bg-black/50 sm:items-center" onMouseDown={(e) => { if (e.target === e.currentTarget) close(); }}>
          <div ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby="account-prompt-title" className="responsive-sheet-panel motion-enter max-h-[100dvh] w-full max-w-md overflow-y-auto rounded-t-3xl border border-line bg-surface-elevated p-6 shadow-2xl sm:rounded-3xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-[.16em] text-accent">Account needed</p>
                <h2 id="account-prompt-title" className="mt-2 font-serif text-2xl font-semibold text-ink">Open a free account</h2>
              </div>
              <button type="button" onClick={close} aria-label="Close" className="top-icon-btn shrink-0"><X className="h-4 w-4" /></button>
            </div>
            <p className="mt-3 text-sm leading-6 text-ink-muted">
              {reason ? `${reason} ` : ""}You&apos;re using Tilawah as a guest. Open an account and everything you&apos;ve saved so far comes with you.
            </p>
            {error && (
              <div className="mt-4 rounded-xl border border-red-300 bg-red-50 p-3 text-sm text-red-800" role="alert">
                {error}
                {exists && <button type="button" className="mt-2 block font-semibold underline" onClick={() => void signOut(getFirebaseAuth())}>Sign in to that account (guest data on this device is not carried over)</button>}
              </div>
            )}
            <form onSubmit={submit} className="mt-5 space-y-4">
              <label className="block text-sm font-semibold">Email address<input className={input} type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required /></label>
              <label className="block text-sm font-semibold">Password
                <span className="relative mt-2 block">
                  <input className={`${input} !mt-0 pr-12`} type={showPassword ? "text" : "password"} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} minLength={6} required />
                  <button type="button" onClick={() => setShowPassword((v) => !v)} aria-label={showPassword ? "Hide password" : "Show password"} aria-pressed={showPassword} className="absolute right-1 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-lg text-ink-muted hover:text-ink">{showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</button>
                </span>
                <span className="mt-1.5 block text-xs font-normal text-ink-muted">At least 6 characters.</span>
              </label>
              <button className="w-full rounded-xl bg-accent px-4 py-3.5 text-sm font-semibold text-white transition hover:bg-accent-hover disabled:opacity-50" disabled={busy} type="submit">{busy ? "Please wait…" : "Create account"}</button>
            </form>
            <div className="my-4 flex items-center gap-3 text-xs text-ink-muted"><span className="h-px flex-1 bg-line" />or<span className="h-px flex-1 bg-line" /></div>
            <button type="button" disabled={busy} onClick={google} className="flex w-full items-center justify-center gap-2.5 rounded-xl border border-line bg-surface px-4 py-3.5 text-sm font-semibold transition hover:bg-wash disabled:opacity-50">
              <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true"><path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5a5.6 5.6 0 0 1-2.4 3.6v3h3.9c2.3-2.1 3.5-5.2 3.5-8.8z"/><path fill="#34A853" d="M12 24c3.2 0 6-1.1 7.9-2.9l-3.9-3c-1.1.7-2.5 1.2-4 1.2-3.1 0-5.7-2.1-6.7-4.9H1.3v3.1A12 12 0 0 0 12 24z"/><path fill="#FBBC05" d="M5.3 14.4a7.2 7.2 0 0 1 0-4.6V6.7H1.3a12 12 0 0 0 0 10.8l4-3.1z"/><path fill="#EA4335" d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4A12 12 0 0 0 1.3 6.7l4 3.1C6.3 6.9 8.9 4.8 12 4.8z"/></svg>
              Continue with Google
            </button>
            <button type="button" onClick={close} className="mt-4 w-full rounded-xl px-4 py-3 text-sm font-medium text-ink-muted hover:text-ink">Not now</button>
          </div>
        </div>
      )}
    </AccountPromptContext.Provider>
  );
}
