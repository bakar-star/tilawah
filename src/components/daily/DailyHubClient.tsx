"use client";

import { useState } from "react";
import Link from "next/link";
import {
  CalendarDays,
  Compass,
  Heart,
  Home,
  Shield,
  Sun,
  Sunrise,
  Wind,
  type LucideIcon,
} from "lucide-react";
import type { MoodPathwayDTO, WirdDTO } from "@/lib/types";
import { useTilawah } from "@/components/TilawahProvider";
import { MoodPathwayDrawer } from "@/components/MoodPathwayDrawer";
import { DailyWirdManager } from "./DailyWirdManager";

const MOOD_ICONS: Record<string, LucideIcon> = {
  wind: Wind,
  compass: Compass,
  sun: Sun,
  heart: Heart,
  home: Home,
  shield: Shield,
};

export function DailyHubClient({ moods, initialWirds }: { moods: MoodPathwayDTO[]; initialWirds: WirdDTO[] }) {
  const { preferences } = useTilawah();
  const [activeMood, setActiveMood] = useState<MoodPathwayDTO | null>(null);

  return (
    <div className="mx-auto max-w-6xl space-y-7 px-4 pb-8 pt-6 sm:px-6 sm:pt-10">
      <header className="max-w-2xl">
        <p className="eyebrow">Daily · reflect · remember</p>
        <h1 className="mt-2 font-serif text-3xl font-semibold tracking-tight text-ink sm:text-4xl">Daily</h1>
        <p className="mt-2 text-sm leading-6 text-ink-muted">Small daily practices, prayer planning and space to reflect. Start anywhere; there is no streak to keep. </p>
      </header>

      <nav aria-label="Daily sections" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <DailyLink href="/adhkar" icon={Sunrise} title="Hisnul Muslim" description="Morning and evening adhkar, duas and remembrance." />
        <DailyLink href="/calendar" icon={CalendarDays} title="Islamic calendar" description="Hijri dates, observances and personal events." />
        <DailyLink href="/hifz?tab=salah" icon={Compass} title="Prayer plan" description="Your next prayer and the passages you want to carry into salah." />
      </nav>

      <DailyWirdManager initialWirds={initialWirds} />

      <section id="reflections" aria-labelledby="daily-reflections-title" className="scroll-mt-24 space-y-4">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[.15em] text-gold">A quieter sub-section</p>
          <h2 id="daily-reflections-title" className="mt-1 font-serif text-2xl font-semibold text-ink">Reflection pathways</h2>
          <p className="mt-1 text-sm text-ink-muted">Choose a feeling or moment; each pathway offers verses and a gentle prompt.</p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {moods.map((mood) => {
            const Icon = MOOD_ICONS[mood.icon] ?? Sun;
            return (
              <button
                key={mood.slug}
                type="button"
                onClick={() => setActiveMood(mood)}
                className="group flex min-h-28 items-start gap-3 rounded-3xl border border-line bg-surface p-4 text-left transition hover:border-accent/40 hover:bg-surface-elevated focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
              >
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-gold-soft text-gold"><Icon className="h-5 w-5" aria-hidden="true" /></span>
                <span className="min-w-0">
                  <span className="block font-serif text-lg font-semibold text-ink group-hover:text-accent">{mood.title}</span>
                  <span className="mt-1 block text-sm leading-5 text-ink-muted">{mood.subtitle}</span>
                </span>
              </button>
            );
          })}
        </div>
      </section>

      <MoodPathwayDrawer mood={activeMood} script={preferences.script} onClose={() => setActiveMood(null)} />
    </div>
  );
}

function DailyLink({ href, icon: Icon, title, description }: { href: string; icon: LucideIcon; title: string; description: string }) {
  return (
    <Link href={href} className="group rounded-3xl border border-line bg-surface p-5 transition hover:-translate-y-0.5 hover:border-accent/40 hover:bg-surface-elevated focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent">
      <span className="grid h-11 w-11 place-items-center rounded-2xl bg-accent-soft text-accent"><Icon className="h-5 w-5" aria-hidden="true" /></span>
      <span className="mt-4 block font-serif text-xl font-semibold text-ink group-hover:text-accent">{title}</span>
      <span className="mt-1.5 block text-sm leading-5 text-ink-muted">{description}</span>
    </Link>
  );
}
