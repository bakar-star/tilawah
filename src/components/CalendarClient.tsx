"use client";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { CalendarDays, ChevronLeft, ChevronRight, Share2 } from "lucide-react";
import { MONTHS_AR, MONTHS_EN, eventFor, firstOfMonth, hijri, isWhiteDay, monthDays, noon, shiftMonth } from "@/lib/hijri";
import { importantDays, monthNote, shareText, type ImportantDay } from "@/lib/calendar-events";
import { localDateKey } from "@/lib/local-date";
import { useTilawah } from "@/components/TilawahProvider";
import { SectionBackLink } from "@/components/SectionBackLink";

const WEEK = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const short = (d: Date) => d.toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" });

const fullDate = (d: Date) => d.toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" });
const span = (it: ImportantDay) => (it.start.getTime() === it.end.getTime() ? fullDate(it.start) : `${fullDate(it.start)} – ${fullDate(it.end)}`);

/** Today at noon, refreshed when the app comes back to the foreground so it stays right past midnight. */
function useToday() {
  const [today, setToday] = useState(() => noon());
  useEffect(() => {
    const refresh = () => setToday((cur) => (localDateKey(cur) === localDateKey() ? cur : noon()));
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("focus", refresh);
    return () => { document.removeEventListener("visibilitychange", refresh); window.removeEventListener("focus", refresh); };
  }, []);
  return today;
}

