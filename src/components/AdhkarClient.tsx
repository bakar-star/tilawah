"use client";
import { useState, useSyncExternalStore, type CSSProperties } from "react";
import { Check, Languages, RotateCcw, Sunrise, Sunset } from "lucide-react";
import { ADHKAR, CATS, DUAS, sessionNow, type Cat, type Session } from "@/lib/adhkar";

const dayKey = (s: string) => {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  return `tilawah:adhkar:${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}:${s}`;
};

export function AdhkarClient() {
  const mounted = useSyncExternalStore(() => () => {}, () => true, () => false);
  const [picked, setPicked] = useState<Session | null>(null);
  const [cat, setCat] = useState<Cat>("daily");
  const [, bump] = useState(0);
  const session: Session = mounted ? picked ?? sessionNow() : "morning";
  const bucket = cat === "daily" ? session : cat;
  const list = cat === "daily" ? ADHKAR : DUAS.filter((d) => d.cat === cat);
  let counts: Record<string, number> = {};
  let showTr = true;
  if (mounted) {
    try { counts = JSON.parse(localStorage.getItem(dayKey(bucket)) || "{}"); showTr = localStorage.getItem("tilawah:adhkar:tr") !== "0"; } catch {}
  }

  const save = (next: Record<string, number>) => {
    try { localStorage.setItem(dayKey(bucket), JSON.stringify(next)); } catch {}
    bump((n) => n + 1);
  };
  const tap = (id: string, max: number) => {
    if ((counts[id] ?? 0) >= max) return;
    save({ ...counts, [id]: (counts[id] ?? 0) + 1 });
    try { navigator.vibrate?.(8); } catch {}
  };

  const finished = list.filter((d) => (counts[d.id] ?? 0) >= d.count).length;
  const allDone = finished === list.length;

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6 px-4 pb-8 pt-6 sm:px-6 sm:pt-10">
      <header className="flex items-end justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl font-medium tracking-tight sm:text-4xl">Hisnul Muslim</h1>
          <p className="mt-1 text-sm text-ink-muted">Daily remembrance, taken from the Fortress of the Muslim.</p>
        </div>
        <span className="arabic-display text-2xl leading-none text-gold" aria-hidden="true">حصن المسلم</span>
      </header>

      <div className="cat-chips" role="group" aria-label="Choose by use">
        {CATS.map((c) => (
          <button key={c.id} type="button" className="cat-chip" aria-pressed={cat === c.id} onClick={() => setCat(c.id)}>{c.label}</button>
        ))}
      </div>

      {cat === "daily" && <div className="seg" data-s={session} role="group" aria-label="Time of day">
        <span className="seg__thumb" aria-hidden="true" />
        <button type="button" aria-pressed={session === "morning"} onClick={() => setPicked("morning")}><Sunrise className="h-4 w-4" aria-hidden="true" /> Morning</button>
        <button type="button" aria-pressed={session === "evening"} onClick={() => setPicked("evening")}><Sunset className="h-4 w-4" aria-hidden="true" /> Evening</button>
      </div>}

      <div className="flex items-center gap-3">
        <div className="adhkar-bar flex-1" role="progressbar" aria-valuemin={0} aria-valuemax={list.length} aria-valuenow={finished} aria-label="Adhkar completed">
          <span style={{ transform: `scaleX(${finished / list.length})` }} />
        </div>
        <span className="text-xs font-medium tabular-nums text-ink-muted">{finished}/{list.length}</span>
        <button type="button" className="top-icon-btn !h-9 !w-9" aria-pressed={showTr} onClick={() => { try { localStorage.setItem("tilawah:adhkar:tr", showTr ? "0" : "1"); } catch {} bump((n) => n + 1); }} aria-label="Show transliteration" title="Show transliteration"><Languages className="h-4 w-4" /></button>
        <button type="button" className="top-icon-btn !h-9 !w-9" onClick={() => save({})} aria-label="Reset this session" title="Reset this session"><RotateCcw className="h-4 w-4" /></button>
      </div>

      <ol key={bucket} className="flex flex-col gap-3" aria-live="polite">
        {list.map((d, i) => {
          const n = counts[d.id] ?? 0;
          const done = n >= d.count;
          return (
            <li key={d.id} className="dhikr p-5 sm:p-6" data-done={done ? 1 : 0} style={{ "--i": i } as CSSProperties}>
              <p dir="rtl" lang="ar" className="arabic-display text-[1.6rem] leading-[2.1] text-ink sm:text-[1.85rem]">{session === "evening" && cat === "daily" && d.arEvening ? d.arEvening : d.ar}</p>
              {showTr && d.tr && <p lang="en" className="mt-3 text-[0.95rem] italic leading-relaxed text-ink-soft">{session === "evening" && cat === "daily" && d.trEvening ? d.trEvening : d.tr}</p>}
              <p className="mt-3 max-w-prose text-sm leading-relaxed text-ink-soft">{d.en}</p>
              <div className="mt-4 flex items-center justify-between gap-3">
                <span className="text-xs text-ink-muted">{d.source}</span>
                <button type="button" className="dhikr__btn" disabled={done} onClick={() => tap(d.id, d.count)} aria-label={done ? "Completed" : `Count one, ${d.count - n} remaining`}>
                  {done ? <><Check className="h-4 w-4" aria-hidden="true" /> Done</> : d.count === 1 ? "Mark as read" : `${n} / ${d.count}`}
                </button>
              </div>
            </li>
          );
        })}
      </ol>

      {allDone && <p role="status" className="motion-enter rounded-2xl bg-accent-soft px-5 py-4 text-center text-sm font-medium text-accent">{cat === "daily" ? `Your ${session} adhkar are complete.` : "All done in this section."} May Allah accept them.</p>}
    </div>
  );
}
