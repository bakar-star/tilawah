"use client";

import { useState, type FormEvent } from "react";
import { createUserWithEmailAndPassword, GoogleAuthProvider, sendPasswordResetEmail, signInAnonymously, signInWithEmailAndPassword, signInWithPopup } from "@firebase/auth";
import { BookOpen, Cloud, Eye, EyeOff, ShieldCheck, UserRound } from "lucide-react";
import { getFirebaseAuth } from "@/lib/firebase-client";
import { BrandMark } from "./BrandMark";

function authMessage(error: unknown): string {
  const code = typeof error === "object" && error !== null && "code" in error ? String(error.code) : "";
  const messages: Record<string, string> = {
    "auth/invalid-credential": "Email or password is incorrect.",
    "auth/email-already-in-use": "An account already uses this email. Try signing in instead.",
    "auth/weak-password": "Choose a stronger password.",
    "auth/invalid-email": "Enter a valid email address.",
    "auth/popup-closed-by-user": "The sign-in window was closed.",
    "auth/popup-blocked": "Your browser blocked the sign-in window. Allow pop-ups and try again.",
    "auth/account-exists-with-different-credential": "An account already exists with this email. Sign in using its original method.",
    "auth/operation-not-allowed": "This sign-in method is not enabled in Firebase. (Guest access needs Anonymous sign-in turned on.)",
    "auth/unauthorized-domain": "This domain is not authorized for Firebase sign-in.",
    "auth/network-request-failed": "Network error. Check your connection and try again.",
    "auth/too-many-requests": "Too many attempts. Please try again later.",
  };
  return messages[code] ?? "Unable to complete your request. Please try again.";
}

