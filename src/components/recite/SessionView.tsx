"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Eye, Loader2, Mic, Pause, Play, RotateCcw, Square } from "lucide-react";
import { loadEngine, prepareMic, startSession, friendlyError, type LiveSession, type Strictness } from "@/lib/recitation/engine";
import { pickHidden } from "@/lib/recitation/hidden";
import {
  KIND_LABEL, computeStats, createTrackerState, finalizeTracker, listMistakes, reduceEvent, restartFromAyah, wordStatus,
  type Issue, type TrackerState,
} from "@/lib/recitation/tracker";
import { buildPassage, type PassageWord } from "@/lib/recitation/words";
import type { RecitationMode, RecitationSessionDTO, SurahDTO, VerseDTO } from "@/lib/types";

export interface SessionConfig {
  mode: RecitationMode;
  strictness: Strictness;
  fromAyah: number;
  toAyah: number;
  hiddenShare: number;
  wholeAyahs: boolean;
  cue: boolean;
}

type Phase = "idle" | "loading" | "listening" | "paused" | "finished";
const fmtTime = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
const pct = (n: number | null) => (n === null ? "–" : `${Math.round(n * 100)}%`);

export function SessionView({ surah, verses, config, onExit, onSaved }: {
  surah: SurahDTO; verses: VerseDTO[]; config: SessionConfig; onExit: () => void; onSaved: (s: RecitationSessionDTO) => void;
}) {
  const passage = useMemo(() => buildPassage(verses, config.fromAyah, config.toAyah), [verses, config.fromAyah, config.toAyah]);
  const ayahs = useMemo(() => [...new Set(passage.map((w) => w.ayah))], [passage]);
  const [seed, setSeed] = useState(() => Math.floor(Math.random() * 2 ** 31));
  const hiddenSet = useMemo(
    () => (config.mode === "hidden" ? pickHidden(passage, { share: config.hiddenShare, wholeAyahs: config.wholeAyahs, cue: config.cue, seed }) : new Set<string>()),
    [config, passage, seed]
  );
  const [tr, setTr] = useState<TrackerState>(() => createTrackerState(passage));
  const [phase, setPhase] = useState<Phase>("idle");
  const [error, setError] = useState<string | null>(null);
  const [model, setModel] = useState<{ fraction: number; fromCache: boolean } | null>(null);
  const [level, setLevel] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [revealed, setRevealed] = useState<Set<number>>(new Set());
  const [silent, setSilent] = useState(false);
  const [lost, setLost] = useState(false);
  const [save, setSave] = useState<"idle" | "saving" | "saved" | "failed" | "skipped">("idle");

  const live = useRef<LiveSession | null>(null);
  const busy = useRef(false);
  const startedAt = useRef<string>(new Date().toISOString());
  const activeSince = useRef<number | null>(null);
  const banked = useRef(0);
  const lastLoud = useRef(0);
  const saved = useRef(false);
  const scroller = useRef<HTMLDivElement | null>(null);

  const stats = useMemo(() => computeStats(tr), [tr]);
  const mistakes = useMemo(() => listMistakes(tr), [tr]);
  const unsure = useMemo(() => Object.values(tr.issues).filter((i) => i.level === "uncertain").sort((a, b) => tr.index[a.key] - tr.index[b.key]), [tr]);

  const stopLive = useCallback(async () => {
    const l = live.current;
    live.current = null;
    if (activeSince.current !== null) { banked.current += Date.now() - activeSince.current; activeSince.current = null; }
    setLevel(0); setElapsed(banked.current);
    if (l) {
      try { await l.stop(); } catch { /* the mic is already gone */ }
      setTr((s) => finalizeTracker(s));
    }
  }, []);

  useEffect(() => () => { void stopLive(); }, [stopLive]);

  const begin = useCallback(async (fromAyah: number, prepared = prepareMic()) => {
    if (busy.current) return;
    busy.current = true;
    setError(null); setPhase("loading");
    try {
      await loadEngine((p) => setModel({ fraction: p.fraction, fromCache: p.fromCache }));
      lastLoud.current = Date.now();
      live.current = await startSession({
        surah: surah.id, fromAyah, toAyah: config.toAyah, strictness: config.strictness, prepared,
        onEvent: (e) => setTr((s) => reduceEvent(s, e)),
        onLevel: (db) => { setLevel(Math.max(0, Math.min(1, (db + 60) / 50))); if (db > -50) lastLoud.current = Date.now(); },
        onError: (m) => setError(m),
      });
      activeSince.current = Date.now();
      setPhase("listening");
    } catch (e) {
      setError(friendlyError(e));
      setPhase(Object.keys(tr.passed).length ? "paused" : "idle");
    } finally { busy.current = false; }
  }, [surah.id, config.toAyah, config.strictness, tr.passed]);

  const currentAyah = () => (tr.cursor ? passage[tr.index[tr.cursor]].ayah : config.fromAyah);

  const finish = useCallback(async () => {
    await stopLive();
    setPhase("finished");
  }, [stopLive]);

  const pause = async () => { await stopLive(); setPhase("paused"); };
  const resume = () => { const a = currentAyah(); setTr((s) => restartFromAyah(s, a)); void begin(a); };
  const retryAyah = async (ayah: number) => {
    const prepared = prepareMic();
    await stopLive();
    setTr((s) => restartFromAyah(s, ayah));
    setPhase("paused");
    void begin(ayah, prepared);
  };
  const restart = async () => {
    await stopLive();
    banked.current = 0; setElapsed(0); setRevealed(new Set()); setSave("idle"); saved.current = false;
    setSeed(Math.floor(Math.random() * 2 ** 31));
    setTr(createTrackerState(passage));
    startedAt.current = new Date().toISOString();
    setError(null); setPhase("idle");
  };

  // Timer (counts only while the mic is open).
  useEffect(() => {
    if (phase !== "listening") return;
    const t = setInterval(() => setElapsed(banked.current + (activeSince.current ? Date.now() - activeSince.current : 0)), 400);
    return () => clearInterval(t);
  }, [phase]);

  // Reached the last word: give the reciter a moment to finish it, then close the mic so the engine settles
  // pending decisions and the result appears.
  const lastKey = passage[passage.length - 1]?.key;
  useEffect(() => {
    if (phase !== "listening" || tr.cursor !== lastKey) return;
    const t = setTimeout(() => void finish(), 2200);
    return () => clearTimeout(t);
  }, [phase, tr, lastKey, finish]);

  // Gentle hints when the engine cannot follow, or hears nothing.
  useEffect(() => {
    if (phase !== "listening") return;
    const t = setInterval(() => setSilent(Date.now() - lastLoud.current > 7000), 1000);
    return () => { clearInterval(t); setSilent(false); };
  }, [phase]);
  const trouble = phase === "listening" && (tr.engine === "lost" || tr.engine === "ambiguous");
  useEffect(() => {
    if (!trouble) return;
    const t = setTimeout(() => setLost(true), 3500);
    return () => { clearTimeout(t); setLost(false); };
  }, [trouble, tr.cursor]);
  const hint = phase !== "listening" ? null : lost ? "lost" : silent ? "silent" : null;

  // Keep the word being recited in view.
  useEffect(() => {
    if (phase !== "listening" || !tr.cursor) return;
    const el = document.getElementById(`rw-${tr.cursor}`);
    if (el && scroller.current) {
      const box = scroller.current.getBoundingClientRect(), r = el.getBoundingClientRect();
      if (r.top < box.top + 20 || r.bottom > box.bottom - 20) el.scrollIntoView({ block: "center", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    }
  }, [phase, tr.cursor]);

  // Save once when the session finishes. Only counts and mistake positions are stored, never audio.
  useEffect(() => {
    if (phase !== "finished" || saved.current) return;
    saved.current = true;
    const durationSec = Math.round(banked.current / 1000);
    if (stats.matched + stats.mistakes === 0 || durationSec < 2) { setSave("skipped"); return; }
    setSave("saving");
    const rec = {
      surah: surah.id, fromAyah: config.fromAyah, toAyah: config.toAyah, mode: config.mode, strictness: config.strictness,
      startedAt: startedAt.current, durationSec, totalWords: stats.totalWords, recognizedWords: stats.matched,
      mistakeCount: stats.mistakes, completedAyahs: stats.completedAyahs, accuracy: stats.accuracy,
      mistakes: mistakes.map((m) => ({ ayah: m.ayah, word: m.word, kind: m.kind, expected: m.expected })),
    };
    fetch("/api/recitations", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(rec) })
      .then(async (r) => {
        if (!r.ok) throw new Error();
        const body = (await r.json()) as { sessions: RecitationSessionDTO[] };
        setSave("saved");
        if (body.sessions[0]) onSaved(body.sessions[0]);
      })
      .catch(() => setSave("failed"));
  }, [phase, stats, mistakes, surah.id, config, onSaved]);

  const isHidden = (w: PassageWord) => {
    if (phase === "finished" || config.mode === "follow") return false;
    if (revealed.has(w.ayah)) return false;
    const s = wordStatus(tr, w.key);
    if (s === "matched" || s === "mistake" || s === "uncertain") return false;
    return config.mode === "test" ? true : hiddenSet.has(w.key);
  };

  const canHide = config.mode !== "follow" && phase !== "finished";
  const active = phase === "listening";
  const first = mistakes[0];

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-4 px-4 py-4 sm:py-6">
      <header className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <button type="button" onClick={onExit} className="min-h-10 rounded-full border border-line px-3.5 text-xs font-semibold text-ink-muted hover:border-accent/45 hover:text-accent">← Change passage</button>
        <div className="min-w-0 flex-1">
          <h1 className="truncate font-serif text-xl font-semibold text-ink sm:text-2xl">{surah.nameTranslit} · {config.fromAyah}{config.toAyah !== config.fromAyah ? `–${config.toAyah}` : ""}</h1>
          <p className="text-xs text-ink-muted">{{ follow: "Follow along", hidden: "Hidden ayahs", test: "Memorisation test" }[config.mode]}</p>
        </div>
        <div className="flex items-center gap-3" aria-live="off">
          {active && <span className="rc-live" aria-hidden="true" />}
          <span className="font-mono text-sm tabular-nums text-ink" aria-label="Recording time">{fmtTime(elapsed / 1000)}</span>
        </div>
      </header>

      <section aria-label="Progress" className="grid grid-cols-3 gap-2 text-center">
        <Stat label="Correct" value={stats.matched} tone="ok" />
        <Stat label="Possible mistakes" value={stats.mistakes} tone="bad" />
        <Stat label="Unsure" value={stats.uncertain} tone="warn" />
        <div className="col-span-3 flex items-center gap-3">
          <div className="rc-meter flex-1" role="progressbar" aria-label="Passage progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(stats.progress * 100)}><i style={{ width: `${stats.progress * 100}%` }} /></div>
          <span className="w-24 text-right text-xs text-ink-muted">{stats.completedAyahs}/{ayahs.length} ayahs</span>
        </div>
      </section>

      <section className="rounded-3xl border border-line bg-surface p-3 sm:p-5" aria-label="Verses">
        <div ref={scroller} className="max-h-[46dvh] overflow-y-auto pr-1 sm:max-h-[52dvh]" lang="ar">
          <p className="rc-text" dir="rtl">
            {ayahs.map((a) => (
              <span key={a}>
                {passage.filter((w) => w.ayah === a).map((w) => {
                  const hid = isHidden(w);
                  return (
                    <span key={w.key} id={`rw-${w.key}`} className="rc-word" data-s={wordStatus(tr, w.key)} data-hidden={hid ? "1" : undefined} aria-label={hid ? "hidden word" : undefined}>
                      {w.text}
                    </span>
                  );
                })}
                <span className="rc-ayah-no" aria-label={`Ayah ${a}`}>{a}</span>{" "}
              </span>
            ))}
          </p>
        </div>
        <Legend />
      </section>

      {phase === "loading" && (
        <p role="status" className="flex items-center gap-2 rounded-2xl bg-wash px-4 py-3 text-sm text-ink-soft">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          {model && !model.fromCache && model.fraction < 1
            ? `Downloading the speech model (first use only): ${Math.round(model.fraction * 100)}%`
            : "Getting the microphone and speech model ready…"}
        </p>
      )}
      {error && <p role="alert" className="rounded-2xl border border-[var(--rc-bad)] bg-[var(--rc-bad-bg)] px-4 py-3 text-sm text-ink">{error}</p>}
      {hint === "silent" && <p role="status" className="rounded-2xl bg-[var(--rc-warn-bg)] px-4 py-3 text-sm text-ink">I can’t hear you. Move closer to the microphone or check that it isn’t muted.</p>}
      {hint === "lost" && (
        <p role="status" className="flex flex-wrap items-center gap-3 rounded-2xl bg-[var(--rc-warn-bg)] px-4 py-3 text-sm text-ink">
          I couldn’t follow that. Please repeat the last ayah slowly.
          <button type="button" onClick={() => void retryAyah(currentAyah())} className="min-h-9 rounded-full border border-line bg-surface px-3 text-xs font-semibold">Restart ayah {currentAyah()}</button>
        </p>
      )}

      {phase === "finished" && <Summary stats={stats} elapsed={elapsed / 1000} save={save} total={ayahs.length} />}

      {(mistakes.length > 0 || unsure.length > 0) && (
        <section aria-label="Mistakes" className="space-y-2 rounded-3xl border border-line bg-surface p-4">
          <h2 className="text-sm font-semibold text-ink">Check these words</h2>
          <p className="text-xs text-ink-muted">Speech recognition can be wrong. Treat red as “worth a second look”, not a verdict.</p>
          <ul className="space-y-2">
            {[...mistakes, ...unsure].map((m) => <IssueRow key={m.id} issue={m} onRetry={() => void retryAyah(m.ayah)} text={passage[tr.index[m.key]]?.text} />)}
          </ul>
        </section>
      )}

      <div className="sticky bottom-[calc(5.25rem+env(safe-area-inset-bottom))] z-20 flex flex-wrap items-center gap-2 rounded-3xl border border-line bg-surface/95 p-2.5 shadow-lg backdrop-blur md:bottom-4">
        {phase === "idle" && <Primary onClick={() => void begin(config.fromAyah)} icon={<Mic className="h-4 w-4" />}>Start reciting</Primary>}
        {phase === "loading" && <Primary disabled icon={<Loader2 className="h-4 w-4 animate-spin" />}>Preparing…</Primary>}
        {phase === "listening" && <Primary onClick={() => void pause()} icon={<Pause className="h-4 w-4" />}>Pause</Primary>}
        {phase === "paused" && <Primary onClick={resume} icon={<Play className="h-4 w-4" />}>Resume</Primary>}
        {phase === "finished" && <Primary onClick={() => void restart()} icon={<RotateCcw className="h-4 w-4" />}>Practise again</Primary>}
        {phase === "finished" && first && <Ghost onClick={() => { setPhase("paused"); void retryAyah(first.ayah); }}>Retry from ayah {first.ayah}</Ghost>}
        {(phase === "listening" || phase === "paused") && <Ghost onClick={() => void finish()} icon={<Square className="h-4 w-4" />}>Finish</Ghost>}
        {(phase === "listening" || phase === "paused" || phase === "idle") && phase !== "idle" && <Ghost onClick={() => void restart()} icon={<RotateCcw className="h-4 w-4" />}>Restart</Ghost>}
        {canHide && (phase === "listening" || phase === "paused") && (
          <Ghost onClick={() => setRevealed((r) => new Set(r).add(currentAyah()))} icon={<Eye className="h-4 w-4" />}>Show ayah {currentAyah()}</Ghost>
        )}
        {active && <div className="rc-meter ml-auto w-20 sm:w-28" role="meter" aria-label="Microphone level" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(level * 100)}><i style={{ width: `${level * 100}%` }} /></div>}
      </div>
    </div>
  );
}

