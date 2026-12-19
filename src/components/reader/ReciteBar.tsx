"use client";
import { useEffect, useRef, useState } from "react";
import { Mic, MicOff, X } from "lucide-react";
import { matchRecitation } from "@/lib/recite-match";
import { useSpeech } from "@/lib/use-speech";

/**
 * Recite to unlock: speak the hidden ayah from memory (or from the mushaf) and it unblurs as you go.
 * Matching happens in the browser; audio goes to the browser's own speech service, never to Tilawah.
 */
export function ReciteBar({
  verseKey, words, onMatched, onComplete, onClose,
}: {
  verseKey: string | null;
  words: string[];
  onMatched: (positions: number[]) => void;
  onComplete: () => void;
  onClose: () => void;
}) {
  const { supported, listening, words: heard, error, start, stop } = useSpeech();
  // New target ayah: only count words spoken after it became the target.
  const [baseline, setBaseline] = useState({ key: verseKey, n: 0 });
  if (baseline.key !== verseKey) setBaseline({ key: verseKey, n: heard.length });
  const doneFor = useRef<string | null>(null);

  useEffect(() => { doneFor.current = null; }, [verseKey]);

  const { matched, progress } = matchRecitation(words, heard.slice(baseline.key === verseKey ? baseline.n : heard.length));
  const hits = matched.reduce<number[]>((a, m, i) => (m ? [...a, i + 1] : a), []).join(",");

  useEffect(() => {
    if (!verseKey || !hits) return;
    onMatched(hits.split(",").map(Number));
    if (progress >= 0.8 && doneFor.current !== verseKey) {
      doneFor.current = verseKey;
      onComplete();
    }
  }, [hits, progress, verseKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const pct = Math.round(progress * 100);
  return (
    <div className="fixed inset-x-0 bottom-24 z-[260] flex justify-center px-4 md:bottom-6" role="region" aria-label="Recite to unlock">
      <div className="w-full max-w-md rounded-2xl border border-gold-line bg-surface-elevated p-4 shadow-[var(--shadow-dock)]">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="font-serif text-base font-semibold text-ink">Recite to unlock</p>
            <p className="mt-0.5 text-xs text-ink-muted" aria-live="polite">
              {!supported ? "Voice recognition isn’t supported in this browser. Try Chrome or Safari."
                : !verseKey ? "Everything here is unlocked. Well done."
                : listening ? `Listening for ${verseKey}… ${pct}%`
                : `Tap the mic and recite ${verseKey}.`}
            </p>
          </div>
          <button type="button" onClick={() => { stop(); onClose(); }} aria-label="Close recite mode" className="tap-target rounded-lg p-1.5 text-ink-muted hover:bg-wash"><X className="h-4 w-4" /></button>
        </div>
        {verseKey && supported && (
          <div className="mt-3 flex items-center gap-3">
            <button type="button" onClick={listening ? stop : start} aria-pressed={listening}
              className={`inline-flex min-h-11 items-center gap-2 rounded-full px-5 text-sm font-semibold ${listening ? "bg-gold-soft text-gold border border-gold-line" : "bg-accent text-accent-ink hover:bg-accent-hover"}`}>
              {listening ? <><MicOff className="h-4 w-4" /> Pause</> : <><Mic className="h-4 w-4" /> Start reciting</>}
            </button>
            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-wash" aria-hidden="true">
              <div className="h-full rounded-full bg-accent transition-[width] duration-300" style={{ width: `${pct}%` }} />
            </div>
          </div>
        )}
        {error && <p role="alert" className="mt-2 text-xs text-[var(--tj-madd)]">{error}</p>}
      </div>
    </div>
  );
}
