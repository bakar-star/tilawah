"use client";
import { useEffect } from "react";
import { useTilawah } from "./TilawahProvider";
import type { ThemeMode } from "@/lib/types";

const KEY_ON = "tilawah:auto-theme";
const KEY_LAST = "tilawah:auto-theme-last";

/** Local-hour approximation: paper at dawn, daylight, sepia toward Maghrib, emerald then navy at night. */
export function themeForHour(h: number): ThemeMode {
  if (h >= 5 && h < 9) return "paper";
  if (h >= 9 && h < 17) return "daylight";
  if (h >= 17 && h < 19) return "sepia";
  if (h >= 19 && h < 22) return "emerald";
  return "navy";
}

/**
 * Applies the time-of-day theme once whenever the period changes, so a manual choice
 * stays in place until the next change. Switched on from the command palette.
 */
export function AutoTheme() {
  const { updatePreferences } = useTilawah();
  useEffect(() => {
    const tick = () => {
      try {
        if (localStorage.getItem(KEY_ON) !== "1") return;
        const next = themeForHour(new Date().getHours());
        if (localStorage.getItem(KEY_LAST) === next) return;
        localStorage.setItem(KEY_LAST, next);
        updatePreferences({ theme: next });
      } catch {}
    };
    tick();
    const id = window.setInterval(tick, 60_000);
    window.addEventListener("tilawah:auto-theme", tick);
    return () => { window.clearInterval(id); window.removeEventListener("tilawah:auto-theme", tick); };
  }, [updatePreferences]);
  return null;
}

export function toggleAutoTheme(): boolean {
  try {
    const on = localStorage.getItem(KEY_ON) !== "1";
    localStorage.setItem(KEY_ON, on ? "1" : "0");
    localStorage.removeItem(KEY_LAST);
    window.dispatchEvent(new CustomEvent("tilawah:auto-theme"));
    return on;
  } catch { return false; }
}
