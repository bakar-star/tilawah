"use client";

import { LanguageSwitch } from "@/components/LanguageSwitch";
import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { onAuthStateChanged, reload, sendEmailVerification, sendPasswordResetEmail, signOut, updateProfile, type User } from "@firebase/auth";
import { ArrowRight, BookOpen, Bookmark, CheckCircle2, Cloud, Compass, Download, Library, LogOut, Mail, Pencil, ShieldCheck, Trash2, UserRound, Users } from "lucide-react";
import { getFirebaseAuth } from "@/lib/firebase-client";
import { getHydratedBookmarks, getHydratedThreads, getLocalHifzRanges, getLocalLog } from "@/lib/static-api";
import { useTilawah } from "@/components/TilawahProvider";
import { ReadingHistoryCard } from "@/components/ReadingHistoryCard";
import type { ReadingLogDTO } from "@/lib/types";
import { OwnsCircleError, buildExport, deleteAccountAndData, downloadText, usesGoogle, usesPassword } from "@/lib/account-data";

type WorkspaceStats = { bookmarks: number; threads: number; ranges: number; verses: number };

export default function AccountPage() {
  const { preferences, isOnline, swReady } = useTilawah();
  const [user, setUser] = useState<User | null>(null);
  const [name, setName] = useState("");
  const [savedName, setSavedName] = useState("");
  const [verified, setVerified] = useState(false);
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ text: string; error: boolean } | null>(null);
  const [stats, setStats] = useState<WorkspaceStats | null>(null);
  const [log, setLog] = useState<ReadingLogDTO[]>([]);
  const [statsError, setStatsError] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [confirmText, setConfirmText] = useState("");
  const [deletePassword, setDeletePassword] = useState("");

  useEffect(() => {
    const stop = onAuthStateChanged(getFirebaseAuth(), (next) => {
      setUser(next);
      setName(next?.displayName ?? "");
      setSavedName(next?.displayName ?? "");
      setVerified(next?.emailVerified ?? false);
    });
    let active = true;
    Promise.all([getHydratedBookmarks(), getHydratedThreads(), getLocalHifzRanges()])
      .then(([bookmarks, threads, ranges]) => {
        if (active) setLog(getLocalLog());
        if (active) setStats({ bookmarks: bookmarks.length, threads: threads.length, ranges: ranges.length, verses: getLocalLog().reduce((total, entry) => total + entry.versesRead, 0) });
      }).catch(() => { if (active) setStatsError(true); });
    return () => { active = false; stop(); };
  }, []);

  async function run(action: () => Promise<unknown>, success: string) {
    setBusy(true);
    setNotice(null);
    try { await action(); setNotice({ text: success, error: false }); }
    catch (error) {
      const code = typeof error === "object" && error !== null && "code" in error ? String(error.code) : "";
      const message = code === "auth/too-many-requests" ? "Too many requests. Please try again later." : code === "auth/network-request-failed" ? "Network error. Check your connection and try again." : code === "auth/requires-recent-login" ? "Please sign in again before making this change." : code === "auth/wrong-password" || code === "auth/invalid-credential" ? "That password isn’t correct." : code === "auth/popup-closed-by-user" || code === "auth/cancelled-popup-request" ? "Confirmation was cancelled. Nothing was deleted." : error instanceof OwnsCircleError ? "You own a circle. Delete it or remove its members from Circles first, then try again." : "Could not complete that request. Please try again.";
      setNotice({ text: message, error: true });
    } finally { setBusy(false); }
  }

  function saveName(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user) return;
    const displayName = name.trim();
    if (!displayName) { setNotice({ text: "Please enter a display name.", error: true }); return; }
    void run(async () => {
      await updateProfile(user, { displayName });
      setName(displayName);
      setSavedName(displayName);
      setEditing(false);
    }, "Your display name has been updated.");
  }

  function exportData() {
    if (!user) return;
    void run(async () => {
      const { filename, json } = await buildExport(user);
      downloadText(filename, json);
    }, "Your data file has been downloaded.");
  }

  function deleteAccount(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user || confirmText.trim().toUpperCase() !== "DELETE") return;
    void run(() => deleteAccountAndData(user, deletePassword), "Your account and data were deleted.");
  }

  if (!user) return <div className="py-28 text-center text-sm text-ink-muted" role="status">Loading your profile…</div>;
  const displayName = savedName || user.email?.split("@")[0] || "Tilawah reader";
  const initial = Array.from(displayName.trim())[0]?.toLocaleUpperCase() || "T";
  const joined = user.metadata.creationTime ? new Date(user.metadata.creationTime) : null;
  const joinedLabel = joined && !Number.isNaN(joined.getTime()) ? joined.toLocaleDateString(undefined, { month: "long", year: "numeric" }) : "—";
  const passwordProvider = usesPassword(user);
  const googleProvider = usesGoogle(user);
  const providerLabel = user.providerData.some((provider) => provider.providerId === "google.com") ? (passwordProvider ? "Google and email" : "Google") : "Email and password";
  const themeLabel = preferences.theme === "daylight" ? "Daylight" : preferences.theme === "paper" ? "Soft Paper" : preferences.theme === "sepia" ? "Warm Sepia" : preferences.theme === "emerald" ? "Deep Emerald" : preferences.theme === "navy" ? "Midnight Navy" : "OLED Dark";

  return (
    <div className="mx-auto max-w-5xl px-4 pb-24 pt-6 sm:px-6 sm:pb-10 sm:pt-10">
      <div className="mb-7"><p className="text-xs font-bold uppercase tracking-[.16em] text-accent">Your space</p><h1 className="mt-2 font-serif text-3xl font-semibold tracking-tight text-ink sm:text-4xl">Your profile</h1><p className="mt-2 text-sm text-ink-muted">Your account, your reading journey, all in one place.</p></div>
      {notice && <p className={`mb-5 rounded-xl border p-3 text-sm ${notice.error ? "border-red-300 bg-red-50 text-red-800" : "border-line bg-wash text-ink"}`} role={notice.error ? "alert" : "status"}>{notice.text}</p>}
      <section className="relative overflow-hidden rounded-3xl bg-[#104a39] p-5 text-white sm:p-8">
        <div className="pointer-events-none absolute -right-12 -top-24 h-64 w-64 rounded-full border border-[#dbbd7e]/20 shadow-[0_0_0_30px_rgba(219,189,126,0.05),0_0_0_60px_rgba(219,189,126,0.04)]" aria-hidden="true" />
        <div className="relative flex flex-wrap items-center gap-5">
          <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border border-[#dfc78f]/40 bg-white/10 font-serif text-3xl sm:h-20 sm:w-20 sm:text-4xl text-[#f6e5bb]" aria-hidden="true">{initial}</div>
          <div className="min-w-0 flex-1"><p className="text-xs font-semibold uppercase tracking-[.15em] text-[#e0c68f]">Tilawah member</p><h2 className="mt-1 break-words font-serif text-2xl font-semibold sm:text-3xl">{displayName}</h2><p className="mt-1 break-all text-sm text-white/75">{user.email ?? "No email available"}</p><p className="mt-2 text-xs text-white/60">Member since {joinedLabel}</p></div>
          <span className={`inline-flex items-center gap-2 self-start rounded-full border px-3 py-1.5 text-xs font-medium ${isOnline ? "border-white/20 bg-white/10" : "border-amber-300/40 bg-amber-100/10"}`}><Cloud className="h-3.5 w-3.5" />{isOnline ? "Online" : "Offline"}</span>
        </div>
      </section>
      <div className="mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-4 sm:gap-3">
        {[
          { label: "Bookmarks", value: stats?.bookmarks, icon: Bookmark },
          { label: "Hifz ranges", value: stats?.ranges, icon: Compass },
          { label: "Study threads", value: stats?.threads, icon: Library },
          { label: "Verses · recent log", value: stats?.verses, icon: BookOpen },
        ].map(({ label, value, icon: Icon }) => <div key={label} className="rounded-2xl border border-line bg-surface p-3.5 sm:p-4"><Icon className="h-4 w-4 text-accent" /><p className="mt-2 font-serif text-2xl sm:mt-3 sm:text-3xl font-semibold text-ink">{value ?? "—"}</p><p className="mt-1 text-xs text-ink-muted">{label}</p></div>)}
      </div>
      <p className="mt-2 text-xs text-ink-muted">{statsError ? "Workspace statistics couldn’t be loaded." : "Workspace totals can include starter items. Reading history keeps up to a year of days."}</p>
      <div className="mt-6 grid gap-5 lg:grid-cols-2">
        <section className="rounded-3xl border border-line bg-surface p-5 sm:p-6">
          <div className="flex items-start justify-between gap-3"><div><h2 className="font-serif text-2xl font-semibold text-ink">Personal details</h2><p className="mt-1 text-xs leading-5 text-ink-muted">Your name appears on your profile across devices.</p></div><UserRound className="h-5 w-5 text-accent" /></div>
          <div className="mt-5 space-y-4 text-sm">
            {editing ? <form onSubmit={saveName} className="space-y-3"><label className="block text-xs font-semibold text-ink-soft">Display name<input value={name} onChange={(event) => setName(event.target.value)} maxLength={80} required autoComplete="name" className="mt-2 w-full rounded-xl border border-line bg-canvas px-3 py-2.5 text-sm text-ink outline-none focus:border-accent" /></label><div className="flex gap-2"><button type="submit" disabled={busy} className="rounded-full bg-accent px-4 py-2.5 text-xs font-semibold text-white disabled:opacity-50">Save name</button><button type="button" disabled={busy} onClick={() => { setName(savedName); setEditing(false); }} className="rounded-full border border-line px-4 py-2.5 text-xs font-semibold text-ink-soft">Cancel</button></div></form> : <div className="flex items-start justify-between gap-3"><div><p className="text-xs text-ink-muted">Display name</p><p className="mt-1 font-medium text-ink">{savedName || "Not set"}</p></div><button type="button" onClick={() => setEditing(true)} className="inline-flex items-center gap-1.5 rounded-full border border-line px-3 py-2 text-xs font-semibold text-accent"><Pencil className="h-3 w-3" /> Edit</button></div>}
            <div className="border-t border-line pt-4"><p className="text-xs text-ink-muted">Email address</p><p className="mt-1 break-all font-medium text-ink">{user.email ?? "Not available"}</p></div>
            <div className="border-t border-line pt-4"><p className="text-xs text-ink-muted">Sign-in method</p><p className="mt-1 break-words font-medium text-ink">{providerLabel}</p></div>
          </div>
        </section>
        <section className="rounded-3xl border border-line bg-surface p-5 sm:p-6">
          <div className="flex items-start justify-between gap-3"><div><h2 className="font-serif text-2xl font-semibold text-ink">Account & security</h2><p className="mt-1 text-xs leading-5 text-ink-muted">Manage access to your account.</p></div><ShieldCheck className="h-5 w-5 text-accent" /></div>
          <div className="mt-5 space-y-4 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-xs text-ink-muted">Email verification</p><p className="mt-1 inline-flex items-center gap-1.5 font-medium text-ink">{verified && <CheckCircle2 className="h-4 w-4 text-accent" />}{verified ? "Verified" : "Not verified"}</p></div>{!verified && user.email && <div className="flex flex-wrap gap-2"><button type="button" disabled={busy} onClick={() => void run(() => sendEmailVerification(user), "Verification email sent. Check your inbox.")} className="rounded-full border border-line px-3 py-2 text-xs font-semibold text-accent disabled:opacity-50">Send email</button><button type="button" disabled={busy} onClick={() => void run(async () => { await reload(user); setVerified(user.emailVerified); }, "Verification status refreshed.")} className="rounded-full border border-line px-3 py-2 text-xs font-semibold text-ink-soft disabled:opacity-50">Refresh</button></div>}</div>
            {passwordProvider && user.email && <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4"><div><p className="text-xs text-ink-muted">Password</p><p className="mt-1 font-medium text-ink">Manage by email</p></div><button type="button" disabled={busy} onClick={() => void run(() => sendPasswordResetEmail(getFirebaseAuth(), user.email!), "If an account exists for this email, a reset link will be sent.")} className="inline-flex items-center gap-1.5 rounded-full border border-line px-3 py-2 text-xs font-semibold text-accent disabled:opacity-50"><Mail className="h-3.5 w-3.5" /> Reset password</button></div>}
            <div className="border-t border-line pt-4"><p className="text-xs leading-5 text-ink-muted">Your workspace is tied to this account. Sign in on another device and reload to see the latest saved changes.</p><button type="button" disabled={busy} onClick={() => void run(() => signOut(getFirebaseAuth()), "Signed out.")} className="mt-4 inline-flex items-center gap-2 rounded-full border border-line px-4 py-2.5 text-xs font-semibold text-ink-soft hover:bg-wash disabled:opacity-50"><LogOut className="h-3.5 w-3.5" /> Sign out</button></div>
          </div>
        </section>
        <section className="rounded-3xl border border-line bg-surface p-5 sm:p-6 lg:col-span-2">
          <div className="flex items-start justify-between gap-3"><div><h2 className="font-serif text-2xl font-semibold text-ink">Your data</h2><p className="mt-1 text-xs leading-5 text-ink-muted">Download a copy of everything saved to your account, or remove it for good.</p></div><Download className="h-5 w-5 shrink-0 text-accent" /></div>
          <div className="mt-5 flex flex-col gap-3 text-sm sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs leading-5 text-ink-muted sm:max-w-md">Bookmarks, notes, Hifz ranges, mistakes, plans, history and preferences, in one JSON file you can keep.</p>
            <button type="button" disabled={busy} onClick={exportData} className="inline-flex items-center justify-center gap-2 rounded-full border border-line px-4 py-2.5 text-xs font-semibold text-accent hover:bg-wash disabled:opacity-50"><Download className="h-3.5 w-3.5" /> Export my data</button>
          </div>
          <div className="mt-6 rounded-2xl border border-red-300/60 bg-red-50/60 p-4 text-red-900 dark:border-red-400/30 dark:bg-red-950/20 dark:text-red-200">
            <div className="flex items-start gap-3"><Trash2 className="mt-0.5 h-4 w-4 shrink-0" /><div><h3 className="text-sm font-semibold">Delete my account and data</h3><p className="mt-1 text-xs leading-5 opacity-90">This permanently removes your sign-in, your saved workspace and your circle memberships. It can’t be undone. Export first if you want a copy. Audio and offline packs stay on this device until you clear site data.</p></div></div>
            {!confirmingDelete ? <button type="button" disabled={busy} onClick={() => setConfirmingDelete(true)} className="mt-4 w-full rounded-full border border-red-400/60 px-4 py-2.5 text-xs font-semibold hover:bg-red-100/60 disabled:opacity-50 sm:w-auto">Delete my account…</button> : <form onSubmit={deleteAccount} className="mt-4 space-y-3">
              {passwordProvider && <label className="block text-xs font-semibold">Your password<input type="password" value={deletePassword} onChange={(event) => setDeletePassword(event.target.value)} required autoComplete="current-password" className="mt-2 w-full rounded-xl border border-line bg-canvas px-3 py-2.5 text-sm text-ink outline-none focus:border-accent" /></label>}
              {!passwordProvider && googleProvider && <p className="text-xs leading-5">You’ll be asked to confirm with Google.</p>}
              <label className="block text-xs font-semibold">Type DELETE to confirm<input value={confirmText} onChange={(event) => setConfirmText(event.target.value)} required autoComplete="off" autoCapitalize="characters" className="mt-2 w-full rounded-xl border border-line bg-canvas px-3 py-2.5 text-sm text-ink outline-none focus:border-accent" /></label>
              <div className="flex flex-col gap-2 sm:flex-row"><button type="submit" disabled={busy || confirmText.trim().toUpperCase() !== "DELETE" || (passwordProvider && !deletePassword)} className="rounded-full bg-red-700 px-4 py-2.5 text-xs font-semibold text-white disabled:opacity-50">Permanently delete</button><button type="button" disabled={busy} onClick={() => { setConfirmingDelete(false); setConfirmText(""); setDeletePassword(""); }} className="rounded-full border border-line px-4 py-2.5 text-xs font-semibold text-ink-soft">Cancel</button></div>
            </form>}
          </div>
        </section>
        <ReadingHistoryCard log={log} />
        <section className="rounded-3xl border border-line bg-surface p-5 sm:p-6 lg:col-span-2">
          <h2 className="font-serif text-2xl font-semibold text-ink">Your reading space</h2><p className="mt-1 text-xs leading-5 text-ink-muted">Currently using {themeLabel} theme · {preferences.script === "indopak" ? "IndoPak" : "Uthmani"} script · {preferences.readingMode === "mushaf" ? "Mushaf" : "Study"} mode.</p><p className="mt-1 text-xs leading-5 text-ink-muted">{isOnline ? "Online." : "Offline."} {swReady ? "The app is saved on this device, so it opens without a connection." : "Open the app once online to save it for offline use."}</p><LanguageSwitch />
          <div className="mt-5 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">{[{ href: "/reader", label: "Continue reading", icon: BookOpen }, { href: "/hifz", label: "Hifz & Salah", icon: Compass }, { href: "/circles", label: "Your circles", icon: Users }, { href: "/library?tab=backup", label: "Backup & library", icon: Library }].map(({ href, label, icon: Icon }) => <Link key={href} href={href} className="flex items-center gap-3 rounded-2xl border border-line bg-canvas px-4 py-3 text-sm font-semibold text-ink hover:border-accent/40"><Icon className="h-4 w-4 text-accent" /><span className="flex-1">{label}</span><ArrowRight className="h-4 w-4 text-ink-muted" /></Link>)}</div>
        </section>
      </div>
    </div>
  );
}
