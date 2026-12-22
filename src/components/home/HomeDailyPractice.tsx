"use client";

import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import { ArrowUpRight, Check, Sunrise, Sunset } from "lucide-react";
import { ADHKAR, sessionNow, type Session } from "@/lib/adhkar";
import { readAdhkarCounts, writeAdhkarCounts } from "@/lib/adhkar-tools";

const HIGHLIGHTS = ADHKAR.slice(0, 3);

export function HomeDailyPractice() {
  const mounted = useSyncExternalStore(() => () => {}, () => true, () => false);
  const [pickedSession, setPickedSession] = useState<Session | null>(null);
  const [, refresh] = useState(0);
  const requestedSession = mounted ? new URLSearchParams(window.location.search).get("session") : null;
  const session: Session = mounted
    ? pickedSession ?? (requestedSession === "evening" || requestedSession === "morning" ? requestedSession : sessionNow())
    : "morning";
  const counts = mounted ? readAdhkarCounts(session) : {};
  const completed = HIGHLIGHTS.filter((item) => (counts[item.id] ?? 0) >= item.count).length;
  const allDone = completed === HIGHLIGHTS.length;
  const SessionIcon = session === "morning" ? Sunrise : Sunset;
  const label = session === "morning" ? "Morning adhkar" : "Evening adhkar";

  const countOne = (id: string, limit: number) => {
    if (!mounted) return;
    const current = readAdhkarCounts(session);
    const next = Math.min(limit, (current[id] ?? 0) + 1);
    writeAdhkarCounts(session, { ...current, [id]: next });
    refresh((value) => value + 1);
  };

  return (
    <section aria-labelledby="home-daily-title" className="rounded-3xl border border-line bg-surface p-4 shadow-[0_16px_48px_-36px_rgba(20,40,30,.35)] sm:p-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <p className="eyebrow">A gentle daily practice</p>
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <SessionIcon className="h-5 w-5 text-gold" aria-hidden="true" />
            <h2 id="home-daily-title" className="font-serif text-2xl font-semibold tracking-tight text-ink sm:text-3xl">{label}</h2>
          </div>
          <p className="mt-1 max-w-2xl text-sm leading-6 text-ink-muted">A few words of remembrance to begin or close the day. Your count is saved on this device and shared with Hisnul Muslim.</p>
        </div>
        <div className="grid grid-cols-2 gap-1 rounded-full border border-line bg-canvas p-1 sm:shrink-0" role="group" aria-label="Choose morning or evening adhkar">
          {(["morning", "evening"] as const).map((value) => {
            const selected = session === value;
            const Icon = value === "morning" ? Sunrise : Sunset;
            return (
              <button
                key={value}
                type="button"
                aria-pressed={selected}
                onClick={() => setPickedSession(value)}
                className={`inline-flex min-h-10 items-center justify-center gap-1.5 rounded-full px-3 text-xs font-semibold transition-colors ${selected ? "bg-accent text-accent-ink shadow-sm" : "text-ink-muted hover:text-ink"}`}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
                {value === "morning" ? "Morning" : "Evening"}
              </button>
            );
          })}
        </div>
      </div>

      <div className="mt-5 flex items-center gap-3">
        <div className="adhkar-bar flex-1" role="progressbar" aria-valuemin={0} aria-valuemax={HIGHLIGHTS.length} aria-valuenow={completed} aria-label={`${label} highlights completed`}>
          <span style={{ transform: `scaleX(${completed / HIGHLIGHTS.length})` }} />
        </div>
        <span className="shrink-0 text-xs font-medium tabular-nums text-ink-muted">{completed}/{HIGHLIGHTS.length}</span>
      </div>

      <p className="mt-3 text-[11px] text-ink-muted lg:hidden" aria-hidden="true">Swipe for the next reminder →</p>
      <div className="-mx-4 mt-1.5 flex min-w-0 snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-2 [scrollbar-width:none] sm:-mx-6 sm:px-6 lg:mx-0 lg:mt-3 lg:grid lg:grid-cols-3 lg:overflow-visible lg:px-0 lg:pb-0 [&::-webkit-scrollbar]:hidden">
        {HIGHLIGHTS.map((item, index) => {
          const count = counts[item.id] ?? 0;
          const done = count >= item.count;
          const arabic = session === "evening" && item.arEvening ? item.arEvening : item.ar;
          return (
            <article key={item.id} className="flex w-[86%] shrink-0 snap-center flex-col rounded-2xl sm:w-[62%] lg:w-auto border border-line bg-canvas p-4 sm:p-5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-bold uppercase tracking-[.14em] text-ink-muted">Reminder {index + 1}</span>
                <span className="rounded-full border border-gold-line/70 bg-gold-soft px-2 py-1 text-[10px] font-semibold text-gold">{item.source} · {item.count}×</span>
              </div>
              <p dir="rtl" lang="ar" className="arabic-display mt-3 text-right text-[1.45rem] leading-[2] text-ink sm:text-[1.6rem]">{arabic}</p>
              <p className="mt-2 flex-1 text-xs leading-5 text-ink-soft">{item.en}</p>
              {item.tr && (
                <details className="mt-3 text-xs text-ink-muted">
                  <summary className="cursor-pointer font-semibold text-accent">Show transliteration</summary>
                  <p lang="en" className="mt-2 leading-5">{item.tr}</p>
                </details>
              )}
              <button
                type="button"
                disabled={done || !mounted}
                onClick={() => countOne(item.id, item.count)}
                aria-label={done ? `${item.id} complete` : `Count one, ${item.count - count} remaining`}
                className={`mt-4 inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition-colors disabled:cursor-default ${done ? "border-accent/30 bg-accent-soft text-accent" : "border-line bg-surface text-ink hover:border-accent/50 hover:text-accent"}`}
              >
                {done ? <><Check className="h-3.5 w-3.5" aria-hidden="true" /> Complete</> : item.count === 1 ? "Mark as read" : `${count} / ${item.count} · tap to count`}
              </button>
            </article>
          );
        })}
      </div>

      <div className="mt-4 flex flex-col gap-2 rounded-2xl bg-accent-soft/60 p-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs leading-5 text-ink-soft">{allDone ? `This small ${session} set is complete. Keep going with the full collection whenever you’re ready.` : "Take your time; you can return to the full morning and evening collection at any point."}</p>
        <Link href={`/adhkar?session=${session}`} className="inline-flex min-h-10 shrink-0 items-center justify-center gap-1.5 rounded-full border border-accent/25 bg-surface px-4 text-xs font-semibold text-accent transition hover:border-accent/50">
          Explore all adhkar <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>
    </section>
  );
}
