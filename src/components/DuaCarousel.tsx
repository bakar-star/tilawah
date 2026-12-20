"use client";

import { useCallback, useRef, useState, type KeyboardEvent } from "react";
import { Check, ChevronLeft, ChevronRight, Heart, Share2 } from "lucide-react";
import type { Item } from "@/lib/adhkar-tools";

const reduced = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** One dua per screen. Swipe or scroll sideways to move between them. */
export function DuaCarousel({ items, countOf, onTap, favs, onToggleFav, onShare, showTr, arabicFor, trFor, label }: {
  items: Item[];
  countOf: (d: Item) => number;
  /** Returns true when this tap completed the dhikr. */
  onTap: (d: Item) => boolean;
  favs: string[];
  onToggleFav: (id: string) => void;
  onShare: (d: Item) => void;
  showTr: boolean;
  arabicFor: (d: Item) => string;
  trFor: (d: Item) => string | undefined;
  label: string;
}) {
  const scroller = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  const last = items.length - 1;

  const goTo = useCallback((i: number) => {
    const el = scroller.current;
    if (!el) return;
    const next = Math.min(last, Math.max(0, i));
    el.scrollTo({ left: next * el.clientWidth, behavior: reduced() ? "auto" : "smooth" });
  }, [last]);

  const onScroll = () => {
    const el = scroller.current;
    if (!el || !el.clientWidth) return;
    setIndex(Math.min(last, Math.max(0, Math.round(el.scrollLeft / el.clientWidth))));
  };

  // The parent remounts this component when the list itself changes (category, search, session),
  // so removing a favourite does not throw you back to the first dua.

  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.target !== e.currentTarget) return;
    if (e.key === "ArrowRight") { e.preventDefault(); goTo(index + 1); }
    else if (e.key === "ArrowLeft") { e.preventDefault(); goTo(index - 1); }
    else if (e.key === "Home") { e.preventDefault(); goTo(0); }
    else if (e.key === "End") { e.preventDefault(); goTo(last); }
  };

  const tap = (d: Item, i: number) => {
    if (onTap(d) && i < last) window.setTimeout(() => goTo(i + 1), reduced() ? 0 : 500);
  };

  return (
    <div className="flex flex-col gap-3">
      <div
        ref={scroller}
        onScroll={onScroll}
        onKeyDown={onKey}
        tabIndex={0}
        role="region"
        aria-roledescription="carousel"
        aria-label={label}
        className="-mx-4 flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain px-4 [scrollbar-width:none] focus-visible:outline-2 focus-visible:outline-offset-2 sm:mx-0 sm:px-0 [&::-webkit-scrollbar]:hidden"
        style={{ scrollPaddingInline: 0 }}
      >
        {items.map((d, i) => {
          const n = countOf(d);
          const done = n >= d.count;
          const fav = favs.includes(d.id);
          const tr = trFor(d);
          return (
            <div key={d.id} role="group" aria-roledescription="slide" aria-label={`${i + 1} of ${items.length}`} className="w-full shrink-0 snap-center snap-always px-1.5 sm:px-0">
              <article className="dhikr max-h-[68vh] overflow-y-auto p-5 sm:p-6" data-done={done ? 1 : 0}>
                <p dir="rtl" lang="ar" className="arabic-display text-[1.6rem] leading-[2.1] text-ink sm:text-[1.85rem]">{arabicFor(d)}</p>
                {showTr && tr && <p lang="en" className="mt-3 text-[0.95rem] italic leading-relaxed text-ink-soft">{tr}</p>}
                <p className="mt-3 max-w-prose text-sm leading-relaxed text-ink-soft">{d.en}</p>
                {d.audio && <audio className="mt-3 w-full" controls preload="none" src={d.audio} aria-label="Recitation" />}
                <p className="mt-4 text-xs text-ink-muted">{d.source}</p>
                <div className="mt-3 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-1.5">
                    <button type="button" className="top-icon-btn !h-11 !w-11" aria-pressed={fav} aria-label={fav ? "Remove from favourites" : "Add to favourites"} onClick={() => onToggleFav(d.id)}><Heart className={`h-4 w-4 ${fav ? "fill-current text-accent" : ""}`} /></button>
                    <button type="button" className="top-icon-btn !h-11 !w-11" aria-label="Share as image" onClick={() => onShare(d)}><Share2 className="h-4 w-4" /></button>
                  </div>
                  <button type="button" className="dhikr__btn" disabled={done} onClick={() => tap(d, i)} aria-label={done ? "Completed" : `Count one, ${d.count - n} remaining`}>
                    {done ? <><Check className="h-4 w-4" aria-hidden="true" /> Done</> : d.count === 1 ? "Mark as read" : `${n} / ${d.count}`}
                  </button>
                </div>
              </article>
            </div>
          );
        })}
      </div>

      <div className="flex items-center justify-between gap-3">
        <button type="button" className="top-icon-btn !h-11 !w-11" aria-label="Previous dua" disabled={index === 0} onClick={() => goTo(index - 1)}><ChevronLeft className="h-5 w-5" /></button>
        <p role="status" aria-live="polite" className="text-sm font-medium tabular-nums text-ink-soft">{index + 1} / {items.length}<span className="sr-only"> duas. Swipe sideways or use the arrow buttons.</span></p>
        <button type="button" className="top-icon-btn !h-11 !w-11" aria-label="Next dua" disabled={index === last} onClick={() => goTo(index + 1)}><ChevronRight className="h-5 w-5" /></button>
      </div>
    </div>
  );
}
