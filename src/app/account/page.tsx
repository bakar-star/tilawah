"use client";

import { useEffect, useState, type FormEvent } from "react";
import { createUserWithEmailAndPassword, GoogleAuthProvider, onAuthStateChanged, sendPasswordResetEmail, signInWithEmailAndPassword, signInWithPopup, signOut, type User } from "@firebase/auth";
import { getFirebaseAuth } from "@/lib/firebase-client";

export default function AccountPage() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [signup, setSignup] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    try {
      return onAuthStateChanged(getFirebaseAuth(), (next) => { setUser(next); setLoading(false); }, () => { setMessage("Unable to check your account. Please try again."); setLoading(false); });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Firebase is not configured.";
      const timer = window.setTimeout(() => { setMessage(message); setLoading(false); }, 0);
      return () => window.clearTimeout(timer);
    }
  }, []);

  async function run(action: () => Promise<unknown>, success?: string) {
    setBusy(true);
    setMessage("");
    try { await action(); setPassword(""); if (success) setMessage(success); }
    catch (error) {
      const code = typeof error === "object" && error !== null && "code" in error ? String(error.code) : "";
      const messages: Record<string, string> = {
        "auth/invalid-credential": "Email or password is incorrect.",
        "auth/email-already-in-use": "An account already uses this email.",
        "auth/weak-password": "Choose a stronger password.",
        "auth/invalid-email": "Enter a valid email address.",
        "auth/popup-closed-by-user": "The sign-in window was closed.",
        "auth/operation-not-allowed": "This sign-in method is not enabled in Firebase.",
        "auth/unauthorized-domain": "This domain is not authorized for Firebase sign-in.",
        "auth/network-request-failed": "Network error. Check your connection and try again.",
        "auth/too-many-requests": "Too many attempts. Please try again later.",
      };
      setMessage(messages[code] ?? (error instanceof Error && !code ? error.message : "Unable to complete your request. Please try again."));
    } finally { setBusy(false); }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void run(() => signup ? createUserWithEmailAndPassword(getFirebaseAuth(), email.trim(), password) : signInWithEmailAndPassword(getFirebaseAuth(), email.trim(), password));
  }

  const inputClass = "w-full rounded-xl border border-line bg-surface px-4 py-3 text-ink outline-none focus:border-accent";
  const buttonClass = "w-full rounded-xl bg-accent px-4 py-3 font-semibold text-white disabled:opacity-50";
  return (
    <div className="mx-auto max-w-md px-5 py-12">
      <p className="text-xs font-semibold uppercase tracking-widest text-accent">Your account</p>
      <h1 className="mt-3 font-serif text-4xl text-ink">{user ? "Account" : signup ? "Create an account" : "Welcome back"}</h1>
      <p className="mt-3 text-sm leading-6 text-ink-soft">Sign in with your email or Google account.</p>
      <div className="mt-5 rounded-xl border border-gold-line bg-gold-soft p-4 text-sm leading-6 text-ink" role="note">
        Sign in to save your reading workspace to Firebase. Changes require a connection; reopen the app on another device to load the latest data. Offline packs stay on this device.
      </div>
      {message && <p className="mt-4 rounded-xl border border-line bg-wash p-3 text-sm text-ink" role="status">{message}</p>}
      {loading ? <p className="mt-6 text-sm text-ink-soft">Checking account…</p> : user ? (
        <div className="mt-6 space-y-4">
          <p className="text-sm text-ink">Signed in as <strong>{user.email ?? user.displayName ?? "Firebase user"}</strong></p>
          <button type="button" className={buttonClass} disabled={busy} onClick={() => void run(() => signOut(getFirebaseAuth()))}>Sign out</button>
        </div>
      ) : (
        <div className="mt-6 space-y-5">
          <form onSubmit={submit} className="space-y-4">
            <label className="block text-sm font-medium text-ink">Email<input className={`${inputClass} mt-2`} type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required /></label>
            <label className="block text-sm font-medium text-ink">Password<input className={`${inputClass} mt-2`} type="password" autoComplete={signup ? "new-password" : "current-password"} value={password} onChange={(e) => setPassword(e.target.value)} minLength={6} required /></label>
            <button className={buttonClass} disabled={busy} type="submit">{signup ? "Create account" : "Sign in"}</button>
          </form>
          <button type="button" disabled={busy} className="w-full rounded-xl border border-line bg-surface px-4 py-3 font-semibold text-ink disabled:opacity-50" onClick={() => void run(() => signInWithPopup(getFirebaseAuth(), new GoogleAuthProvider()))}>Continue with Google</button>
          <div className="flex flex-wrap justify-between gap-3 text-sm text-accent">
            <button type="button" onClick={() => { setSignup(!signup); setMessage(""); }}>{signup ? "Already have an account? Sign in" : "New here? Create an account"}</button>
            {!signup && <button type="button" disabled={busy} onClick={() => email.trim() ? void run(() => sendPasswordResetEmail(getFirebaseAuth(), email.trim()), "If an account exists for this email, a reset link will be sent.") : setMessage("Enter your email address first.")}>Forgot password?</button>}
          </div>
        </div>
      )}
    </div>
  );
}
