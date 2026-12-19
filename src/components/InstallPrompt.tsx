"use client";

import { useEffect, useState } from "react";
import { Download, Share, X } from "lucide-react";
import { useTilawah } from "./TilawahProvider";
import { decideInstallPrompt, isIosSafari, type InstallMode } from "@/lib/install-hint";

const DISMISS = "tilawah:install-dismissed";
const VISITS = "tilawah:visits";

/** A single, dismissible line offering to install the app. Shown from the second visit. */
export function InstallPrompt() {
  const { canInstallPwa, installPwa } = useTilawah();
  const [mode, setMode] = useState<InstallMode>("none");

  useEffect(() => {
    const timer = window.setTimeout(() => {
      let visits = 1, dismissedAt: number | null = null;
      try {
        let n = Number(localStorage.getItem(VISITS) ?? "0") || 0;
        if (!sessionStorage.getItem("tilawah:visit-counted")) { n += 1; localStorage.setItem(VISITS, String(n)); sessionStorage.setItem("tilawah:visit-counted", "1"); }
        visits = n || 1;
        const raw = localStorage.getItem(DISMISS);
        dismissedAt = raw ? Number(raw) || null : null;
      } catch {}
      const standalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
      setMode(decideInstallPrompt({ canInstall: canInstallPwa, ios: isIosSafari(navigator.userAgent), standalone, visits, dismissedAt, now: Date.now() }));
    }, 0);
    return () => window.clearTimeout(timer);
  }, [canInstallPwa]);

  if (mode === "none") return null;
  const dismiss = () => { try { localStorage.setItem(DISMISS, String(Date.now())); } catch {} setMode("none"); };
  return (
    <div role="region" aria-label="Install Tilawah" className="app-content-offset border-b border-line bg-wash px-4 py-2.5 text-xs text-ink">
      <div className="mx-auto flex max-w-3xl items-center gap-3">
        {mode === "native" ? <Download className="h-4 w-4 shrink-0 text-accent" aria-hidden="true" /> : <Share className="h-4 w-4 shrink-0 text-accent" aria-hidden="true" />}
        <p className="min-w-0 flex-1 leading-5">{mode === "native" ? "Install Tilawah for quick access and offline reading." : "To install: tap Share, then Add to Home Screen."}</p>
        {mode === "native" && <button type="button" onClick={() => void installPwa().then(dismiss)} className="min-h-11 shrink-0 rounded-full bg-accent px-4 text-xs font-semibold text-white">Install</button>}
        <button type="button" onClick={dismiss} aria-label="Not now" className="top-icon-btn !h-11 !w-11 shrink-0"><X className="h-4 w-4" /></button>
      </div>
    </div>
  );
}
