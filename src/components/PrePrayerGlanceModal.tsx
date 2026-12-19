"use client";

import { useDialogFocus } from "@/lib/use-dialog-focus";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowUpRight,
  Check,
  Clock,
  Eye,
  EyeOff,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  X,
} from "lucide-react";
import { PRAYERS, type PrayerKey, type SalahSlotDTO, type ScriptMode } from "@/lib/types";

export function PrePrayerGlanceModal({
  prayer,
  slots,
  script = "uthmani",
  onSelectPrayer,
  onToggleRecited,
  onClose,
}: {
  prayer: PrayerKey | null;
  slots: SalahSlotDTO[];
  script?: ScriptMode;
  onSelectPrayer: (p: PrayerKey) => void;
  onToggleRecited: (slot: SalahSlotDTO) => void;
  onClose: () => void;
}) {
  const [secondsLeft, setSecondsLeft] = useState(60);
  const [running, setRunning] = useState(true);
  const [maskCues, setMaskCues] = useState(false);
  const [peeked, setPeeked] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (!prayer) return;
    const id = window.setTimeout(() => {
      setSecondsLeft(60);
      setRunning(true);
      setPeeked({});
    }, 0);
    return () => window.clearTimeout(id);
  }, [prayer]);

  useEffect(() => {
    if (!prayer || !running || secondsLeft <= 0) return;
    const id = window.setInterval(() => {
      setSecondsLeft((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => window.clearInterval(id);
  }, [prayer, running, secondsLeft]);

  const dialogRef = useRef<HTMLDivElement>(null);
  useDialogFocus(Boolean(prayer), dialogRef, onClose);

  if (!prayer) return null;

  const meta = PRAYERS.find((p) => p.key === prayer) ?? PRAYERS[0];
  const prayerSlots = slots
    .filter((s) => s.prayer === prayer)
    .sort((a, b) => a.rakah - b.rakah);
  const arClass = script === "indopak" ? "arabic-indopak" : "arabic-uthmani";
  const progressPct = ((60 - secondsLeft) / 60) * 100;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-xs p-4"
      ref={dialogRef}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-label="Pre-prayer 60-second glance"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl border border-line bg-surface-elevated dock-shadow"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Serene Atmospheric Header */}
        <div className="relative overflow-hidden px-5 pt-5 pb-4 border-b border-line">
          <Image
            src={`${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/images/salah-dawn.jpg`}
            alt=""
            fill
            sizes="672px"
            className="object-cover opacity-25 pointer-events-none"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-surface via-surface/90 to-surface/65 pointer-events-none" />
          <div className="relative flex items-start justify-between gap-3">
            <div>
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-accent">
                <Clock className="w-3.5 h-3.5" />
                Pre-Prayer 60-Second Glance
              </span>
              <h2 className="font-serif text-2xl font-semibold text-ink mt-1 flex items-baseline gap-2.5">
                {meta.name}
                <span className="arabic-display leading-none text-xl text-gold font-bold">
                  {meta.arabic}
                </span>
              </h2>
              <p className="text-xs text-ink-muted mt-0.5">{meta.recitationStyle}</p>
            </div>

            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-surface/90 border border-line text-xs font-semibold tabular-nums text-ink">
                <span className={secondsLeft === 0 ? "text-accent" : "text-ink"}>
                  {secondsLeft === 0 ? "Ready" : `0:${String(secondsLeft).padStart(2, "0")}`}
                </span>
                <button
                  type="button"
                  onClick={() => setRunning((r) => !r)}
                  className="p-0.5 text-ink-muted hover:text-accent"
                  aria-label={running ? "Pause timer" : "Start timer"}
                >
                  {running ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSecondsLeft(60);
                    setRunning(true);
                  }}
                  className="p-0.5 text-ink-muted hover:text-accent"
                  aria-label="Reset 60 second timer"
                >
                  <RotateCcw className="w-3 h-3" />
                </button>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="p-2 rounded-full bg-surface/90 border border-line text-ink-muted hover:text-ink"
                aria-label="Close glance"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Prayer pills + Mask toggle */}
          <div className="relative mt-4 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1 bg-surface/85 p-1 rounded-full border border-line">
              {PRAYERS.map((p) => (
                <button
                  key={p.key}
                  type="button"
                  onClick={() => onSelectPrayer(p.key)}
                  className={`px-2.5 py-1 rounded-full text-xs font-medium transition-colors ${
                    p.key === prayer
                      ? "bg-accent text-accent-ink"
                      : "text-ink-soft hover:text-ink"
                  }`}
                >
                  {p.name}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => {
                setMaskCues((m) => !m);
                setPeeked({});
              }}
              className={`inline-flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-full border transition-colors ${
                maskCues
                  ? "bg-accent-soft text-accent border-accent/30"
                  : "bg-surface/85 text-ink-soft border-line hover:text-ink"
              }`}
            >
              {maskCues ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
              {maskCues ? "Recall test on" : "Test recall"}
            </button>
          </div>

          {/* Thin calm progress line */}
          <div className="absolute bottom-0 inset-x-0 h-0.5 bg-line">
            <div
              className="h-full bg-accent transition-all duration-1000 ease-linear"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>

        {/* Rak'ah Cards */}
        <div className="p-5 space-y-4">
          {prayerSlots.map((slot) => {
            const previews = slot.previewVerses ?? [];
            const first = previews[0];
            const middle = previews.slice(1);
            return (
              <div
                key={slot.id}
                className="rounded-2xl border border-line bg-canvas/70 p-4 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-accent-soft text-accent">
                      Rak&apos;ah {slot.rakah}
                    </span>
                    <h3 className="text-sm font-semibold text-ink">{slot.label}</h3>
                    <span className="text-xs text-ink-muted">
                      ({slot.startVerseKey}–{slot.endVerseKey})
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Link
                      href={`/reader?surah=${slot.surahId}&verse=${slot.startVerseKey}`}
                      onClick={onClose}
                      className="inline-flex items-center gap-1 text-xs font-medium text-ink-muted hover:text-accent"
                    >
                      Reader <ArrowUpRight className="w-3 h-3" />
                    </Link>
                    <button
                      type="button"
                      onClick={() => onToggleRecited(slot)}
                      className={`inline-flex items-center gap-1 text-xs font-medium px-2.5 py-1 rounded-full border transition-colors ${
                        slot.recitedToday
                          ? "bg-accent text-accent-ink border-accent"
                          : "bg-surface text-ink-soft border-line hover:border-accent/50"
                      }`}
                    >
                      <Check className="w-3 h-3" />
                      {slot.recitedToday ? "Recited" : "Mark recited"}
                    </button>
                  </div>
                </div>

                {/* Opening Verse */}
                {first && (
                  <div className="rounded-xl bg-surface border border-line p-3.5">
                    <p className="text-xs font-semibold uppercase tracking-wider text-ink-muted mb-1">
                      Opening cue · {first.verseKey}
                    </p>
                    <p dir="rtl" className={`${arClass} text-xl sm:text-2xl text-ink text-right`}>
                      {script === "indopak" ? first.textIndopak : first.textUthmani}
                    </p>
                    <p className="text-xs text-ink-muted mt-1">{first.translationEn}</p>
                  </div>
                )}

                {/* Opening-words chain for subsequent verses */}
                {middle.length > 0 && (
                  <div className="space-y-1.5">
                    <p className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
                      Verse-start cues {maskCues && "(tap to peek)"}
                    </p>
                    <div className="flex flex-wrap gap-1.5" dir="rtl">
                      {middle.map((v) => {
                        const words = (
                          script === "indopak" ? v.textIndopak : v.textUthmani
                        )
                          .trim()
                          .split(/\s+/);
                        const snippet =
                          words.slice(0, 3).join(" ") + (words.length > 3 ? " …" : "");
                        const isHidden = maskCues && !peeked[v.verseKey];
                        return (
                          <button
                            key={v.verseKey}
                            type="button"
                            onClick={() =>
                              setPeeked((p) => ({
                                ...p,
                                [v.verseKey]: !p[v.verseKey],
                              }))
                            }
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-surface border border-line text-right hover:border-accent/50 transition-colors"
                          >
                            <span className="text-xs font-mono text-ink-muted" dir="ltr">
                              {v.verseKey.split(":")[1]}
                            </span>
                            <span
                              className={`${arClass} !leading-relaxed text-sm text-ink ${
                                isHidden ? "hifz-masked" : "hifz-revealed"
                              }`}
                            >
                              {snippet}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Transition Cue */}
                {slot.transitionCue && (
                  <div className="flex items-start gap-2 rounded-xl bg-gold-soft/60 border border-gold-line/60 px-3 py-2">
                    <Sparkles className="w-3.5 h-3.5 text-gold shrink-0 mt-0.5" />
                    <p className="text-xs text-ink-soft leading-relaxed">
                      <span className="font-semibold text-ink">Transition cue: </span>
                      {slot.transitionCue}
                    </p>
                  </div>
                )}
              </div>
            );
          })}

          <div className="flex items-center justify-between pt-1 text-xs text-ink-muted">
            <span>Take one quiet breath before saying Allahu Akbar.</span>
            <Link
              href="/hifz?tab=salah"
              onClick={onClose}
              className="font-medium text-accent hover:underline"
            >
              Edit rotation →
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
