"use client";

import { useEffect, useState, type FormEvent } from "react";
import { createUserWithEmailAndPassword, GoogleAuthProvider, getRedirectResult, sendEmailVerification, sendPasswordResetEmail, signInWithEmailAndPassword, signInWithPopup, signInWithRedirect } from "@firebase/auth";
import Link from "next/link";
import { BookOpen, Cloud, ShieldCheck } from "lucide-react";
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
    "auth/operation-not-allowed": "This sign-in method is not enabled in Firebase.",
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

  useEffect(() => {
    void getRedirectResult(getFirebaseAuth()).catch((error) => setNotice({ text: authMessage(error), error: true }));
  }, []);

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
    void run(async () => {
      if (signup) {
        const credential = await createUserWithEmailAndPassword(getFirebaseAuth(), email.trim(), password);
        // A failure to send the email must not undo a successfully created account.
        await sendEmailVerification(credential.user).catch(() => {});
      } else await signInWithEmailAndPassword(getFirebaseAuth(), email.trim(), password);
    });
  }

  const input = "mt-2 w-full rounded-xl border border-line bg-canvas px-4 py-3 text-sm text-ink outline-none transition focus:border-accent focus:ring-2 focus:ring-accent/15";
  return (
    <main className="min-h-screen bg-canvas text-ink lg:grid lg:grid-cols-2">
      <section className="relative hidden overflow-hidden bg-[#092c21] text-white lg:flex lg:flex-col lg:justify-between lg:p-12 xl:p-16">
        <div className="absolute inset-0 bg-center bg-no-repeat opacity-55" style={{ backgroundImage: `url("${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/images/loading-splash.jpg")`, backgroundSize: "auto 100%" }} aria-hidden="true" />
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
            <label className="block text-sm font-semibold">Password<input className={input} type={showPassword ? "text" : "password"} autoComplete={signup ? "new-password" : "current-password"} value={password} onChange={(e) => setPassword(e.target.value)} minLength={6} required /><button type="button" className="mt-2 text-xs font-semibold text-accent" onClick={() => setShowPassword(!showPassword)}>{showPassword ? "Hide password" : "Show password"}</button>{signup && <span className="mt-1.5 block text-xs font-normal text-ink-muted">At least 6 characters.</span>}</label>
            {!signup && <div className="text-right"><button type="button" disabled={busy} className="text-xs font-semibold text-accent hover:underline" onClick={() => email.trim() ? void run(() => sendPasswordResetEmail(getFirebaseAuth(), email.trim()), "If an account exists for this email, a reset link will be sent.") : setNotice({ text: "Enter your email address first.", error: true })}>Forgot password?</button></div>}
            <button className="w-full rounded-xl bg-accent px-4 py-3.5 text-sm font-semibold text-white transition hover:bg-accent-hover disabled:opacity-50" disabled={busy} type="submit">{busy ? "Please wait…" : signup ? "Create account" : "Sign in"}</button>
          </form>
          <div className="my-5 flex items-center gap-3 text-xs text-ink-muted"><span className="h-px flex-1 bg-line" />or continue with<span className="h-px flex-1 bg-line" /></div>
          <button type="button" disabled={busy} className="w-full rounded-xl border border-line bg-surface px-4 py-3.5 text-sm font-semibold transition hover:bg-wash disabled:opacity-50" onClick={() => void run(() => { const auth = getFirebaseAuth(); const standalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone; return standalone ? signInWithRedirect(auth, new GoogleAuthProvider()) : signInWithPopup(auth, new GoogleAuthProvider()); })}>Continue with Google</button>
          <p className="mt-6 text-center text-sm text-ink-muted">{signup ? "Already have an account? " : "New to Tilawah? "}<button type="button" disabled={busy} className="font-semibold text-accent hover:underline" onClick={() => { setSignup(!signup); setNotice(null); setPassword(""); }}>{signup ? "Sign in" : "Create an account"}</button></p>
          <div className="mt-9 grid grid-cols-3 gap-2 border-t border-line pt-6 text-center text-xs text-ink-muted"><span><BookOpen className="mx-auto mb-2 h-4 w-4 text-accent" />Read & reflect</span><span><Cloud className="mx-auto mb-2 h-4 w-4 text-accent" />Sync your journey</span><span><ShieldCheck className="mx-auto mb-2 h-4 w-4 text-accent" />Your own space</span></div>
          <p className="mt-5 text-center text-xs leading-5 text-ink-muted">Guest progress stays on this device and is not transferred to a new account. <Link href="/" className="font-semibold text-accent underline">Continue as guest</Link></p>
        </div>
      </section>
    </main>
  );
}
