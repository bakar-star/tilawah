"use client";
import { useState, useSyncExternalStore } from "react";

type Entry = { date: string; text: string };
const key = (slug: string) => `tilawah:mood-journal:${slug}`;
const read = (slug: string): Entry[] => { try { return JSON.parse(localStorage.getItem(key(slug)) ?? "[]") as Entry[]; } catch { return []; } };

/** A private place to answer the pathway's reflection question. Stays on this device. */
export function MoodJournal({ slug }: { slug: string }) {
  const raw = useSyncExternalStore(
    (cb) => { window.addEventListener("storage", cb); window.addEventListener("tilawah:journal", cb); return () => { window.removeEventListener("storage", cb); window.removeEventListener("tilawah:journal", cb); }; },
    () => localStorage.getItem(key(slug)) ?? "[]",
    () => "[]",
  );
  const entries = (() => { try { return JSON.parse(raw) as Entry[]; } catch { return []; } })();
  const [text, setText] = useState("");
  const [failed, setFailed] = useState(false);

  const save = () => {
    const t = text.trim();
    if (!t) return;
    try {
      localStorage.setItem(key(slug), JSON.stringify([{ date: new Date().toISOString(), text: t.slice(0, 2000) }, ...read(slug)].slice(0, 30)));
      window.dispatchEvent(new Event("tilawah:journal"));
      setText(""); setFailed(false);
    } catch { setFailed(true); }
  };

  return (
    <section aria-label="Your reflection" className="space-y-2">
      <label htmlFor={`journal-${slug}`} className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">Your reflection · private to this device</label>
      <textarea id={`journal-${slug}`} value={text} onChange={(e) => setText(e.target.value)} rows={3} maxLength={2000}
        className="w-full rounded-2xl border border-line bg-surface p-3 text-sm text-ink outline-none focus-visible:ring-2 focus-visible:ring-accent" />
      <div className="flex items-center gap-3">
        <button type="button" onClick={save} disabled={!text.trim()} className="min-h-11 rounded-full bg-accent px-5 text-sm font-semibold text-accent-ink hover:bg-accent-hover disabled:opacity-50">Save reflection</button>
        {entries.length > 0 && <span className="text-xs text-ink-muted">{entries.length} saved</span>}
      </div>
      {failed && <p role="alert" className="text-xs text-[var(--tj-madd)]">Couldn’t save. Browser storage may be full or blocked.</p>}
      {entries[0] && (
        <p className="rounded-xl bg-wash p-3 text-xs leading-relaxed text-ink-soft">
          <span className="font-semibold">{new Date(entries[0].date).toLocaleDateString()}:</span> {entries[0].text}
        </p>
      )}
    </section>
  );
}
