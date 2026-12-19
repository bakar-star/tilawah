"use client";

import { useDialogFocus } from "@/lib/use-dialog-focus";

import { useRef, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowUpRight,
  BookmarkCheck,
  BookmarkPlus,
  Sparkles,
  Volume2,
  X,
} from "lucide-react";
import type { TajweedHotspot } from "@/lib/quran-types";
import { TAJWEED_META, type ScriptMode, type VerseWordDTO } from "@/lib/types";
import { playWordPronunciation } from "@/lib/audio-engine";

const POS_LABEL: Record<string, string> = {
  N: "Noun / Adjective",
  V: "Verb",
  P: "Particle",
};

export function WordInspectorCard({
  word,
  hotspot,
  script,
  isSaved,
  mistakeSeverity,
  audioStatus,
  onSaveRoot,
  onToggleMistake,
  onClose,
}: {
  word: VerseWordDTO | null;
  hotspot?: TajweedHotspot;
  script: ScriptMode;
  isSaved: boolean;
  mistakeSeverity?: "amber" | "red";
  audioStatus: "idle" | "playing" | "reciter" | "speech" | "cue";
  onSaveRoot: (word: VerseWordDTO) => Promise<void>;
  onToggleMistake: (word: VerseWordDTO, severity: "amber" | "red") => Promise<void>;
  onClose: () => void;
}) {
  const [saving, setSaving] = useState(false);
  const [replaying, setReplaying] = useState(false);

  const dialogRef = useRef<HTMLDivElement>(null);
  useDialogFocus(Boolean(word), dialogRef, onClose);

  if (!word) return null;

  const arClass = script === "indopak" ? "arabic-indopak" : "arabic-uthmani";
  const displayWord = script === "indopak" ? word.textIndopak : word.textUthmani;

  const handleReplay = async () => {
    setReplaying(true);
    await playWordPronunciation(word.audioUrl, word.textUthmani);
    window.setTimeout(() => setReplaying(false), 600);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await onSaveRoot(word);
    } finally {
      setSaving(false);
    }
  };

  const freqLabel =
    word.rootFrequency && word.rootFrequency >= 200
      ? "Very high frequency"
      : word.rootFrequency && word.rootFrequency >= 50
      ? "High frequency"
      : "Core Quranic root";

  const freqPct = word.rootFrequency
    ? Math.min(100, Math.max(8, Math.round((Math.log10(word.rootFrequency + 1) / 3.5) * 100)))
    : 0;

  return (
    <>
      <div
        className="md:hidden fixed inset-0 z-40 bg-black/40 backdrop-blur-[1px]"
        onClick={onClose}
      />

      <div
        className="no-print fixed bottom-0 md:bottom-28 inset-x-0 md:left-auto md:right-6 md:w-96 z-50 rounded-t-3xl md:rounded-2xl border border-line bg-surface-elevated dock-shadow overflow-hidden max-h-[82vh] flex flex-col"
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label="Word pronunciation, morphology and root details"
      >
        <div className="md:hidden flex justify-center pt-2.5 pb-1 bg-wash/55">
          <span className="w-10 h-1 rounded-full bg-line-strong" />
        </div>

        <div className="flex items-start justify-between gap-3 px-4 pt-3 md:pt-4 pb-3 bg-wash/55 border-b border-line">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs font-mono font-semibold text-ink-muted bg-surface px-1.5 py-0.5 rounded border border-line">
                {word.verseKey} · #{word.position}
              </span>
              {word.pos && (
                <span className="text-xs font-semibold text-accent bg-accent-soft px-1.5 py-0.5 rounded">
                  {POS_LABEL[word.pos] ?? word.pos}
                  {word.verbForm ? ` · Form ${word.verbForm}` : ""}
                </span>
              )}
              {audioStatus !== "idle" && audioStatus !== "playing" && (
                <span className="text-xs text-ink-muted">
                  {audioStatus === "reciter"
                    ? "Word audio"
                    : audioStatus === "speech"
                    ? "Voice guide"
                    : "Offline cue"}
                </span>
              )}
            </div>
            <p className="text-sm font-semibold text-ink mt-1.5 leading-snug">
              {word.meaningEn || "—"}
            </p>
            <div className="flex flex-wrap items-center gap-2 mt-0.5">
              {word.transliteration && (
                <p className="text-xs italic text-ink-muted">{word.transliteration}</p>
              )}
              {word.lemma && (
                <p className="text-xs text-ink-muted">
                  Lemma:{" "}
                  <span className="arabic-display text-sm text-ink-soft">
                    {word.lemma}
                  </span>
                </p>
              )}
            </div>
          </div>

          <div className="flex items-start gap-1.5 shrink-0">
            <span
              dir="rtl"
              className={`${arClass} !leading-normal text-3xl text-ink px-1.5`}
            >
              {displayWord}
            </span>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-full text-ink-muted hover:text-ink hover:bg-wash"
              aria-label="Close word inspector"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-4 pb-6 md:pb-4 space-y-3 overflow-y-auto">
          <div className="grid grid-cols-1 gap-2">
            <button
              type="button"
              onClick={handleReplay}
              className="w-full inline-flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl border border-line bg-canvas hover:bg-accent-soft hover:border-accent/40 hover:text-accent text-xs font-semibold text-ink transition-colors"
            >
              <Volume2 className={`w-4 h-4 ${replaying ? "animate-pulse text-accent" : ""}`} />
              Hear isolated pronunciation
            </button>
          </div>

          {/* Mistake Markers for Hifz stumbles (Feature #35) */}
          <div className="rounded-xl border border-line bg-canvas/70 px-3 py-2.5 flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-soft">
              <AlertTriangle className="w-3.5 h-3.5 text-gold" />
              Flag Hifz stumble
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => onToggleMistake(word, "amber")}
                className={`text-xs font-semibold px-2.5 py-1 rounded-full border transition-colors ${
                  mistakeSeverity === "amber"
                    ? "bg-amber-500 text-white border-amber-500"
                    : "bg-surface text-amber-700 dark:text-amber-400 border-amber-400/50 hover:bg-amber-500/10"
                }`}
              >
                {mistakeSeverity === "amber" ? "Amber ✓" : "Minor"}
              </button>
              <button
                type="button"
                onClick={() => onToggleMistake(word, "red")}
                className={`text-xs font-semibold px-2.5 py-1 rounded-full border transition-colors ${
                  mistakeSeverity === "red"
                    ? "bg-rose-600 text-white border-rose-600"
                    : "bg-surface text-rose-700 dark:text-rose-400 border-rose-400/50 hover:bg-rose-500/10"
                }`}
              >
                {mistakeSeverity === "red" ? "Red ✓" : "Hard"}
              </button>
            </div>
          </div>

          {hotspot && (
            <div className="rounded-xl border border-line bg-canvas/70 px-3 py-2.5 space-y-1">
              <div className="flex items-center justify-between text-xs font-semibold">
                <span className={`tj-c-${hotspot.type}`}>{hotspot.rule}</span>
                <span className="text-ink-muted">
                  {TAJWEED_META[hotspot.type].counts}
                </span>
              </div>
              <p className="text-xs text-ink-soft leading-relaxed">{hotspot.tip}</p>
            </div>
          )}

          {word.rootArabic ? (
            <div className="rounded-xl border border-gold-line/70 bg-gold-soft/40 p-3.5 space-y-2.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-gold">
                  <Sparkles className="w-3.5 h-3.5" />
                  3-Letter Root
                </div>
                <span className="text-xs font-bold text-ink tabular-nums">
                  {word.rootFrequency}× in Quran
                </span>
              </div>

              <div className="flex items-baseline justify-between gap-2">
                <span className="arabic-display leading-none text-2xl font-bold text-ink">
                  {word.rootArabic}
                </span>
                <span className="text-xs font-mono text-ink-muted">
                  {word.rootLatin}
                </span>
              </div>

              {word.rootMeaning && (
                <p className="text-xs text-ink-soft leading-relaxed">
                  {word.rootMeaning}
                </p>
              )}

              <div className="space-y-1">
                <div className="h-1.5 rounded-full bg-surface overflow-hidden">
                  <div className="h-full rounded-full bg-gold" style={{ width: `${freqPct}%` }} />
                </div>
                <p className="text-xs text-ink-muted">{freqLabel}</p>
              </div>

              <div className="grid grid-cols-1 gap-1.5">
                <button
                  type="button"
                  disabled={saving || isSaved}
                  onClick={handleSave}
                  className={`w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold transition-colors ${
                    isSaved
                      ? "bg-accent-soft text-accent border border-accent/30 cursor-default"
                      : "bg-accent hover:bg-accent-hover text-accent-ink"
                  }`}
                >
                  {isSaved ? (
                    <>
                      <BookmarkCheck className="w-3.5 h-3.5" />
                      Saved in Vocabulary Deck
                    </>
                  ) : (
                    <>
                      <BookmarkPlus className="w-3.5 h-3.5" />
                      {saving ? "Saving…" : "Save to Vocabulary Deck"}
                    </>
                  )}
                </button>
                <Link
                  href={`/roots/detail/?root=${encodeURIComponent(word.rootArabic.replace(/\s+/g, ""))}`}
                  onClick={onClose}
                  className="w-full inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold text-gold hover:bg-gold-soft/80 border border-gold-line/60 transition-colors"
                >
                  View every verse with this root
                  <ArrowUpRight className="w-3 h-3" />
                </Link>
              </div>
            </div>
          ) : (
            <p className="text-xs text-ink-muted text-center py-1">
              Particle or uninflected connector word.
            </p>
          )}
        </div>
      </div>
    </>
  );
}
