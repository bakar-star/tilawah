"use client";
import { useEffect, useState, type ReactNode } from "react";
import { onAuthStateChanged, signOut } from "@firebase/auth";
import { getFirebaseAuth } from "@/lib/firebase-client";
import { getLocalPreferences, installStaticApiInterceptor, selectWorkspace } from "@/lib/static-api";
import { TilawahProvider } from "@/components/TilawahProvider";
import { GlobalAudioProvider } from "@/components/GlobalAudioProvider";
import { AppShell } from "@/components/AppShell";

if (typeof window !== "undefined") installStaticApiInterceptor();

export function StaticBoot({ children }: { children: ReactNode }) {
  const [state, setState] = useState<{ ready: boolean; key: string; error: string }>({ ready: false, key: "", error: "" });
  useEffect(() => {
    let alive = true;
    let generation = 0;
    installStaticApiInterceptor();
    try {
      const stop = onAuthStateChanged(getFirebaseAuth(), (user) => {
        const id = ++generation;
        setState({ ready: false, key: "", error: "" });
        void selectWorkspace(user).then(() => {
          if (alive && id === generation) setState({ ready: true, key: user?.uid ?? "guest", error: "" });
        }).catch(() => {
          if (alive && id === generation) setState({ ready: false, key: "", error: "Couldn't load your Firebase workspace. Check your connection and Firestore rules." });
        });
      }, () => { if (alive) setState({ ready: false, key: "", error: "Couldn't check your Firebase account." }); });
      return () => { alive = false; stop(); };
    } catch {
      void selectWorkspace(null).then(() => { if (alive) setState({ ready: true, key: "guest", error: "" }); });
      return () => { alive = false; };
    }
  }, []);
  if (!state.ready) return (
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
  return <TilawahProvider key={state.key} initialPreferences={getLocalPreferences()}><GlobalAudioProvider><AppShell>{children}</AppShell></GlobalAudioProvider></TilawahProvider>;
}
