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
  if (!state.ready) return <div className="min-h-screen flex flex-col items-center justify-center gap-4 px-6 text-center"><p className="font-serif text-lg">{state.error || "Opening Tilawah…"}</p>{state.error && <><button className="text-accent underline" onClick={() => window.location.reload()}>Retry</button><button className="text-accent underline" onClick={() => void signOut(getFirebaseAuth())}>Sign out</button></>}</div>;
  return <TilawahProvider key={state.key} initialPreferences={getLocalPreferences()}><GlobalAudioProvider><AppShell>{children}</AppShell></GlobalAudioProvider></TilawahProvider>;
}
