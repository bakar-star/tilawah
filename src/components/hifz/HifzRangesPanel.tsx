"use client";

import Link from "next/link";
import { Mic, Play, Plus, Repeat, Send, Trash2 } from "lucide-react";
import type { HifzRangeDTO, MistakeMarkerDTO, PrayerKey, SurahDTO } from "@/lib/types";
import { PRAYERS } from "@/lib/types";
import { RevisionQueueCard } from "@/components/RevisionQueueCard";

export type ConfidenceFilter = "all" | "new" | "building" | "solid";

export function HifzRangesPanel({
  ranges,
  mistakes,
  surahs,
  masteryBySurah,
  confFilter,
  filteredRanges,
  upcoming,
  onConfFilterChange,
  onNewRange,
  onDeleteRange,
  onReviewRange,
  onSendToSalah,
}: {
  ranges: HifzRangeDTO[];
  mistakes: MistakeMarkerDTO[];
  surahs: SurahDTO[];
  masteryBySurah: Map<number, HifzRangeDTO["confidence"]>;
  confFilter: ConfidenceFilter;
  filteredRanges: HifzRangeDTO[];
  upcoming: PrayerKey;
  onConfFilterChange: (filter: ConfidenceFilter) => void;
  onNewRange: () => void;
  onDeleteRange: (id: number) => void;
  onReviewRange: (id: number, quality: 1 | 3 | 5) => void;
  onSendToSalah: (range: HifzRangeDTO) => void;
}) {
  return (
        <div className="space-y-5">
          <RevisionQueueCard ranges={ranges} mistakes={mistakes} onReview={(id, quality) => onReviewRange(id, quality)} />
          {/* 114-Surah Mastery Heatmap */}
          <div className="rounded-3xl card-calm p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-serif text-lg font-semibold text-ink">114-Surah Mastery Map</h2>
              <div className="flex items-center gap-3 text-[11px] text-ink-muted">
                <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-xs bg-wash border border-line" /> Untouched</span>
                <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-xs bg-gold/60" /> Sabaq</span>
                <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-xs bg-accent/55" /> Sabqi</span>
                <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-xs bg-accent" /> Manzil</span>
              </div>
            </div>
            <div className="grid grid-cols-12 sm:grid-cols-[repeat(19,minmax(0,1fr))] gap-1">
              {surahs.map((s) => {
                const status = masteryBySurah.get(s.id);
                const bg =
                  status === "solid"
                    ? "bg-accent text-accent-ink"
                    : status === "building"
                    ? "bg-accent/45 text-ink"
                    : status === "new"
                    ? "bg-gold/55 text-ink"
                    : "bg-wash text-ink-muted";
                return (
                  <Link
                    key={s.id}
                    href={`/reader?surah=${s.id}`}
                    title={`${s.id}. ${s.nameTranslit}${status ? ` (${status})` : ""}`}
                    className={`h-8 sm:h-9 w-full rounded-[5px] flex items-center justify-center text-[10px] font-mono transition-colors hover:ring-1 hover:ring-accent ${bg}`}
                  >
                    {s.id}
                  </Link>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {(["all", "new", "building", "solid"] as const).map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => onConfFilterChange(c)}
                  className={`px-3 py-1.5 rounded-full text-xs font-medium capitalize border ${
                    confFilter === c ? "bg-accent text-accent-ink border-accent" : "bg-surface text-ink-soft border-line"
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => onNewRange()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-accent text-accent-ink text-xs font-semibold"
            >
              <Plus className="w-3.5 h-3.5" /> New Hifz Range
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredRanges.map((r) => (
              <div key={r.id} className="rounded-2xl card-calm p-5 flex flex-col justify-between gap-4">
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] font-mono font-semibold text-accent">
                          {r.surahName} · {r.startVerseKey}–{r.endVerseKey}
                        </span>
                        <span className="text-[10px] uppercase font-bold px-1.5 py-0.5 rounded bg-gold-soft text-gold">
                          {r.srsStage}
                        </span>
                      </div>
                      <h3 className="font-serif text-lg font-semibold text-ink mt-0.5">{r.title}</h3>
                    </div>
                    <button type="button" onClick={() => void onDeleteRange(r.id)} className="p-1.5 rounded-lg text-ink-muted hover:text-ink">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="flex flex-wrap gap-2 text-xs">
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-wash text-ink-soft">
                      <Repeat className="w-3 h-3 text-accent" /> {r.verseRepeat}×/v · {r.blockRepeat}× block
                    </span>
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-gold-soft/70 text-gold">
                      <Mic className="w-3 h-3" /> Echo {r.echoMultiplier}×
                    </span>
                    <span className="px-2.5 py-1 rounded-lg bg-canvas border border-line text-ink-muted">
                      Next: {r.nextReviewDate}
                    </span>
                  </div>
                </div>

                {/* SRS Review Buttons + Send to Salah + Launch Looper */}
                <div className="space-y-2.5 pt-3 border-t border-line">
                  <div className="flex items-center justify-between gap-1.5 text-[11px]">
                    <span className="text-ink-muted font-medium">Review rating:</span>
                    <div className="flex gap-1">
                      <button type="button" onClick={() => void onReviewRange(r.id, 1)} className="px-2.5 py-1 rounded-lg bg-rose-500/10 text-rose-700 dark:text-rose-400 font-semibold">
                        Again
                      </button>
                      <button type="button" onClick={() => void onReviewRange(r.id, 3)} className="px-2.5 py-1 rounded-lg bg-gold-soft text-gold font-semibold">
                        Good
                      </button>
                      <button type="button" onClick={() => void onReviewRange(r.id, 5)} className="px-2.5 py-1 rounded-lg bg-accent-soft text-accent font-semibold">
                        Easy
                      </button>
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => void onSendToSalah(r)}
                      className="inline-flex items-center gap-1 text-xs font-medium px-2.5 py-1.5 rounded-xl border border-gold-line bg-gold-soft/50 text-gold hover:bg-gold hover:text-white transition-colors"
                    >
                      <Send className="w-3 h-3" /> Send to {PRAYERS.find((p) => p.key === upcoming)?.name}
                    </button>
                    <Link
                      href={`/reader?surah=${r.surahId}&mode=study&verse=${r.startVerseKey}&from=${r.startVerseKey}&to=${r.endVerseKey}&vrep=${r.verseRepeat}&brep=${r.blockRepeat}&echo=${r.echoMultiplier}`}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold px-3.5 py-1.5 rounded-xl bg-accent text-accent-ink hover:bg-accent-hover"
                    >
                      <Play className="w-3 h-3" /> Launch Looper
                    </Link>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

  );
}
