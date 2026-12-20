"use client";
import { WeeklyReviewCard } from "@/components/WeeklyReviewCard";
import { useMemo, useState } from "react";
import Link from "next/link";
import type { HifzRangeDTO, KhatamPlanDTO, MistakeMarkerDTO, MutashabihatDTO, SurahDTO } from "@/lib/types";
import { PrayerPlan, ProgressShelf } from "./ProgressShelf";
import { EmptyState } from "./EmptyState";
import { Target } from "lucide-react";
import { SectionBackLink } from "./SectionBackLink";

type Tab = "lookalikes" | "weak";

export function PracticeClient({ surahs, mutashabihat, mistakes, khatam, ranges }: { surahs: SurahDTO[]; mutashabihat: MutashabihatDTO[]; mistakes: MistakeMarkerDTO[]; khatam: KhatamPlanDTO | null; ranges: HifzRangeDTO[] }) {
  const [tab, setTab] = useState<Tab>("lookalikes");
  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-8">
      <SectionBackLink href="/memorise" label="Memorise" />
      <header className="space-y-1">
        <h1 className="font-serif text-3xl font-semibold text-ink">Practice</h1>
        <p className="text-sm text-ink-muted">Track your journey and train the places where memorisation slips.</p>
      </header>
      <PrayerPlan ranges={ranges} />
      <ProgressShelf khatam={khatam} />
      <div role="tablist" aria-label="Practice mode" className="flex gap-2">
        {([["lookalikes", "Look-alike verses"], ["weak", "Weak spots"]] as const).map(([k, l]) => (
          <button key={k} role="tab" type="button" aria-selected={tab === k} onClick={() => setTab(k)}
            className={`min-h-11 rounded-full border px-4 text-sm font-semibold ${tab === k ? "border-accent bg-accent-soft text-accent" : "border-line text-ink-soft hover:border-accent/50"}`}>{l}</button>
        ))}
      </div>
      {tab === "lookalikes" ? <Drill surahs={surahs} items={mutashabihat} /> : <><WeeklyReviewCard mistakes={mistakes} surahs={surahs} /><WeakSpots surahs={surahs} mistakes={mistakes} /></>}
    </div>
  );
}

/** "Which verse does this phrase belong to?" for pairs the app already knows are easy to confuse. */
function Drill({ surahs, items }: { surahs: SurahDTO[]; items: MutashabihatDTO[] }) {
  const pool = useMemo(() => items.filter((m) => m.sourceHighlight && m.targetHighlight && m.sourceVerseKey !== m.targetVerseKey), [items]);
  const [seed, setSeed] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [score, setScore] = useState({ right: 0, total: 0 });

  const q = useMemo(() => {
    if (!pool.length) return null;
    const m = pool[(seed * 7919 + 13) % pool.length];
    const askSource = seed % 2 === 0;
    return { m, phrase: askSource ? m.sourceHighlight : m.targetHighlight, answer: askSource ? m.sourceVerseKey : m.targetVerseKey, other: askSource ? m.targetVerseKey : m.sourceVerseKey };
  }, [pool, seed]);

  if (!q) return <EmptyState art="search" icon={Target} title="No look-alike pairs yet" description="When the app has verse pairs that sound alike, you can train them here." />;
  const name = (key: string) => { const s = surahs.find((x) => x.id === Number(key.split(":")[0])); return `${s?.nameTranslit ?? "Surah"} ${key}`; };
  const options = seed % 3 === 0 ? [q.answer, q.other] : [q.other, q.answer];
  const answered = picked !== null;

  return (
    <section className="space-y-5 rounded-3xl border border-line bg-surface p-6" aria-label="Look-alike drill">
      <p className="text-xs font-semibold uppercase tracking-wider text-ink-muted">Which verse continues with this phrase? · {score.right}/{score.total}</p>
      <p dir="rtl" className="arabic-uthmani text-center text-3xl text-ink">{q.phrase}</p>
      <div className="grid gap-3 sm:grid-cols-2">
        {options.map((o) => {
          const state = !answered ? "" : o === q.answer ? "border-accent bg-accent-soft" : o === picked ? "border-[var(--tj-madd)]" : "opacity-60";
          return (
            <button key={o} type="button" disabled={answered}
              onClick={() => { setPicked(o); setScore((s) => ({ right: s.right + (o === q.answer ? 1 : 0), total: s.total + 1 })); }}
              className={`min-h-12 rounded-2xl border border-line px-4 py-3 text-left font-semibold text-ink hover:border-accent/60 ${state}`}>{name(o)}</button>
          );
        })}
      </div>
      {answered && (
        <div className="space-y-3 rounded-2xl bg-wash p-4 text-sm" role="status">
          <p className="font-semibold text-ink">{picked === q.answer ? "Correct." : `Not quite — it’s ${name(q.answer)}.`}</p>
          {q.m.memoryCue && <p className="text-ink-soft"><span className="font-semibold">Memory cue:</span> {q.m.memoryCue}</p>}
          <div className="flex gap-3">
            <button type="button" onClick={() => { setPicked(null); setSeed((s) => s + 1); }} className="min-h-11 rounded-full bg-accent px-5 font-semibold text-accent-ink hover:bg-accent-hover">Next pair</button>
            <Link href={`/reader?surah=${q.answer.split(":")[0]}`} className="inline-flex min-h-11 items-center font-semibold text-accent">Open in Reader</Link>
          </div>
        </div>
      )}
    </section>
  );
}

