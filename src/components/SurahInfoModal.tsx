"use client";

import { workspaceRequest } from "@/lib/static-api";

import { useEffect, useRef, useState } from "react";
import { BookOpen, Loader2, X } from "lucide-react";
import type { SurahDTO } from "@/lib/types";
import { useDialogFocus } from "@/lib/use-dialog-focus";

export function SurahInfoModal({
  surah,
  onClose,
}: {
  surah: SurahDTO | null;
  onClose: () => void;
}) {
  const dialogRef = useRef<HTMLDivElement>(null);
  useDialogFocus(Boolean(surah), dialogRef, onClose);
  const [info, setInfo] = useState<{ surahId: number; shortText: string; fullText: string; source: string } | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!surah) return;
    let active = true;
    const t = window.setTimeout(() => setLoading(true), 0);
    workspaceRequest(`/api/surahs/${surah.id}/info`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (active && d) setInfo({ ...d, surahId: surah.id });
      })
      .catch(() => { /* Show the bundled summary when offline. */ })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
      window.clearTimeout(t);
    };
  }, [surah]);

  if (!surah) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`About Surah ${surah.nameTranslit}`}
      onClick={onClose}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        className="motion-dialog w-full max-w-2xl max-h-[85vh] overflow-y-auto rounded-2xl border border-line bg-surface-elevated dock-shadow"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 z-10 flex items-start justify-between gap-3 px-5 py-4 border-b border-line bg-surface-elevated/95 backdrop-blur-md">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-accent">
              <BookOpen className="w-3.5 h-3.5" />
              Surah Overview &amp; Context
            </div>
            <h2 className="font-serif text-2xl font-semibold text-ink mt-0.5 flex items-baseline gap-2.5">
              {surah.id}. {surah.nameTranslit}
              <span className="arabic-display leading-none text-xl text-gold font-bold">
                {surah.nameArabic}
              </span>
            </h2>
            <p className="text-xs text-ink-muted">
              {surah.nameEnglish} · {surah.revelationPlace} · {surah.totalVerses} verses · Juz {surah.juzStart} · Pages {surah.pageStart}–{surah.pageEnd}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-full hover:bg-wash text-ink-muted"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 sm:p-6 space-y-4">
          {loading ? (
            <div className="py-12 flex items-center justify-center gap-2 text-sm text-ink-muted">
              <Loader2 className="w-4 h-4 animate-spin text-accent" />
              Loading revelation context…
            </div>
          ) : info?.surahId === surah.id ? (
            <>
              {info.shortText && (
                <p className="font-serif italic text-base text-ink leading-relaxed rounded-xl bg-gold-soft/50 border border-gold-line/60 px-4 py-3">
                  {info.shortText}
                </p>
              )}
              <div className="text-sm text-ink-soft leading-relaxed whitespace-pre-line">
                {info.fullText}
              </div>
              {info.source && (
                <p className="text-xs text-ink-muted pt-3 border-t border-line">
                  Source: {info.source}
                </p>
              )}
            </>
          ) : (
            <p className="text-sm text-ink-soft">{surah.summary}</p>
          )}
        </div>
      </div>
    </div>
  );
}
