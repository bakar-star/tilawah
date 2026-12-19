"use client";

import { useDialogFocus } from "@/lib/use-dialog-focus";

import { useRef } from "react";

import Link from "next/link";
import { ArrowUpRight, GitCompare, Lightbulb, Trash2, X } from "lucide-react";
import { normalizeArabic } from "@/lib/arabic";
import { diffWordSequence } from "@/lib/tajweed";
import type { MutashabihatDTO, ScriptMode } from "@/lib/types";

function renderDiffArabic(
  text: string,
  otherText: string,
  tone: "source" | "target"
) {
  const words = text.trim().split(/\s+/);
  const otherWords = otherText.trim().split(/\s+/);
  const isIdentical = normalizeArabic(text) === normalizeArabic(otherText);
  // True LCS sequence diff highlights exact insertions, deletions & word-order swaps (Feature #33)!
  const diffs = isIdentical
    ? words.map(() => false)
    : diffWordSequence(words, otherWords, normalizeArabic);

  const highlightClass =
    tone === "source"
      ? "bg-accent-soft text-accent ring-1 ring-accent/30 rounded px-1"
      : "bg-gold-soft text-gold ring-1 ring-gold-line rounded px-1";

  return words.map((w, idx) => (
    <span key={`${idx}-${w}`} className={`inline-block mx-0.5 ${diffs[idx] ? highlightClass : ""}`}>
      {w}
    </span>
  ));
}

