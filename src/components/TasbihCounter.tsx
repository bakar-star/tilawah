"use client";

import { useEffect, useState } from "react";
import { RotateCcw, Undo2 } from "lucide-react";
import { TARGETS, parseTasbih, reset, tap, undo, type TasbihState } from "@/lib/tasbih";

const KEY = "tilawah:tasbih";

/** A free-form counter: one big tap target, a light haptic, and an optional goal. */
export function TasbihCounter() {
  const [state, setState] = useState<TasbihState>({ count: 0, target: 0 });
  const [loaded, setLoaded] = useState(false);
  const [note, setNote] = useState("");

  useEffect(() => {
    // Restore after mount so server and client markup match.
    const timer = window.setTimeout(() => { try { setState(parseTasbih(localStorage.getItem(KEY))); } catch {} setLoaded(true); }, 0);
    return () => window.clearTimeout(timer);
  }, []);
  useEffect(() => { if (loaded) try { localStorage.setItem(KEY, JSON.stringify(state)); } catch {} }, [state, loaded]);

  const press = () => {
    const next = tap(state);
    setState(next.state);
    try { navigator.vibrate?.(next.reached ? [30, 40, 30] : 8); } catch {}
    setNote(next.reached ? `Reached ${next.state.target}.` : "");
  };

  return (
    <section className="flex flex-col items-center gap-5" aria-label="Tasbih counter">
      <div className="flex flex-wrap justify-center gap-2" role="group" aria-label="Goal">
        {TARGETS.map((t) => (
          <button key={t} type="button" className="cat-chip" aria-pressed={state.target === t} onClick={() => { setState({ ...state, target: t }); setNote(""); }}>{t === 0 ? "No goal" : t}</button>
        ))}
      </div>
      <button
        type="button"
        onClick={press}
        className="flex aspect-square w-full max-w-72 select-none flex-col items-center justify-center rounded-full border border-line bg-surface shadow-2xs transition active:scale-[.98] motion-reduce:transition-none"
        aria-label={`Count. Current count ${state.count}${state.target ? ` of ${state.target}` : ""}`}
      >
        <span className="font-serif text-7xl font-semibold tabular-nums text-ink sm:text-8xl">{state.count}</span>
        {state.target > 0 && <span className="mt-1 text-sm text-ink-muted">of {state.target}</span>}
      </button>
      <p role="status" className="min-h-5 text-sm font-medium text-accent">{note}</p>
      <div className="flex gap-3">
        <button type="button" className="inline-flex min-h-11 items-center gap-2 rounded-full border border-line px-4 text-xs font-semibold text-ink-soft disabled:opacity-40" disabled={state.count === 0} onClick={() => setState(undo(state))}><Undo2 className="h-4 w-4" aria-hidden="true" /> Undo</button>
        <button type="button" className="inline-flex min-h-11 items-center gap-2 rounded-full border border-line px-4 text-xs font-semibold text-ink-soft disabled:opacity-40" disabled={state.count === 0} onClick={() => { setState(reset(state)); setNote(""); }}><RotateCcw className="h-4 w-4" aria-hidden="true" /> Reset</button>
      </div>
    </section>
  );
}
