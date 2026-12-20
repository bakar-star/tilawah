"use client";
import { useEffect, useState, type ReactNode } from "react";
import { onAuthStateChanged, signOut } from "@firebase/auth";
import { getFirebaseAuth } from "@/lib/firebase-client";
import { getLocalPreferences, installStaticApiInterceptor, selectWorkspace } from "@/lib/static-api";
import { TilawahProvider } from "@/components/TilawahProvider";
import { GlobalAudioProvider } from "@/components/GlobalAudioProvider";
import { AppShell } from "@/components/AppShell";
import { AuthScreen } from "@/components/AuthScreen";
import { GuestMergePrompt } from "@/components/GuestMergePrompt";
import { AccountPromptProvider } from "@/components/AccountPrompt";
import { getBootView, type BootState } from "@/lib/auth-gate";

if (typeof window !== "undefined") installStaticApiInterceptor();

export function StaticBoot({ children }: { children: ReactNode }) {
  const [state, setState] = useState<BootState>({ ready: false, key: "", error: "", signedOut: false });
  useEffect(() => {
    let alive = true;
    let generation = 0;
    installStaticApiInterceptor();
    try {
      const stop = onAuthStateChanged(getFirebaseAuth(), (user) => {
        const id = ++generation;
        setState({ ready: false, key: "", error: "", signedOut: false });
        void selectWorkspace(user).then(() => {
          if (alive && id === generation) setState({ ready: true, key: user?.uid ?? "", error: "", signedOut: !user });
        }).catch(() => {
          if (alive && id === generation) setState({ ready: false, key: "", error: "Couldn't load your Firebase workspace. Check your connection and Firestore rules.", signedOut: false });
        });
      }, () => { if (alive) setState({ ready: false, key: "", error: "Couldn't check your Firebase account.", signedOut: false }); });
      return () => { alive = false; stop(); };
    } catch {
      const timer = window.setTimeout(() => { if (alive) setState({ ready: false, key: "", error: "Couldn't initialize Firebase. Check the app configuration.", signedOut: false }); }, 0);
      return () => { alive = false; window.clearTimeout(timer); };
    }
  }, []);
  const view = getBootView(state);
  if (view === "loading" || view === "error") return (
    <div className="loading-splash">
      <div
        className="loading-splash__art"
        style={{ "--art": `url("${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/images/loading-splash.jpg")`, "--art-wide": `url("${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/images/loading-splash-wide.jpg")` } as React.CSSProperties}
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
  return <TilawahProvider key={state.key} initialPreferences={getLocalPreferences()}><GlobalAudioProvider><AccountPromptProvider><AppShell>{children}</AppShell><GuestMergePrompt uid={state.key} /></AccountPromptProvider></GlobalAudioProvider></TilawahProvider>;
}
