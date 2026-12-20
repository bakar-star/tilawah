"use client";

import { useState } from "react";
import Link from "next/link";
import { Check, Plus, RotateCcw, Trash2, X } from "lucide-react";
import type { WirdDTO } from "@/lib/types";
import { useTilawah } from "@/components/TilawahProvider";

const SCHEDULE_LABEL: Record<WirdDTO["schedule"], string> = {
  daily: "Daily",
  nightly: "Nightly",
  friday: "Fridays",
};

export function DailyWirdManager({ initialWirds }: { initialWirds: WirdDTO[] }) {
  const { showToast } = useTilawah();
  const [wirds, setWirds] = useState(initialWirds);
  const [formOpen, setFormOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [draft, setDraft] = useState({
    title: "",
    schedule: "daily" as WirdDTO["schedule"],
    targetCount: 10,
    unit: "verses",
    linkedSurahId: 67,
  });

  const saveCount = async (wird: WirdDTO, currentCount: number) => {
    const count = Math.max(0, Math.min(wird.targetCount, currentCount));
    try {
      const response = await fetch("/api/wirds", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: wird.id, currentCount: count }),
      });
      if (!response.ok) throw new Error("Save failed");
      const data = await response.json();
      setWirds(data.wirds as WirdDTO[]);
      if (count === wird.targetCount && wird.currentCount < wird.targetCount) {
        showToast(`Alhamdulillah — “${wird.title}” complete`, "success");
      }
    } catch {
      showToast("Could not update wird. Please try again.", "gold");
    }
  };

  const createWird = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!draft.title.trim()) return;
    setSaving(true);
    try {
      const response = await fetch("/api/wirds", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: draft.title.trim(),
          schedule: draft.schedule,
          targetCount: Math.max(1, Number(draft.targetCount) || 10),
          unit: draft.unit.trim() || "verses",
          linkedSurahId: Number(draft.linkedSurahId) || null,
          linkedVerseKey: draft.linkedSurahId ? `${draft.linkedSurahId}:1` : null,
        }),
      });
      if (!response.ok) throw new Error("Save failed");
      const data = await response.json();
      setWirds(data.wirds as WirdDTO[]);
      setFormOpen(false);
      setDraft({ title: "", schedule: "daily", targetCount: 10, unit: "verses", linkedSurahId: 67 });
      showToast("Gentle wird added", "success");
    } catch {
      showToast("Could not save wird. Please try again.", "gold");
    } finally {
      setSaving(false);
    }
  };

  const deleteWird = async (id: number) => {
    try {
      const response = await fetch(`/api/wirds?id=${id}`, { method: "DELETE" });
      if (!response.ok) throw new Error("Delete failed");
      const data = await response.json();
      setWirds(data.wirds as WirdDTO[]);
      showToast("Wird removed");
    } catch {
      showToast("Could not remove wird. Please try again.", "gold");
    }
  };

  return (
    <section id="wirds" aria-labelledby="daily-wirds-title" className="scroll-mt-24 rounded-3xl border border-line bg-surface p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[.15em] text-gold">A gentle sub-section</p>
          <h2 id="daily-wirds-title" className="mt-1 font-serif text-xl font-semibold text-ink">Daily wirds</h2>
          <p className="mt-1 text-sm text-ink-muted">Optional reading goals, without streaks or pressure.</p>
        </div>
        <button type="button" onClick={() => setFormOpen(true)} className="inline-flex min-h-11 items-center gap-2 rounded-full bg-accent px-4 text-xs font-semibold text-accent-ink">
          <Plus className="h-4 w-4" aria-hidden="true" /> Add a wird
        </button>
      </div>

      {wirds.length ? (
        <ul className="mt-5 grid gap-3 md:grid-cols-2">
          {wirds.map((wird) => {
            const done = wird.currentCount >= wird.targetCount;
            const percent = Math.min(100, Math.round((wird.currentCount / Math.max(1, wird.targetCount)) * 100));
            return (
              <li key={wird.id} className="rounded-2xl border border-line bg-canvas/55 p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <span className="inline-flex rounded-full border border-line bg-wash px-2 py-0.5 text-[10px] font-semibold text-ink-muted">{SCHEDULE_LABEL[wird.schedule]}</span>
                    {wird.linkedSurahId ? (
                      <Link href={`/reader?surah=${wird.linkedSurahId}${wird.linkedVerseKey ? `&verse=${encodeURIComponent(wird.linkedVerseKey)}` : ""}`} className="mt-2 block truncate text-sm font-semibold text-ink hover:text-accent">{wird.title}</Link>
                    ) : <p className="mt-2 truncate text-sm font-semibold text-ink">{wird.title}</p>}
                  </div>
                  <div className="shrink-0 text-right"><span className="text-sm font-semibold tabular-nums text-ink">{wird.currentCount}/{wird.targetCount}</span><span className="ml-1 text-[11px] text-ink-muted">{wird.unit}</span></div>
                </div>
                <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-wash" role="progressbar" aria-label={`${wird.title} progress`} aria-valuemin={0} aria-valuemax={wird.targetCount} aria-valuenow={wird.currentCount}>
                  <div className={`h-full rounded-full ${done ? "bg-accent" : "bg-gold"}`} style={{ width: `${percent}%` }} />
                </div>
                <div className="mt-3 flex items-center justify-between gap-2">
                  <div className="flex flex-wrap gap-1.5">
                    {!done ? <>
                      <button type="button" onClick={() => void saveCount(wird, wird.currentCount + 1)} className="min-h-9 rounded-lg border border-line bg-surface px-3 text-xs font-medium text-ink-soft">+1</button>
                      <button type="button" onClick={() => void saveCount(wird, wird.targetCount)} className="min-h-9 rounded-lg bg-accent-soft px-3 text-xs font-semibold text-accent">Done</button>
                    </> : <button type="button" onClick={() => void saveCount(wird, 0)} className="inline-flex min-h-9 items-center gap-1 rounded-lg px-2 text-xs font-medium text-ink-muted"><RotateCcw className="h-3.5 w-3.5" /> Reset</button>}
                  </div>
                  {done && <Check className="h-4 w-4 text-accent" aria-label="Complete" />}
                  <button type="button" onClick={() => void deleteWird(wird.id)} className="grid h-9 w-9 place-items-center rounded-full text-ink-muted hover:bg-wash hover:text-ink" aria-label={`Remove ${wird.title}`}><Trash2 className="h-4 w-4" /></button>
                </div>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="mt-5 rounded-2xl border border-dashed border-line-strong bg-canvas/55 p-5 text-sm text-ink-muted">No wirds yet. Add a small reading intention whenever you’re ready.</p>
      )}

      {formOpen && (
        <div className="responsive-modal-viewport fixed inset-0 z-50 flex items-center justify-center bg-black/50" role="presentation" onClick={() => setFormOpen(false)}>
          <form role="dialog" aria-modal="true" aria-labelledby="wird-dialog-title" onSubmit={createWird} onClick={(event) => event.stopPropagation()} className="responsive-modal-panel w-full max-w-md space-y-4 rounded-3xl border border-line bg-surface-elevated p-5 shadow-2xl">
            <div className="flex items-start justify-between gap-4"><div><h3 id="wird-dialog-title" className="font-serif text-xl font-semibold text-ink">New gentle wird</h3><p className="mt-1 text-xs text-ink-muted">Choose a soft target you can return to.</p></div><button type="button" onClick={() => setFormOpen(false)} className="grid h-9 w-9 place-items-center rounded-full text-ink-muted hover:bg-wash" aria-label="Close"><X className="h-4 w-4" /></button></div>
            <label className="block text-xs font-semibold text-ink-soft">Name<input required maxLength={80} value={draft.title} onChange={(event) => setDraft({ ...draft, title: event.target.value })} placeholder="e.g. A few verses after Fajr" className="mt-1.5 w-full rounded-xl border border-line bg-canvas px-3 py-2.5 text-sm text-ink" /></label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block text-xs font-semibold text-ink-soft">Schedule<select value={draft.schedule} onChange={(event) => setDraft({ ...draft, schedule: event.target.value as WirdDTO["schedule"] })} className="mt-1.5 w-full rounded-xl border border-line bg-canvas px-3 py-2.5 text-sm text-ink"><option value="daily">Daily</option><option value="nightly">Nightly</option><option value="friday">Friday</option></select></label>
              <label className="block text-xs font-semibold text-ink-soft">Target<input type="number" min={1} max={10000} value={draft.targetCount} onChange={(event) => setDraft({ ...draft, targetCount: Number(event.target.value) })} className="mt-1.5 w-full rounded-xl border border-line bg-canvas px-3 py-2.5 text-sm text-ink" /></label>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <label className="block text-xs font-semibold text-ink-soft">Unit<input value={draft.unit} onChange={(event) => setDraft({ ...draft, unit: event.target.value })} className="mt-1.5 w-full rounded-xl border border-line bg-canvas px-3 py-2.5 text-sm text-ink" /></label>
              <label className="block text-xs font-semibold text-ink-soft">Surah (optional)<input type="number" min={1} max={114} value={draft.linkedSurahId || ""} onChange={(event) => setDraft({ ...draft, linkedSurahId: Number(event.target.value) || 0 })} placeholder="No surah" className="mt-1.5 w-full rounded-xl border border-line bg-canvas px-3 py-2.5 text-sm text-ink" /></label>
            </div>
            <div className="flex justify-end gap-2 pt-1"><button type="button" onClick={() => setFormOpen(false)} className="min-h-10 rounded-full border border-line px-4 text-xs font-semibold text-ink-soft">Cancel</button><button type="submit" disabled={saving} className="min-h-10 rounded-full bg-accent px-5 text-xs font-semibold text-accent-ink disabled:opacity-50">{saving ? "Saving…" : "Save wird"}</button></div>
          </form>
        </div>
      )}
    </section>
  );
}