export function MutashabihatDiffCard({
  item,
  script = "uthmani",
  quizMasked = false,
  onRevealQuiz,
  onDeleteCustom,
  onNavigate,
}: {
  item: MutashabihatDTO;
  script?: ScriptMode;
  quizMasked?: boolean;
  onRevealQuiz?: () => void;
  onDeleteCustom?: (id: number) => void;
  onNavigate?: () => void;
}) {
  const srcText =
    (script === "indopak" ? item.sourceVerse?.textIndopak : item.sourceVerse?.textUthmani) ??
    item.sourceHighlight;
  const tgtText =
    (script === "indopak" ? item.targetVerse?.textIndopak : item.targetVerse?.textUthmani) ??
    item.targetHighlight;
  const arClass = script === "indopak" ? "arabic-indopak" : "arabic-uthmani";

  return (
    <div className="rounded-2xl border border-line bg-surface overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 sm:px-5 py-3 bg-wash/60 border-b border-line">
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-gold bg-gold-soft border border-gold-line/60 px-2.5 py-0.5 rounded-full">
            <GitCompare className="w-3 h-3" />
            {item.similarityLabel}
          </span>
          <span className="text-xs font-medium text-ink-soft">
            {quizMasked ? "Which Surah is which?" : `${item.sourceVerseKey}  ↔  ${item.targetVerseKey}`}
          </span>
          {item.workspaceId && (
            <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-accent-soft text-accent">
              Custom
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          {quizMasked && onRevealQuiz && (
            <button type="button" onClick={onRevealQuiz} className="text-xs font-semibold text-accent hover:underline">
              Reveal Surah labels
            </button>
          )}
          {item.workspaceId && onDeleteCustom && (
            <button
              type="button"
              onClick={() => onDeleteCustom(item.id)}
              className="p-1 text-ink-muted hover:text-ink"
              aria-label="Delete custom pair"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-line">
        <div className="p-4 sm:p-5 flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <span className={`text-xs font-semibold px-2.5 py-1 rounded-lg bg-accent-soft text-accent ${quizMasked ? "blur-xs select-none" : ""}`}>
              {item.sourceVerse?.surahName ?? "Surah"} · {item.sourceVerseKey}
            </span>
            {!quizMasked && item.sourceVerse && (
              <Link
                href={`/reader?surah=${item.sourceVerse.surahId}&verse=${item.sourceVerseKey}`}
                onClick={onNavigate}
                className="inline-flex items-center gap-1 text-xs font-medium text-ink-muted hover:text-accent"
              >
                Open <ArrowUpRight className="w-3 h-3" />
              </Link>
            )}
          </div>
          <p dir="rtl" className={`${arClass} text-xl sm:text-2xl text-ink text-right`}>
            {renderDiffArabic(srcText, tgtText, "source")}
          </p>
          <div className="mt-auto rounded-xl bg-accent-soft/45 border border-accent/20 px-3 py-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-accent mb-0.5">Key phrase</p>
            <p dir="rtl" className={`${arClass} text-base text-ink !leading-relaxed`}>{item.sourceHighlight}</p>
            {item.sourceHighlightEn && <p className="text-xs text-ink-soft mt-0.5">{item.sourceHighlightEn}</p>}
          </div>
        </div>

        <div className="p-4 sm:p-5 flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <span className={`text-xs font-semibold px-2.5 py-1 rounded-lg bg-gold-soft text-gold border border-gold-line/60 ${quizMasked ? "blur-xs select-none" : ""}`}>
              {item.targetVerse?.surahName ?? "Surah"} · {item.targetVerseKey}
            </span>
            {!quizMasked && item.targetVerse && (
              <Link
                href={`/reader?surah=${item.targetVerse.surahId}&verse=${item.targetVerseKey}`}
                onClick={onNavigate}
                className="inline-flex items-center gap-1 text-xs font-medium text-ink-muted hover:text-accent"
              >
                Open <ArrowUpRight className="w-3 h-3" />
              </Link>
            )}
          </div>
          <p dir="rtl" className={`${arClass} text-xl sm:text-2xl text-ink text-right`}>
            {renderDiffArabic(tgtText, srcText, "target")}
          </p>
          <div className="mt-auto rounded-xl bg-gold-soft/55 border border-gold-line/60 px-3 py-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-gold mb-0.5">Key phrase</p>
            <p dir="rtl" className={`${arClass} text-base text-ink !leading-relaxed`}>{item.targetHighlight}</p>
            {item.targetHighlightEn && <p className="text-xs text-ink-soft mt-0.5">{item.targetHighlightEn}</p>}
          </div>
        </div>
      </div>

      {!quizMasked && (
        <div className="px-4 sm:px-5 py-3.5 bg-wash/45 border-t border-line space-y-2">
          <p className="text-xs sm:text-[13px] text-ink-soft leading-relaxed">
            <span className="font-semibold text-ink">Why the difference: </span>
            {item.contextNote}
          </p>
          <div className="flex items-start gap-2 rounded-xl bg-surface border border-gold-line/60 px-3 py-2">
            <Lightbulb className="w-4 h-4 text-gold shrink-0 mt-0.5" />
            <p className="text-xs font-medium text-ink leading-relaxed">
              <span className="text-gold font-semibold">Memory anchor: </span>
              {item.memoryCue}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

export function MutashabihatModal({
  items,
  script,
  onClose,
}: {
  items: MutashabihatDTO[] | null;
  script: ScriptMode;
  onClose: () => void;
}) {
  const dialogRef = useRef<HTMLDivElement>(null);
  useDialogFocus(Boolean(items?.length), dialogRef, onClose);

  if (!items || items.length === 0) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4"
      ref={dialogRef}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-label="Compare similar verses"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl max-h-[88vh] overflow-y-auto rounded-2xl border border-line bg-canvas dock-shadow"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 z-10 flex items-center justify-between px-5 py-3.5 bg-canvas/95 backdrop-blur-md border-b border-line">
          <div>
            <h2 className="font-serif text-lg font-semibold text-ink flex items-center gap-2">
              <GitCompare className="w-4 h-4 text-gold" /> Mutashabihat Guard
            </h2>
            <p className="text-xs text-ink-muted">True sequence diff · differing words highlighted</p>
          </div>
          <button type="button" onClick={onClose} className="p-2 rounded-full hover:bg-wash text-ink-muted">
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-4 sm:p-5 space-y-4">
          {items.map((item) => (
            <MutashabihatDiffCard key={item.id} item={item} script={script} onNavigate={onClose} />
          ))}
        </div>
      </div>
    </div>
  );
}
