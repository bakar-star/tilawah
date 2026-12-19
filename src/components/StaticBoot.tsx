"use client";
import { useEffect, useState, type ReactNode } from "react";
import { onAuthStateChanged, signOut } from "@firebase/auth";
import { getFirebaseAuth } from "@/lib/firebase-client";
import { getLocalPreferences, initWorkspaceSync, selectWorkspace } from "@/lib/static-api";
import { TilawahProvider } from "@/components/TilawahProvider";
import { GlobalAudioProvider } from "@/components/GlobalAudioProvider";
import { AppShell } from "@/components/AppShell";
import { AuthScreen } from "@/components/AuthScreen";
import { getBootView, type BootState } from "@/lib/auth-gate";

if (typeof window !== "undefined") initWorkspaceSync();

export function StaticBoot({ children }: { children: ReactNode }) {
  const [state, setState] = useState<BootState>({ ready: false, key: "", error: "", signedOut: false });
  useEffect(() => {
    let alive = true;
    let generation = 0;
    initWorkspaceSync();
    try {
      const stop = onAuthStateChanged(getFirebaseAuth(), (user) => {
        const id = ++generation;
        setState({ ready: false, key: "", error: "", signedOut: false });
        void selectWorkspace(user).then(() => {
          if (alive && id === generation) setState({ ready: true, key: user?.uid ?? "", error: "", signedOut: !user });
        }).catch(() => {
          if (alive && id === generation) setState({ ready: false, key: "", error: "Couldn't load your Firebase workspace. Check your connection and Firestore rules.", signedOut: false });
        });
      }, () => { void selectWorkspace(null).then(() => { if (alive) setState({ ready: true, key: "guest", error: "", signedOut: true }); }); });
      return () => { alive = false; stop(); };
    } catch {
      const timer = window.setTimeout(() => { void selectWorkspace(null).then(() => { if (alive) setState({ ready: true, key: "guest", error: "", signedOut: true }); }); }, 0);
      return () => { alive = false; window.clearTimeout(timer); };
    }
  }, []);
  const view = getBootView(state);
  if (view === "loading" || view === "error") return (
    <div className="loading-splash">
      <div
        className="loading-splash__art"
        style={{ backgroundImage: `url("${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/images/loading-splash.jpg")` }}
        aria-hidden="true"
      />
      <div className="loading-splash__content">
        <p className="loading-splash__eyebrow">A MOMENT FOR THE QURAN</p>
        <p className="loading-splash__name">Tilawah <span lang="ar" dir="rtl">تلاوة</span></p>
        <p className="loading-splash__tagline">Read with clarity. Memorize with confidence.</p>
        {state.error ? (
          <div className="loading-splash__error" role="alert">
            <p>{state.error}</p>
            <div className="loading-splash__actions">
              <button type="button" onClick={() => window.location.reload()}>Retry</button>
              <button type="button" onClick={() => void selectWorkspace(null).then(() => setState({ ready: true, key: "guest", error: "", signedOut: true }))}>Continue as guest</button>
              <button type="button" onClick={() => void signOut(getFirebaseAuth())}>Sign out</button>
            </div>
          </div>
        ) : (
          <div className="loading-splash__status" role="status" aria-live="polite">
            <span className="loading-splash__spinner" aria-hidden="true" />
            <span>Opening Tilawah…</span>
          </div>
        )}
      </div>
    </div>
  );
  if (view === "auth") return <AuthScreen />;
  return <TilawahProvider key={state.key} initialPreferences={getLocalPreferences()}><GlobalAudioProvider><AppShell>{children}</AppShell></GlobalAudioProvider></TilawahProvider>;
}
