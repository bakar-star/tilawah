"use client";

import { useEffect, useState } from "react";
import type { LastReadSummary } from "./home/types";
import Link from "next/link";
import { HomeDailyPractice } from "./home/HomeDailyPractice";
import { HomeQuickLinks } from "./home/HomeQuickLinks";
import { HomeStreak } from "./home/HomeStreak";
import { GentleReminder } from "./home/GentleReminder";
import type { ReadingLogDTO } from "@/lib/types";

/** Home brings together a daily plan, a useful practice action, and direct links to every space. */
export function HomeClient({ lastRead, revisionCount, log }: { lastRead: LastReadSummary | null; revisionCount: number; log: ReadingLogDTO[] }) {
  const read = lastRead ? `/reader?surah=${lastRead.surahId}&verse=${encodeURIComponent(lastRead.verseKey)}&resume=1` : "/reader?surah=1";
  const surahId = lastRead?.surahId ?? 1;
  const verseKey = lastRead?.verseKey ?? "1:2";
  const [ayah, setAyah] = useState("");
  useEffect(() => {
    let active = true;
    fetch(`${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/data/surahs/${surahId}.json`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { verses: { verseKey: string; textUthmani: string }[] } | null) => { if (active) setAyah(d?.verses.find((v) => v.verseKey === verseKey)?.textUthmani ?? ""); })
      .catch(() => {});
    return () => { active = false; };
  }, [surahId, verseKey]);

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-6 sm:px-8 sm:py-10">
      <GentleReminder />
      <section className="ink-lectern p-6 text-center sm:p-10">
        <h1 className="text-sm text-ink-muted">{lastRead ? `Continue ${lastRead.surahName}, ayah ${lastRead.verseKey}` : "Begin with Al-Fatihah"}</h1>
        <p dir="rtl" lang="ar" className="line-clamp-3 min-h-24 py-6 text-3xl leading-[2.3] text-ink sm:text-4xl sm:leading-[2.3]" style={{ fontFamily: "UthmanicHafs" }}>{ayah}</p>
        <div className="flex flex-wrap justify-center gap-3">
          <Link href={read} className="rounded-lg bg-gold px-6 py-3 font-semibold text-canvas">{lastRead ? "Continue reading" : "Start reading"}</Link>
          <Link href="/recite" className="rounded-lg border border-line-strong px-6 py-3 font-semibold text-ink hover:border-gold">Recite aloud</Link>
          <Link href="/hifz?tab=ranges" className="rounded-lg border border-line-strong px-6 py-3 font-semibold text-ink hover:border-gold">Revise ({revisionCount})</Link>
        </div>
      </section>
      <HomeStreak initialLog={log} />
      <HomeDailyPractice />
      <section aria-labelledby="often">
        <h2 id="often" className="mb-3 text-lg font-semibold text-ink">Often recited</h2>
        <ul className="grid gap-x-8 sm:grid-cols-2">
          {([[18, "Al-Kahf", "ٱلْكَهْف"], [36, "Ya-Sin", "يسٓ"], [55, "Ar-Rahman", "ٱلرَّحْمَٰن"], [56, "Al-Waqi'ah", "ٱلْوَاقِعَة"], [67, "Al-Mulk", "ٱلْمُلْك"], [112, "Al-Ikhlas", "ٱلْإِخْلَاص"]] as const).map(([n, name, ar]) => (
            <li key={n} className="border-b border-line">
              <Link href={`/reader?surah=${n}`} className="flex items-center gap-4 py-3 hover:text-gold">
                <span className="ink-star">{n}</span>
                <span className="flex-1 font-semibold">{name}</span>
                <span lang="ar" className="arabic-display text-xl text-gold">{ar}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
      <HomeQuickLinks />
    </div>
  );
}
