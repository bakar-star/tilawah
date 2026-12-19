"use client";
import { useMemo, useState, useSyncExternalStore } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { MONTHS_AR, MONTHS_EN, addDays, eventFor, firstOfMonth, hijri, isWhiteDay, monthDays, noon, shiftMonth } from "@/lib/hijri";

const WEEK = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const short = (d: Date) => d.toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" });

export function CalendarClient() {
  const mounted = useSyncExternalStore(() => () => {}, () => true, () => false);
  const [picked, setFirst] = useState<Date | null>(null);
  const first = picked ?? (mounted ? firstOfMonth(noon()) : null);

  const today = useMemo(() => noon(), []);
  const upcoming = useMemo(() => {
    const out: { date: Date; label: string; note?: string }[] = [];
    for (let i = 0; i < 400 && out.length < 4; i++) {
      const date = addDays(today, i);
      const ev = eventFor(hijri(date));
      if (ev && !ev.label.startsWith("Odd night") && out[out.length - 1]?.label !== ev.label) out.push({ date, ...ev });
    }
    return out;
  }, [today]);

  if (!first) return <div className="mx-auto max-w-2xl px-4 pt-10"><div className="skeleton h-64 rounded-2xl" aria-busy="true" /></div>;

  const t = hijri(today);
  const h = hijri(first);
  const days = monthDays(first);
  const sameMonth = t.m === h.m && t.y === h.y;
  const events = days.map((d) => ({ d, ev: eventFor(hijri(d)) })).filter((x) => x.ev);

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6 px-4 pb-8 pt-6 sm:px-6 sm:pt-10">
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

      <div key={`${h.y}-${h.m}`} className="cal motion-enter">
        {WEEK.map((w) => <span key={w} className="cal__wd" aria-hidden="true">{w}</span>)}
        {Array.from({ length: first.getDay() }, (_, i) => <span key={`b${i}`} />)}
        {days.map((d) => {
          const hd = hijri(d);
          const ev = eventFor(hd);
          const isToday = d.toDateString() === today.toDateString();
          return (
            <div key={hd.d} className="cal__day" data-today={isToday ? 1 : 0} data-white={isWhiteDay(hd) ? 1 : 0} data-fri={d.getDay() === 5 ? 1 : 0}
              aria-current={isToday ? "date" : undefined} aria-label={`${hd.d} ${MONTHS_EN[hd.m - 1]}, ${short(d)}${ev ? `, ${ev.label}` : ""}`}>
              <span className="cal__h">{hd.d}</span>
              <span className="cal__g">{d.getDate()}</span>
              {ev && <i className="cal__dot" aria-hidden="true" />}
            </div>
          );
        })}
      </div>

      <p className="-mt-2 text-xs text-ink-muted"><span className="cal__key" aria-hidden="true" /> White days (13th to 15th), a recommended fast each month.</p>

      {events.length > 0 && (
        <section aria-label="This month" className="flex flex-col gap-2">
          <h2 className="font-serif text-lg font-semibold">{sameMonth ? "This month" : MONTHS_EN[h.m - 1]}</h2>
          <ul className="flex flex-col gap-2">
            {events.filter((x, i, a) => !x.ev!.label.startsWith("Odd night") || a.findIndex((y) => y.ev!.label.startsWith("Odd night")) === i).map(({ d, ev }) => (
              <li key={d.getTime()} className="cal__ev"><span className="font-semibold">{ev!.label}</span><span className="text-xs text-ink-muted">{short(d)}{ev!.note ? `. ${ev!.note}` : ""}</span></li>
            ))}
          </ul>
        </section>
      )}

      <section aria-label="Coming up" className="flex flex-col gap-2">
        <h2 className="font-serif text-lg font-semibold">Coming up</h2>
        <ul className="flex flex-col gap-2">
          {upcoming.map((u) => <li key={u.date.getTime()} className="cal__ev"><span className="font-semibold">{u.label}</span><span className="text-xs text-ink-muted">{short(u.date)}</span></li>)}
        </ul>
      </section>

      <p className="text-xs leading-relaxed text-ink-muted">Dates follow the Umm al-Qura calendar. Local moon sighting can differ by a day, so confirm Ramadan and the Eids with your local authority.</p>
    </div>
  );
}
