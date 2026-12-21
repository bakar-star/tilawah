import Link from "next/link";
import { BookOpen, Clock3, Repeat } from "lucide-react";
import { formatRelativeTime } from "@/lib/arabic";
import { PRAYERS, type PrayerKey } from "@/lib/types";
import type { LastReadSummary } from "./types";

export function HomeAtAGlance({
  lastRead,
  revisionCount,
  nextPrayer,
}: {
  lastRead: LastReadSummary | null;
  revisionCount: number;
  nextPrayer: PrayerKey;
}) {
  const prayer = PRAYERS.find((item) => item.key === nextPrayer) ?? PRAYERS[0];
  const continueHref = lastRead
    ? lastRead.mode === "mushaf"
      ? `/reader?mode=mushaf&surah=${lastRead.surahId}&page=${lastRead.pageNumber}`
      : `/reader?surah=${lastRead.surahId}&verse=${encodeURIComponent(lastRead.verseKey)}&resume=1`
    : "/reader?surah=1";

  return (
    <section aria-labelledby="home-glance-title" className="rounded-3xl border border-line bg-surface p-4 shadow-[0_16px_48px_-36px_rgba(20,40,30,.35)] sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="eyebrow">Today at a glance</p>
          <h1 id="home-glance-title" className="mt-1 font-serif text-2xl font-semibold tracking-tight text-ink sm:text-3xl">Welcome back</h1>
        </div>
        <p className="max-w-sm text-xs leading-5 text-ink-muted sm:text-sm">A small, steady connection with the Quran is enough for today.</p>
      </div>

      <div className="mt-5 grid gap-3 md:grid-cols-[1.5fr_1fr_1fr]">
        <div className="rounded-2xl bg-[#104a39] p-4 text-white sm:p-5">
          <p className="text-[10px] font-bold uppercase tracking-[.15em] text-[#dfc185]">{lastRead ? "Where you left off" : "Begin here"}</p>
          {lastRead ? (
            <>
              <div className="mt-2 flex flex-wrap items-baseline gap-2">
                <h2 className="font-serif text-xl font-semibold sm:text-2xl">{lastRead.surahName}</h2>
                <span className="arabic-display text-xl text-[#e6c27a]" aria-label={lastRead.surahName}>{lastRead.surahArabic}</span>
              </div>
              <p className="mt-1 text-xs text-white/70">Ayah {lastRead.verseKey} · Page {lastRead.pageNumber}{lastRead.lastReadAt ? ` · ${formatRelativeTime(lastRead.lastReadAt)}` : ""}</p>
            </>
          ) : (
            <>
              <h2 className="mt-2 font-serif text-xl font-semibold sm:text-2xl">Start with Al-Fatihah</h2>
              <p className="mt-1 text-xs text-white/70">Open the reader and find your own pace.</p>
            </>
          )}
          <Link href={continueHref} className="mt-4 inline-flex min-h-10 items-center gap-2 rounded-full bg-[#e6c27a] px-4 text-xs font-bold text-[#2a1f08] transition hover:bg-[#f0d08c]">
            <BookOpen className="h-4 w-4" aria-hidden="true" /> {lastRead ? "Continue reading" : "Open reader"}
          </Link>
        </div>

        <Link href="/hifz?tab=ranges" className="group rounded-2xl border border-line bg-canvas p-4 transition hover:border-accent/40 hover:bg-surface-elevated focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent sm:p-5">
          <span className="flex items-center justify-between gap-2"><span className="grid h-9 w-9 place-items-center rounded-xl bg-accent-soft text-accent"><Repeat className="h-4 w-4" aria-hidden="true" /></span><span className="text-xs font-semibold text-accent group-hover:underline">Review →</span></span>
          <p className="mt-4 font-serif text-3xl font-semibold tabular-nums text-ink">{revisionCount}</p>
          <p className="mt-0.5 text-sm font-medium text-ink">{revisionCount === 1 ? "passage to revise" : "passages to revise"}</p>
          <p className="mt-1 text-xs text-ink-muted">Today’s revision queue</p>
        </Link>

        <Link href="/hifz?tab=salah" className="group rounded-2xl border border-line bg-canvas p-4 transition hover:border-gold-line hover:bg-surface-elevated focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold sm:p-5">
          <span className="flex items-center justify-between gap-2"><span className="grid h-9 w-9 place-items-center rounded-xl bg-gold-soft text-gold"><Clock3 className="h-4 w-4" aria-hidden="true" /></span><span className="text-xs font-semibold text-gold group-hover:underline">Prayer plan →</span></span>
          <div className="mt-4 flex items-baseline gap-2"><p className="font-serif text-2xl font-semibold text-ink">{prayer.name}</p><span className="arabic-display text-lg text-gold">{prayer.arabic}</span></div>
          <p className="mt-1 text-xs text-ink-muted">Next prayer · {prayer.window}</p>
        </Link>
      </div>
    </section>
  );
}