export function CalendarClient() {
  const { showToast } = useTilawah();
  const mounted = useSyncExternalStore(() => () => {}, () => true, () => false);
  const [picked, setFirst] = useState<Date | null>(null);
  const [focusToday, setFocusToday] = useState(0);
  const today = useToday();
  const first = picked ?? (mounted ? firstOfMonth(today) : null);

  const upcoming = useMemo(() => {
    const out: ImportantDay[] = [];
    let month = firstOfMonth(today);
    for (let i = 0; i < 15 && out.length < 5; i++, month = shiftMonth(month, 1)) {
      for (const it of importantDays(month)) if (it.end >= today && it.label !== "Six days of Shawwal") out.push(it);
    }
    return out.slice(0, 5);
  }, [today]);

  // After "Today", move focus to today's cell so the exact day is found and announced.
  useEffect(() => {
    if (!focusToday) return;
    const el = document.querySelector<HTMLElement>('[data-today="1"]');
    el?.focus();
    el?.scrollIntoView?.({ block: "center", behavior: "smooth" });
  }, [focusToday]);

  const share = async (text: string, title: string) => {
    try {
      if (navigator.share) { await navigator.share({ title, text }); return; }
      await navigator.clipboard.writeText(text);
      showToast("Copied. You can paste it anywhere to share.", "success");
    } catch (e) {
      if ((e as DOMException)?.name !== "AbortError") showToast("Couldn’t share. Please try again.", "gold");
    }
  };

  if (!first) return <div className="mx-auto max-w-2xl px-4 pt-10"><div className="skeleton h-64 rounded-2xl" aria-busy="true" /></div>;

  const t = hijri(today);
  const h = hijri(first);
  const days = monthDays(first);
  const sameMonth = t.m === h.m && t.y === h.y;
  const important = importantDays(first);
  const note = monthNote(h.m);
  const monthTitle = `${MONTHS_EN[h.m - 1]} ${h.y} AH`;
  const goToday = () => { setFirst(null); setFocusToday((n) => n + 1); };

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6 px-4 pb-8 pt-6 sm:px-6 sm:pt-10">
      <SectionBackLink href="/daily" label="Daily" />
      <header className="flex items-end justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl font-medium tracking-tight sm:text-4xl">{t.d} {MONTHS_EN[t.m - 1]} {t.y}</h1>
          <p className="mt-1 text-sm text-ink-muted" suppressHydrationWarning>{today.toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}</p>
        </div>
        <span className="arabic-display text-2xl leading-none text-gold" aria-hidden="true">{MONTHS_AR[t.m - 1]}</span>
      </header>

      <div className="flex items-center justify-between gap-3">
        <button type="button" className="top-icon-btn" aria-label="Previous month" onClick={() => setFirst(shiftMonth(first, -1))}><ChevronLeft className="h-4 w-4 rtl:rotate-180" /></button>
        <div className="text-center">
          <p className="font-serif text-xl font-medium">{MONTHS_EN[h.m - 1]} {h.y} AH</p>
          <p className="arabic-display text-base leading-tight text-gold" aria-hidden="true">{MONTHS_AR[h.m - 1]}</p>
        </div>
        <button type="button" className="top-icon-btn" aria-label="Next month" onClick={() => setFirst(shiftMonth(first, 1))}><ChevronRight className="h-4 w-4 rtl:rotate-180" /></button>
      </div>
      <div className="-mt-3 flex justify-center">
        <button type="button" onClick={goToday} className="inline-flex min-h-11 items-center gap-2 rounded-full border border-line bg-surface px-4 text-xs font-semibold text-accent hover:bg-wash" aria-label={sameMonth ? "Go to today" : `Back to today, ${t.d} ${MONTHS_EN[t.m - 1]}`}>
          <CalendarDays className="h-4 w-4" aria-hidden="true" /> {sameMonth ? "Today" : `Back to today · ${t.d} ${MONTHS_EN[t.m - 1]}`}
        </button>
      </div>

      <div key={`${h.y}-${h.m}`} className="cal motion-enter">
        {WEEK.map((w) => <span key={w} className="cal__wd" aria-hidden="true">{w}</span>)}
        {Array.from({ length: first.getDay() }, (_, i) => <span key={`b${i}`} />)}
        {days.map((d) => {
          const hd = hijri(d);
          const ev = eventFor(hd);
          const isToday = d.toDateString() === today.toDateString();
          return (
            <div key={hd.d} className="cal__day" tabIndex={isToday ? -1 : undefined} data-today={isToday ? 1 : 0} data-white={isWhiteDay(hd) ? 1 : 0} data-fri={d.getDay() === 5 ? 1 : 0}
              aria-current={isToday ? "date" : undefined} aria-label={`${hd.d} ${MONTHS_EN[hd.m - 1]}, ${short(d)}${ev ? `, ${ev.label}` : ""}`}>
              <span className="cal__h">{hd.d}</span>
              <span className="cal__g">{d.getDate()}</span>
              {ev && <i className="cal__dot" aria-hidden="true" />}
            </div>
          );
        })}
      </div>

      <p className="-mt-2 text-xs text-ink-muted"><span className="cal__key" aria-hidden="true" /> White days (13th to 15th), a recommended fast each month.</p>

      <section aria-labelledby="important-days" className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-3">
          <h2 id="important-days" className="font-serif text-lg font-semibold">Important days in {MONTHS_EN[h.m - 1]}</h2>
          {important.length > 0 && <button type="button" onClick={() => void share(shareText(important, first, fullDate), `Important days in ${monthTitle}`)} className="inline-flex min-h-11 items-center gap-2 rounded-full border border-line px-4 text-xs font-semibold text-accent hover:bg-wash"><Share2 className="h-4 w-4" aria-hidden="true" /> Share</button>}
        </div>
        {note && <p className="text-xs text-ink-muted">{note}</p>}
        {important.length === 0 ? <p className="text-sm text-ink-muted">No fixed days this month apart from the white days above.</p> : (
          <ul className="flex flex-col gap-2">
            {important.map((it) => (
              <li key={`${it.label}-${it.fromDay}`} className="cal__ev !flex-row items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <span className="font-semibold">{it.label}</span>
                  <span className="mt-0.5 block text-xs text-ink-muted">{it.fromDay === it.toDay ? it.fromDay : `${it.fromDay}–${it.toDay}`} {MONTHS_EN[h.m - 1]} · {span(it)}</span>
                  {it.note && <span className="mt-0.5 block text-xs text-ink-muted">{it.note}</span>}
                </div>
                <button type="button" onClick={() => void share(shareText([it], first, fullDate), it.label)} aria-label={`Share ${it.label}`} className="top-icon-btn !h-11 !w-11 shrink-0"><Share2 className="h-4 w-4" /></button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-label="Coming up" className="flex flex-col gap-2">
        <h2 className="font-serif text-lg font-semibold">Coming up</h2>
        <ul className="flex flex-col gap-2">
          {upcoming.map((u) => <li key={`${u.label}-${u.start.getTime()}`} className="cal__ev"><span className="font-semibold">{u.label}</span><span className="text-xs text-ink-muted">{span(u)}</span></li>)}
        </ul>
      </section>

      <p className="text-xs leading-relaxed text-ink-muted">Dates follow the Umm al-Qura calendar. Local moon sighting can differ by a day, so confirm Ramadan and the Eids with your local authority.</p>
    </div>
  );
}