/** Heat map of flagged words per surah, plus the five places most worth revisiting today. */
function WeakSpots({ surahs, mistakes }: { surahs: SurahDTO[]; mistakes: MistakeMarkerDTO[] }) {
  const byVerse = useMemo(() => {
    const m = new Map<string, number>();
    for (const x of mistakes) m.set(x.verseKey, (m.get(x.verseKey) ?? 0) + (x.severity === "red" ? 2 : 1));
    return m;
  }, [mistakes]);
  const top = useMemo(() => [...byVerse.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5), [byVerse]);
  const surahIds = useMemo(() => [...new Set([...byVerse.keys()].map((k) => Number(k.split(":")[0])))].sort((a, b) => a - b), [byVerse]);

  if (!mistakes.length) return <EmptyState art="star" icon={Target} title="No weak spots yet" description="When you flag a stumbled word in the Reader, it shows up here so you can revisit it." actionHref="/reader?surah=1" actionLabel="Open the Reader" />;

  return (
    <div className="space-y-6">
      <section className="space-y-3" aria-label="Revisit today">
        <h2 className="font-serif text-xl font-semibold text-ink">Revisit today</h2>
        <ol className="space-y-2">
          {top.map(([key, score]) => (
            <li key={key}>
              <Link href={`/reader?surah=${key.split(":")[0]}&verse=${key}`} className="flex items-center justify-between rounded-2xl border border-line bg-surface px-4 py-3 hover:border-accent/50">
                <span className="font-semibold text-ink">{surahs.find((s) => s.id === Number(key.split(":")[0]))?.nameTranslit} · {key}</span>
                <span className="text-xs text-ink-muted tabular-nums">{score >= 4 ? "often missed" : "flagged"}</span>
              </Link>
            </li>
          ))}
        </ol>
      </section>
      {surahIds.map((id) => {
        const s = surahs.find((x) => x.id === id);
        if (!s) return null;
        return (
          <section key={id} aria-label={`${s.nameTranslit} heat map`} className="space-y-2">
            <h3 className="text-sm font-semibold text-ink-soft">{id}. {s.nameTranslit}</h3>
            <div className="flex flex-wrap gap-1">
              {Array.from({ length: s.totalVerses }, (_, i) => {
                const n = byVerse.get(`${id}:${i + 1}`) ?? 0;
                const bg = n === 0 ? "var(--bg-wash)" : `color-mix(in srgb, var(--tj-madd) ${Math.min(30 + n * 25, 90)}%, var(--bg-wash))`;
                return <span key={i} title={`${id}:${i + 1}${n ? ` · weight ${n}` : ""}`} className="h-3 w-3 rounded-[3px]" style={{ background: bg }} />;
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}
