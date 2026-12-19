"use client";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Check, ChevronLeft, ChevronRight, Languages, RotateCcw, Sunrise, Sunset } from "lucide-react";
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
  const [index, setIndex] = useState(0);
  const pager = useRef<HTMLOListElement>(null);
  const advance = useRef<number | null>(null);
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
    const next = (counts[id] ?? 0) + 1;
    save({ ...counts, [id]: next });
    try { navigator.vibrate?.(8); } catch {}
    // Finishing a dua glides to the next one.
    if (next >= max) {
      if (advance.current) window.clearTimeout(advance.current);
      advance.current = window.setTimeout(() => goTo(index + 1), 450);
    }
  };

  const goTo = useCallback((i: number) => {
    const el = pager.current;
    if (!el) return;
    const target = Math.max(0, Math.min(el.children.length - 1, i));
    const slide = el.children[target] as HTMLElement | undefined;
    slide?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", inline: "start", block: "nearest" });
  }, []);

  // Keep the counter in step with the slide the reader has swiped to.
  const onScroll = () => {
    const el = pager.current;
    if (!el || !el.clientWidth) return;
    setIndex(Math.round(Math.abs(el.scrollLeft) / el.clientWidth));
  };

  // A new section starts at its first dua (the list is re-keyed, so it also remounts scrolled to the start).
  const [seenBucket, setSeenBucket] = useState(bucket);
  if (seenBucket !== bucket) { setSeenBucket(bucket); setIndex(0); }
  useEffect(() => () => { if (advance.current) window.clearTimeout(advance.current); }, []);

  const finished = list.filter((d) => (counts[d.id] ?? 0) >= d.count).length;
  const allDone = finished === list.length;

  return (
    <div className="adhkar-page mx-auto flex w-full max-w-2xl flex-col gap-2.5 px-4 pt-3 sm:px-6 sm:pt-6">
      <header className="flex items-end justify-between gap-4">
        <div>
          <h1 className="font-serif text-2xl font-medium tracking-tight sm:text-4xl">Hisnul Muslim</h1>
          <p className="mt-0.5 hidden text-sm text-ink-muted sm:block">Daily remembrance, taken from the Fortress of the Muslim.</p>
        </div>
        <span className="arabic-display text-xl leading-none text-gold sm:text-2xl" aria-hidden="true">حصن المسلم</span>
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

      <div className="dua-stage" onKeyDown={(e) => { if (e.key === "ArrowRight") { e.preventDefault(); goTo(index + (document.dir === "rtl" ? -1 : 1)); } else if (e.key === "ArrowLeft") { e.preventDefault(); goTo(index + (document.dir === "rtl" ? 1 : -1)); } }}>
        <ol key={bucket} ref={pager} onScroll={onScroll} className="dua-pager" tabIndex={0} aria-label="Duas. Swipe sideways for the next one." aria-live="polite">
          {list.map((d, i) => {
            const n = counts[d.id] ?? 0;
            const done = n >= d.count;
            return (
              <li key={d.id} className="dua-slide" aria-roledescription="slide" aria-label={`${i + 1} of ${list.length}`} aria-hidden={Math.abs(i - index) > 1 ? true : undefined}>
                <article className="dhikr dua-card" data-done={done ? 1 : 0}>
                  <div className="dua-card__body">
                    <p dir="rtl" lang="ar" className="arabic-display text-[1.45rem] leading-[2] text-ink sm:text-[1.85rem] sm:leading-[2.1]">{session === "evening" && cat === "daily" && d.arEvening ? d.arEvening : d.ar}</p>
                    {showTr && d.tr && <p lang="en" className="mt-3 text-[0.95rem] italic leading-relaxed text-ink-soft">{session === "evening" && cat === "daily" && d.trEvening ? d.trEvening : d.tr}</p>}
                    <p className="mt-3 max-w-prose text-sm leading-relaxed text-ink-soft">{d.en}</p>
                  </div>
                  <div className="dua-card__foot">
                    <span className="min-w-0 text-xs text-ink-muted">{d.source}</span>
                    <button type="button" className="dhikr__btn shrink-0" disabled={done} onClick={() => tap(d.id, d.count)} aria-label={done ? "Completed" : `Count one, ${d.count - n} remaining`}>
                      {done ? <><Check className="h-4 w-4" aria-hidden="true" /> Done</> : d.count === 1 ? "Mark as read" : `${n} / ${d.count}`}
                    </button>
                  </div>
                </article>
              </li>
            );
          })}
        </ol>
      </div>

      <div className="flex items-center justify-center gap-3">
        <button type="button" className="top-icon-btn disabled:opacity-40" onClick={() => goTo(index - 1)} disabled={index <= 0} aria-label="Previous dua"><ChevronLeft className="h-5 w-5 rtl:rotate-180" /></button>
        <p className="min-w-28 text-center text-xs font-medium tabular-nums text-ink-muted" aria-live="off">{Math.min(index + 1, list.length)} of {list.length}<span className="block text-[0.6875rem] font-normal sm:hidden">swipe for the next</span></p>
        <button type="button" className="top-icon-btn disabled:opacity-40" onClick={() => goTo(index + 1)} disabled={index >= list.length - 1} aria-label="Next dua"><ChevronRight className="h-5 w-5 rtl:rotate-180" /></button>
      </div>

      {allDone && <p role="status" className="motion-enter rounded-2xl bg-accent-soft px-5 py-3 text-center text-sm font-medium text-accent">{cat === "daily" ? `Your ${session} adhkar are complete.` : "All done in this section."} May Allah accept them.</p>}
    </div>
  );
}
