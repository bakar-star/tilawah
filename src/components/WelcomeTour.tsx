"use client";

import { useEffect, useState } from "react";
import { Compass, Headphones, Search, X } from "lucide-react";

const KEY = "tilawah:welcome-v2";

/** A one-time, dismissible tour of the new navigation. */
export function WelcomeTour() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const id = window.setTimeout(() => {
      try { if (!localStorage.getItem(KEY)) setOpen(true); } catch { /* storage unavailable: skip the tour */ }
    }, 1200);
    return () => window.clearTimeout(id);
  }, []);

  const close = () => {
    setOpen(false);
    try { localStorage.setItem(KEY, "1"); } catch { /* ignore */ }
  };

  if (!open) return null;
  return (
    <aside
      role="dialog"
      aria-label="Welcome to the new Tilawah"
      className="no-print motion-toast fixed z-50 left-4 right-4 bottom-[calc(6.5rem+env(safe-area-inset-bottom))] md:left-auto md:right-6 md:bottom-6 md:w-[22rem] rounded-3xl border border-line bg-surface-elevated p-5 dock-shadow"
    >
      <button type="button" onClick={close} aria-label="Dismiss welcome tips" className="absolute right-3 top-3 grid h-9 w-9 place-items-center rounded-full text-ink-muted hover:bg-wash hover:text-ink">
        <X className="w-4 h-4" />
      </button>
      <p className="eyebrow">What’s new</p>
      <h2 className="mt-1 font-serif text-xl font-semibold text-ink">A fresh look for Tilawah</h2>
      <ul className="mt-3 space-y-2.5 text-sm text-ink-soft">
        <li className="flex gap-3"><Compass className="mt-0.5 h-4 w-4 shrink-0 text-accent" /> Everything lives in the new side menu (bottom bar on your phone).</li>
        <li className="flex gap-3"><Search className="mt-0.5 h-4 w-4 shrink-0 text-accent" /> Press ⌘K or Ctrl K anywhere to search the Quran.</li>
        <li className="flex gap-3"><Headphones className="mt-0.5 h-4 w-4 shrink-0 text-accent" /> Pick up reading or listening right from Home.</li>
      </ul>
      <button type="button" onClick={close} className="mt-4 inline-flex min-h-11 w-full items-center justify-center rounded-full bg-accent text-sm font-semibold text-accent-ink hover:bg-accent-hover transition-colors">
        Got it
      </button>
    </aside>
  );
}
