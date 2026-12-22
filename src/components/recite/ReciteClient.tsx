"use client";
import { useEffect, useMemo, useState } from "react";
import { Eye, EyeOff, History as HistoryIcon, Loader2, Mic, Trash2, BookOpenCheck } from "lucide-react";
import { SectionBackLink } from "@/components/SectionBackLink";
import { loadSdk, type Strictness } from "@/lib/recitation/engine";
import { buildPassage } from "@/lib/recitation/words";
import { loadSurahData } from "@/lib/static-api";
import type { RecitationMode, RecitationSessionDTO, SurahDTO, VerseDTO } from "@/lib/types";
import { SessionView, type SessionConfig } from "./SessionView";

const MODES: { id: RecitationMode; title: string; icon: typeof Mic; text: string }[] = [
  { id: "follow", title: "Follow along", icon: Eye, text: "Read the verses and watch each word light up as you recite. Skipped or different words are flagged." },
  { id: "hidden", title: "Hidden ayahs", icon: EyeOff, text: "Some words or whole ayahs are hidden. Recite them to reveal them, or show them yourself." },
  { id: "test", title: "Memorisation test", icon: BookOpenCheck, text: "Everything is hidden. Recite from memory, then see the full text with your result." },
];
const STRICT: { id: Strictness; label: string; hint: string }[] = [
  { id: "gentle", label: "Gentle", hint: "Marks fewer words as mistakes and asks you to repeat when unsure." },
  { id: "standard", label: "Standard", hint: "Balanced." },
  { id: "strict", label: "Strict", hint: "Flags more words, including self-corrections." },
];
const MAX_WORDS = 600;
const sel = "min-h-11 w-full rounded-2xl border border-line bg-surface px-3 text-sm text-ink";

function supported() {
  return typeof navigator !== "undefined" && !!navigator.mediaDevices?.getUserMedia && typeof WebAssembly !== "undefined" && typeof AudioContext !== "undefined";
}