function Stat({ label, value, tone }: { label: string; value: number; tone: "ok" | "bad" | "warn" }) {
  const c = { ok: "var(--rc-ok)", bad: "var(--rc-bad)", warn: "var(--rc-warn)" }[tone];
  return (
    <div className="rounded-2xl border border-line bg-surface px-2 py-2">
      <p className="text-xl font-semibold tabular-nums" style={{ color: c }}>{value}</p>
      <p className="text-[11px] leading-tight text-ink-muted">{label}</p>
    </div>
  );
}

function Legend() {
  const dot = (c: string) => <i aria-hidden="true" className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: c }} />;
  return (
    <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 border-t border-line pt-3 text-[11px] text-ink-muted">
      <li className="flex items-center gap-1.5">{dot("var(--rc-ok)")} Correct</li>
      <li className="flex items-center gap-1.5">{dot("var(--rc-bad)")} Possible mistake</li>
      <li className="flex items-center gap-1.5">{dot("var(--rc-warn)")} Unsure, say it again</li>
      <li className="flex items-center gap-1.5">{dot("var(--rc-idle)")} Hidden or not yet recited</li>
    </ul>
  );
}

function IssueRow({ issue, onRetry, text }: { issue: Issue; onRetry: () => void; text?: string }) {
  const unsure = issue.level === "uncertain";
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-2xl bg-wash px-3 py-2 text-sm">
      <span className="font-semibold" style={{ color: unsure ? "var(--rc-warn)" : "var(--rc-bad)" }}>{unsure ? "Not sure" : KIND_LABEL[issue.kind]}</span>
      <span className="text-xs text-ink-muted">ayah {issue.ayah}, word {issue.word}</span>
      {(issue.expected || text) && <span lang="ar" dir="rtl" className="rc-text !text-xl !leading-loose" aria-label="Expected word">{issue.expected || text}</span>}
      {unsure && <span className="text-xs text-ink-muted">Please say it again.</span>}
      <button type="button" onClick={onRetry} className="ml-auto min-h-9 rounded-full border border-line bg-surface px-3 text-xs font-semibold text-ink-soft hover:border-accent/50">Retry from ayah {issue.ayah}</button>
    </li>
  );
}