export function AuthScreen() {
  const [signup, setSignup] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ text: string; error: boolean } | null>(null);

  async function run(action: () => Promise<unknown>, success?: string) {
    setBusy(true);
    setNotice(null);
    try {
      await action();
      setPassword("");
      if (success) setNotice({ text: success, error: false });
    } catch (error) {
      setNotice({ text: authMessage(error), error: true });
    } finally { setBusy(false); }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void run(() => signup
      ? createUserWithEmailAndPassword(getFirebaseAuth(), email.trim(), password)
      : signInWithEmailAndPassword(getFirebaseAuth(), email.trim(), password));
  }

  const input = "mt-2 w-full rounded-xl border border-line bg-canvas px-4 py-3 text-sm text-ink outline-none transition focus:border-accent focus:ring-2 focus:ring-accent/15";
  return (
    <main className="min-h-dvh bg-canvas text-ink lg:grid lg:grid-cols-2">
      <section className="relative hidden overflow-hidden bg-[#092c21] text-white lg:flex lg:flex-col lg:justify-between lg:p-12 xl:p-16">
        <div className="brand-art" style={{ "--art": `url("${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/images/loading-splash.jpg")`, "--art-wide": `url("${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/images/loading-splash-wide.jpg")` } as React.CSSProperties} aria-hidden="true" />
        <div className="absolute inset-0 bg-gradient-to-b from-[#092c21]/50 via-transparent to-[#061e17]" aria-hidden="true" />
        <div className="relative flex items-center gap-3"><BrandMark className="h-10 w-10" /><span className="font-serif text-2xl font-semibold">Tilawah</span><span className="arabic-display text-xl text-[#e4c98c]">تلاوة</span></div>
        <div className="relative max-w-lg"><p className="text-xs font-bold uppercase tracking-[.2em] text-[#dec58c]">A moment for the Quran</p><h1 className="mt-4 font-serif text-5xl leading-tight xl:text-6xl">A little closer,<br />every day.</h1><p className="mt-5 max-w-md text-sm leading-7 text-white/75">A calm space to read, reflect and build a lasting connection with the Quran.</p></div>
      </section>
      <section className="flex items-center justify-center px-5 py-10 sm:px-8 lg:py-16">
        <div className="motion-enter w-full max-w-md">
          <div className="mb-9 flex items-center gap-3 lg:hidden"><BrandMark className="h-10 w-10" /><span className="font-serif text-2xl font-semibold">Tilawah</span><span className="arabic-display text-xl text-gold">تلاوة</span></div>
          <p className="text-xs font-bold uppercase tracking-[.16em] text-accent">Your Quran companion</p>
          <h2 className="mt-3 font-serif text-4xl font-semibold tracking-tight">{signup ? "Begin your journey" : "Welcome back"}</h2>
          <p className="mt-3 text-sm leading-6 text-ink-muted">{signup ? "Create an account to keep your reading and memorization together, wherever you are." : "Sign in to continue where you left off."}</p>
          {notice && <p className={`mt-5 rounded-xl border p-3 text-sm ${notice.error ? "border-red-300 bg-red-50 text-red-800" : "border-line bg-wash text-ink"}`} role={notice.error ? "alert" : "status"}>{notice.text}</p>}
          <form onSubmit={submit} className="mt-7 space-y-4">
            <label className="block text-sm font-semibold">Email address<input className={input} type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required /></label>
            <label className="block text-sm font-semibold">Password<span className="relative mt-2 block"><input className={`${input} !mt-0 pr-12`} type={showPassword ? "text" : "password"} autoComplete={signup ? "new-password" : "current-password"} value={password} onChange={(e) => setPassword(e.target.value)} minLength={6} required /><button type="button" onClick={() => setShowPassword((v) => !v)} aria-label={showPassword ? "Hide password" : "Show password"} aria-pressed={showPassword} className="absolute right-1 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-lg text-ink-muted hover:text-ink">{showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</button></span>{signup && <span className="mt-1.5 block text-xs font-normal text-ink-muted">At least 6 characters.</span>}</label>
            {!signup && <div className="text-right"><button type="button" disabled={busy} className="text-xs font-semibold text-accent hover:underline" onClick={() => email.trim() ? void run(() => sendPasswordResetEmail(getFirebaseAuth(), email.trim()), "If an account exists for this email, a reset link will be sent.") : setNotice({ text: "Enter your email address first.", error: true })}>Forgot password?</button></div>}
            <button className="w-full rounded-xl bg-accent px-4 py-3.5 text-sm font-semibold text-white transition hover:bg-accent-hover disabled:opacity-50" disabled={busy} type="submit">{busy ? "Please wait…" : signup ? "Create account" : "Sign in"}</button>
          </form>
          <div className="my-5 flex items-center gap-3 text-xs text-ink-muted"><span className="h-px flex-1 bg-line" />or continue with<span className="h-px flex-1 bg-line" /></div>
          <button type="button" disabled={busy} className="flex w-full items-center justify-center gap-2.5 rounded-xl border border-line bg-surface px-4 py-3.5 text-sm font-semibold transition hover:bg-wash disabled:opacity-50" onClick={() => void run(() => signInWithPopup(getFirebaseAuth(), new GoogleAuthProvider()))}><svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true"><path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5a5.6 5.6 0 0 1-2.4 3.6v3h3.9c2.3-2.1 3.5-5.2 3.5-8.8z"/><path fill="#34A853" d="M12 24c3.2 0 6-1.1 7.9-2.9l-3.9-3c-1.1.7-2.5 1.2-4 1.2-3.1 0-5.7-2.1-6.7-4.9H1.3v3.1A12 12 0 0 0 12 24z"/><path fill="#FBBC05" d="M5.3 14.4a7.2 7.2 0 0 1 0-4.6V6.7H1.3a12 12 0 0 0 0 10.8l4-3.1z"/><path fill="#EA4335" d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4A12 12 0 0 0 1.3 6.7l4 3.1C6.3 6.9 8.9 4.8 12 4.8z"/></svg>Continue with Google</button>
          <button type="button" disabled={busy} className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-line px-4 py-3.5 text-sm font-semibold text-ink-soft transition hover:border-accent hover:bg-wash disabled:opacity-50" onClick={() => void run(() => signInAnonymously(getFirebaseAuth()))}><UserRound className="h-4 w-4 text-accent" aria-hidden="true" />Continue as guest</button>
          <p className="mt-2 text-center text-xs leading-5 text-ink-muted">No email needed. You can open an account later and keep what you&apos;ve saved.</p>
          <p className="mt-5 text-center text-sm text-ink-muted">{signup ? "Already have an account? " : "New to Tilawah? "}<button type="button" disabled={busy} className="inline-flex min-h-10 items-center px-1 font-semibold text-accent hover:underline" onClick={() => { setSignup(!signup); setNotice(null); setPassword(""); }}>{signup ? "Sign in" : "Create an account"}</button></p>
          <div className="mt-9 grid grid-cols-3 gap-2 border-t border-line pt-6 text-center text-[11px] text-ink-muted"><span><BookOpen className="mx-auto mb-2 h-4 w-4 text-accent" />Read & reflect</span><span><Cloud className="mx-auto mb-2 h-4 w-4 text-accent" />Sync your journey</span><span><ShieldCheck className="mx-auto mb-2 h-4 w-4 text-accent" />Your own space</span></div>
          <p className="mt-5 text-center text-xs leading-5 text-ink-muted">An internet connection is required to sign in and load your account workspace.</p>
        </div>
      </section>
    </main>
  );
}