export function ReciteClient({ surahs, sessions: initial }: { surahs: SurahDTO[]; sessions: RecitationSessionDTO[] }) {
  const [tab, setTab] = useState<"practise" | "history">("practise");
  const [sessions, setSessions] = useState(initial);
  const [surahId, setSurahId] = useState(1);
  const surah = surahs.find((s) => s.id === surahId) ?? surahs[0];
  const [from, setFrom] = useState(1);
  const [to, setTo] = useState(surah.totalVerses);
  const [mode, setMode] = useState<RecitationMode>("follow");
  const [strictness, setStrictness] = useState<Strictness>("standard");
  const [share, setShare] = useState(50);
  const [whole, setWhole] = useState(false);
  const [cue, setCue] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [run, setRun] = useState<{ surah: SurahDTO; verses: VerseDTO[]; config: SessionConfig; key: number } | null>(null);
  const [ok] = useState(supported);

  useEffect(() => { void loadSdk().catch(() => {}); }, []);

  const changeSurah = (id: number) => {
    const s = surahs.find((x) => x.id === id)!;
    setSurahId(id); setFrom(1); setTo(s.totalVerses);
  };
  const ayahOptions = useMemo(() => Array.from({ length: surah.totalVerses }, (_, i) => i + 1), [surah]);

  const start = async () => {
    setBusy(true); setError(null);
    try {
      const data = await loadSurahData(surahId);
      if (!data) throw new Error();
      const words = buildPassage(data.verses, from, to).length;
      if (words > MAX_WORDS) { setError(`That range has ${words} words. Please choose up to ${MAX_WORDS} (about a page).`); return; }
      setRun({ surah: data.surah, verses: data.verses, key: Date.now(), config: { mode, strictness, fromAyah: from, toAyah: to, hiddenShare: share / 100, wholeAyahs: whole, cue } });
    } catch { setError("Couldn’t load that surah. Please try again."); }
    finally { setBusy(false); }
  };

  const remove = async (id: string) => {
    const r = await fetch(`/api/recitations?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    if (r.ok) setSessions(((await r.json()) as { sessions: RecitationSessionDTO[] }).sessions);
  };

  if (run) {
    return (
      <SessionView key={run.key} surah={run.surah} verses={run.verses} config={run.config} onExit={() => setRun(null)}
        onSaved={(s) => setSessions((list) => [s, ...list.filter((x) => x.id !== s.id)])} />
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-5 px-4 py-6 sm:py-8">
      <SectionBackLink href="/memorise" label="Memorise" />
      <header className="space-y-1">
        <h1 className="font-serif text-3xl font-semibold text-ink">AI Recitation</h1>
        <p className="text-sm text-ink-muted">Recite aloud and Tilawah follows along word by word. Recognition runs on your device, and your voice is never uploaded or stored.</p>
      </header>

      <div role="tablist" aria-label="Recitation" className="flex gap-2">
        {([["practise", "Practise", Mic], ["history", `History${sessions.length ? ` (${sessions.length})` : ""}`, HistoryIcon]] as const).map(([k, l, I]) => (
          <button key={k} role="tab" type="button" aria-selected={tab === k} onClick={() => setTab(k)}
            className={`inline-flex min-h-11 items-center gap-2 rounded-full border px-4 text-sm font-semibold ${tab === k ? "border-accent bg-accent-soft text-accent" : "border-line text-ink-soft hover:border-accent/50"}`}><I className="h-4 w-4" aria-hidden="true" />{l}</button>
        ))}
      </div>

      {tab === "practise" ? (
        <div className="space-y-5">
          {!ok && <p role="alert" className="rounded-2xl border border-line bg-wash px-4 py-3 text-sm text-ink">This browser can’t record audio for recognition. Please use a recent Chrome, Edge, Safari or Firefox over https.</p>}
          <section className="grid gap-3 rounded-3xl border border-line bg-surface p-4 sm:grid-cols-3 sm:p-5" aria-label="Passage">
            <label className="space-y-1 text-xs font-semibold text-ink-muted sm:col-span-3">Surah
              <select className={sel} value={surahId} onChange={(e) => changeSurah(Number(e.target.value))}>
                {surahs.map((s) => <option key={s.id} value={s.id}>{s.id}. {s.nameTranslit} · {s.nameArabic}</option>)}
              </select>
            </label>
            <label className="space-y-1 text-xs font-semibold text-ink-muted">From ayah
              <select className={sel} value={from} onChange={(e) => { const v = Number(e.target.value); setFrom(v); if (to < v) setTo(v); }}>{ayahOptions.map((n) => <option key={n}>{n}</option>)}</select>
            </label>
            <label className="space-y-1 text-xs font-semibold text-ink-muted">To ayah
              <select className={sel} value={to} onChange={(e) => { const v = Number(e.target.value); setTo(v); if (from > v) setFrom(v); }}>{ayahOptions.filter((n) => n >= from).map((n) => <option key={n}>{n}</option>)}</select>
            </label>
            <div className="space-y-1 text-xs font-semibold text-ink-muted">Strictness
              <div role="radiogroup" aria-label="Strictness" className="flex gap-1.5">
                {STRICT.map((s) => (
                  <button key={s.id} type="button" role="radio" aria-checked={strictness === s.id} title={s.hint} onClick={() => setStrictness(s.id)}
                    className={`min-h-11 flex-1 rounded-2xl border px-2 text-xs font-semibold ${strictness === s.id ? "border-accent bg-accent-soft text-accent" : "border-line text-ink-soft"}`}>{s.label}</button>
                ))}
              </div>
            </div>
          </section>

          <section aria-label="Practice mode" className="grid gap-3 sm:grid-cols-3">
            {MODES.map((m) => (
              <button key={m.id} type="button" aria-pressed={mode === m.id} onClick={() => setMode(m.id)}
                className={`space-y-1.5 rounded-3xl border p-4 text-left transition ${mode === m.id ? "border-accent bg-accent-soft" : "border-line bg-surface hover:border-accent/50"}`}>
                <m.icon className="h-5 w-5 text-accent" aria-hidden="true" />
                <p className="font-semibold text-ink">{m.title}</p>
                <p className="text-xs leading-relaxed text-ink-muted">{m.text}</p>
              </button>
            ))}
          </section>

          {mode === "hidden" && (
            <section className="space-y-3 rounded-3xl border border-line bg-surface p-4 sm:p-5" aria-label="Hidden words">
              <label className="block text-xs font-semibold text-ink-muted">
                {whole ? "Ayahs hidden" : "Words hidden"}: {share}%
                <input type="range" min={10} max={100} step={5} value={share} onChange={(e) => setShare(Number(e.target.value))} className="mt-2 w-full accent-[var(--accent-primary)]" />
              </label>
              <label className="flex min-h-11 items-center gap-2 text-sm text-ink-soft"><input type="checkbox" checked={whole} onChange={(e) => setWhole(e.target.checked)} className="h-4 w-4" /> Hide whole ayahs instead of single words</label>
              {!whole && <label className="flex min-h-11 items-center gap-2 text-sm text-ink-soft"><input type="checkbox" checked={cue} onChange={(e) => setCue(e.target.checked)} className="h-4 w-4" /> Keep the first word of each ayah visible as a cue</label>}
            </section>
          )}

          {error && <p role="alert" className="rounded-2xl border border-[var(--rc-bad)] bg-[var(--rc-bad-bg)] px-4 py-3 text-sm text-ink">{error}</p>}
          <button type="button" disabled={busy || !ok} onClick={() => void start()}
            className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-accent px-6 text-sm font-semibold text-accent-ink hover:bg-accent-hover disabled:opacity-60 sm:w-auto">
            {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Mic className="h-4 w-4" aria-hidden="true" />} Open session
          </button>
          <p className="text-xs leading-relaxed text-ink-muted">
            The first session downloads a speech model (about 25–70 MB) and keeps it on your device. Feedback marks missed, extra and different words. It does not judge tajweed.
            Speech recognition is Tilawa (tilawa.dev), used under its open licence.
          </p>
        </div>
      ) : (
        <History sessions={sessions} surahs={surahs} onDelete={remove} />
      )}
    </div>
  );
}

function History({ sessions, surahs, onDelete }: { sessions: RecitationSessionDTO[]; surahs: SurahDTO[]; onDelete: (id: string) => void }) {
  if (!sessions.length) {
    return <p className="rounded-3xl border border-dashed border-line bg-surface p-8 text-center text-sm text-ink-muted">No sessions yet. Finish a practice session and it will appear here.</p>;
  }
  const scored = sessions.filter((s) => s.accuracy !== null);
  const avg = scored.length ? scored.reduce((a, s) => a + (s.accuracy ?? 0), 0) / scored.length : null;
  const recent = scored.slice(0, 5), older = scored.slice(5, 10);
  const mean = (l: RecitationSessionDTO[]) => l.reduce((a, s) => a + (s.accuracy ?? 0), 0) / l.length;
  const delta = recent.length >= 2 && older.length >= 2 ? mean(recent) - mean(older) : null;
  return (
    <div className="space-y-3">
      <p className="rounded-2xl bg-wash px-4 py-3 text-sm text-ink-soft" role="status">
        {sessions.length} session{sessions.length === 1 ? "" : "s"} · average accuracy {avg === null ? "–" : `${Math.round(avg * 100)}%`}
        {delta !== null && ` · last 5 vs the 5 before: ${delta >= 0 ? "+" : ""}${Math.round(delta * 100)} points`}
      </p>
      <ul className="space-y-2">
        {sessions.map((s) => {
          const name = surahs.find((x) => x.id === s.surah)?.nameTranslit ?? `Surah ${s.surah}`;
          return (
            <li key={s.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-2xl border border-line bg-surface px-4 py-3 text-sm">
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-ink">{name} {s.fromAyah}{s.toAyah !== s.fromAyah ? `–${s.toAyah}` : ""}</p>
                <p className="text-xs text-ink-muted">
                  {{ follow: "Follow along", hidden: "Hidden ayahs", test: "Memorisation test" }[s.mode]} · {new Date(s.startedAt).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })} · {Math.floor(s.durationSec / 60)}m {s.durationSec % 60}s
                </p>
              </div>
              <p className="text-right text-xs text-ink-soft"><span className="text-base font-semibold text-ink">{s.accuracy === null ? "–" : `${Math.round(s.accuracy * 100)}%`}</span><br />{s.recognizedWords}/{s.totalWords} words · {s.mistakeCount} to check</p>
              <button type="button" onClick={() => onDelete(s.id)} aria-label="Delete session" className="grid h-10 w-10 place-items-center rounded-full text-ink-muted hover:bg-wash hover:text-[var(--rc-bad)]"><Trash2 className="h-4 w-4" aria-hidden="true" /></button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