function Summary({ stats, elapsed, save, total }: { stats: ReturnType<typeof computeStats>; elapsed: number; save: string; total: number }) {
  return (
    <section aria-label="Result" className="rounded-3xl border border-accent/40 bg-accent-soft p-5" role="status">
      <p className="text-xs font-semibold uppercase tracking-wider text-ink-muted">Session complete</p>
      <p className="mt-1 font-serif text-4xl font-semibold text-ink">{pct(stats.accuracy)}</p>
      <p className="text-sm text-ink-soft">
        {stats.matched} of {stats.totalWords} words recited correctly · {stats.completedAyahs}/{total} ayahs clean · {stats.mistakes} possible mistakes · {fmtTime(elapsed)}
      </p>
      <p className="mt-2 text-xs text-ink-muted">
        {save === "saving" && "Saving…"}
        {save === "saved" && "Saved to your history (counts only, no audio)."}
        {save === "failed" && "Couldn’t save this session. It is not in your history."}
        {save === "skipped" && "Too short to save."}
      </p>
    </section>
  );
}

function Primary({ children, icon, ...p }: React.ButtonHTMLAttributes<HTMLButtonElement> & { icon?: React.ReactNode }) {
  return <button type="button" {...p} className="inline-flex min-h-11 items-center gap-2 rounded-full bg-accent px-5 text-sm font-semibold text-accent-ink hover:bg-accent-hover disabled:opacity-60">{icon}{children}</button>;
}
function Ghost({ children, icon, ...p }: React.ButtonHTMLAttributes<HTMLButtonElement> & { icon?: React.ReactNode }) {
  return <button type="button" {...p} className="inline-flex min-h-11 items-center gap-2 rounded-full border border-line px-4 text-sm font-semibold text-ink-soft hover:border-accent/50 hover:text-accent">{icon}{children}</button>;
}
