"use client";
import { useEffect, useState } from "react";
import { useI18n } from "@/lib/i18n";

const PRESETS = [10, 20, 30];

/** Hifz focus timer: dims everything except the Reader while it runs. */
export function FocusTimer() {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [left, setLeft] = useState(0); // seconds, 0 = idle
  useEffect(() => {
    const on = () => setOpen(true);
    window.addEventListener("tilawah:focus-timer", on);
    return () => window.removeEventListener("tilawah:focus-timer", on);
  }, []);
  useEffect(() => {
    document.documentElement.toggleAttribute("data-hifz-focus", left > 0);
    if (left <= 0) return;
    const t = setInterval(() => setLeft((s) => s - 1), 1000);
    return () => clearInterval(t);
  }, [left > 0]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => document.documentElement.removeAttribute("data-hifz-focus"), []);

  const mm = String(Math.floor(left / 60)).padStart(2, "0");
  const ss = String(left % 60).padStart(2, "0");
  if (left > 0) {
    return (
      <div className="fixed bottom-24 inset-x-0 z-[250] flex justify-center md:bottom-6" role="timer" aria-live="off">
        <div className="flex items-center gap-4 rounded-full border border-gold-line bg-surface-elevated px-5 py-2.5 shadow-[var(--shadow-dock)]">
          <span className="font-mono text-lg font-semibold tabular-nums text-ink">{mm}:{ss}</span>
          <button type="button" onClick={() => setLeft(0)} className="text-sm font-semibold text-accent">{t("timer.end")}</button>
        </div>
      </div>
    );
  }
  if (!open) return null;
  return (
    <div className="responsive-modal-viewport fixed inset-0 z-[300] flex items-center justify-center bg-black/40" onMouseDown={(e) => e.target === e.currentTarget && setOpen(false)}>
      <div role="dialog" aria-modal="true" aria-label="Focus timer" className="responsive-modal-panel w-full max-w-xs space-y-4 rounded-2xl border border-line bg-surface-elevated p-5">
        <h2 className="font-serif text-lg font-semibold text-ink">{t("timer.title")}</h2>
        <p className="text-sm text-ink-muted">{t("timer.body")}</p>
        <div className="grid grid-cols-3 gap-2">
          {PRESETS.map((m) => (
            <button key={m} type="button" onClick={() => { setLeft(m * 60); setOpen(false); }} className="min-h-11 rounded-xl border border-line font-semibold text-ink hover:border-accent">{t("timer.min", { n: m })}</button>
          ))}
        </div>
        <button type="button" onClick={() => setOpen(false)} className="text-sm font-semibold text-ink-muted">{t("common.cancel")}</button>
      </div>
    </div>
  );
}
