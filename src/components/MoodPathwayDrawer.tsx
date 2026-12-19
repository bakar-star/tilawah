"use client";

import { workspaceRequest } from "@/lib/static-api";

import { useDialogFocus } from "@/lib/use-dialog-focus";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Loader2, Sparkles, X } from "lucide-react";
import type { MoodPathwayDTO, ScriptMode } from "@/lib/types";

interface MoodVerse {
  verseKey: string;
  surahId: number;
  surahName: string;
  pageNumber: number;
  textUthmani: string;
  textIndopak: string;
  translationEn: string;
  tafsirAsSadi: string;
}

export function MoodPathwayDrawer({
  mood,
  script = "uthmani",
  onClose,
}: {
  mood: MoodPathwayDTO | null;
  script?: ScriptMode;
  onClose: () => void;
}) {
  const [verses, setVerses] = useState<MoodVerse[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!mood) return;
    let active = true;
    const timer = window.setTimeout(() => {
      if (active) setLoading(true);
    }, 0);
    workspaceRequest(`/api/moods?slug=${encodeURIComponent(mood.slug)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (active && data?.verses) setVerses(data.verses);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [mood]);

  const dialogRef = useRef<HTMLDivElement>(null);
  useDialogFocus(Boolean(mood), dialogRef, onClose);

  if (!mood) return null;
  const arClass = script === "indopak" ? "arabic-indopak" : "arabic-uthmani";

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/45 backdrop-blur-xs"
      ref={dialogRef}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-label={`${mood.title} pathway`}
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl h-full bg-canvas border-l border-line dock-shadow flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-line bg-surface flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold uppercase tracking-[0.14em] text-accent">
                Life &amp; Mood Pathway
              </span>
              <span className="arabic-display leading-none text-base text-gold font-bold">
                {mood.arabicLabel}
              </span>
            </div>
            <h2 className="font-serif text-2xl font-semibold text-ink mt-0.5">
              {mood.title}
            </h2>
            <p className="text-xs text-ink-muted mt-0.5">{mood.subtitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-full hover:bg-wash text-ink-muted hover:text-ink"
            aria-label="Close pathway"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          <div className="rounded-2xl bg-gold-soft/55 border border-gold-line/60 p-4 flex items-start gap-2.5">
            <Sparkles className="w-4 h-4 text-gold shrink-0 mt-0.5" />
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-gold">
                Quiet Reflection
              </p>
              <p className="text-sm font-serif italic text-ink mt-0.5 leading-relaxed">
                {mood.reflectionPrompt}
              </p>
            </div>
          </div>

          {mood.slug === "daily-adhkar" && (
            <div className="flex flex-wrap gap-2">
              <Link
                href="/reader?surah=67"
                onClick={onClose}
                className="text-xs font-medium px-3 py-1.5 rounded-full bg-accent-soft text-accent hover:bg-accent hover:text-accent-ink transition-colors"
              >
                Full Al-Mulk (30) →
              </Link>
              <Link
                href="/reader?surah=18"
                onClick={onClose}
                className="text-xs font-medium px-3 py-1.5 rounded-full bg-accent-soft text-accent hover:bg-accent hover:text-accent-ink transition-colors"
              >
                Full Al-Kahf (110) →
              </Link>
              <Link
                href="/reader?surah=112&mode=mushaf&page=604"
                onClick={onClose}
                className="text-xs font-medium px-3 py-1.5 rounded-full bg-accent-soft text-accent hover:bg-accent hover:text-accent-ink transition-colors"
              >
                3 Quls (Page 604) →
              </Link>
            </div>
          )}

          {loading ? (
            <div className="py-16 flex items-center justify-center text-ink-muted gap-2 text-sm">
              <Loader2 className="w-4 h-4 animate-spin" />
              Gathering verses…
            </div>
          ) : (
            <div className="space-y-3.5">
              {verses.map((v) => (
                <article
                  key={v.verseKey}
                  className="rounded-2xl border border-line bg-surface p-4 space-y-2.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-accent">
                      {v.surahName} · {v.verseKey}
                    </span>
                    <Link
                      href={`/reader?surah=${v.surahId}&verse=${v.verseKey}`}
                      onClick={onClose}
                      className="inline-flex items-center gap-1 text-xs font-medium text-ink-muted hover:text-accent"
                    >
                      Open in Reader <ArrowUpRight className="w-3 h-3" />
                    </Link>
                  </div>
                  <p dir="rtl" className={`${arClass} text-2xl text-ink text-right`}>
                    {script === "indopak" ? v.textIndopak : v.textUthmani}
                  </p>
                  <p className="font-serif text-[15px] text-ink-soft leading-relaxed">
                    {v.translationEn}
                  </p>
                  {v.tafsirAsSadi && (
                    <p className="text-xs text-ink-muted border-t border-line/70 pt-2 leading-relaxed">
                      <span className="font-semibold text-ink-soft">As-Sa&apos;di: </span>
                      {v.tafsirAsSadi}
                    </p>
                  )}
                </article>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
