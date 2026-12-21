"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Check,
  ChevronDown,
  ChevronUp,
  FastForward,
  Headphones,
  Loader2,
  Mic,
  Moon,
  Pause,
  Play,
  Repeat,
  Repeat1,
  SkipBack,
  SkipForward,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import {
  formatClock,
  getReciter,
  RECITERS,
  type EchoMultiplier,
} from "@/lib/types";
import { useTilawah } from "./TilawahProvider";
import { useGlobalAudio, type SleepTimerMode } from "./GlobalAudioProvider";

const SPEEDS = [0.75, 1, 1.25, 1.5] as const;

export function GlobalAudioDock() {
  const pathname = usePathname();
  const { preferences, updatePreferences, focusMode, showToast } = useTilawah();
  const audio = useGlobalAudio();
  const [reciterPickerOpen, setReciterPickerOpen] = useState(false);
  const [sleepPickerOpen, setSleepPickerOpen] = useState(false);

  const isReader = pathname.startsWith("/reader");
  const isShare = pathname.startsWith("/threads/share/");

  // Show dock everywhere on /reader OR on any other page while a track is active
  if (focusMode || isShare || (!isReader && !audio.hasActiveTrack)) return null;

  const reciter = getReciter(preferences.reciter);
  const progressPct =
    audio.duration > 0 ? Math.min(100, (audio.currentTime / audio.duration) * 100) : 0;
  const echoMult: EchoMultiplier =
    preferences.echoPauseMultiplier === 1.5
      ? 1.5
      : preferences.echoPauseMultiplier === 1
      ? 1
      : 0;
  const sid = audio.surahId ?? preferences.lastReadSurahId ?? 67;
  const sName = audio.surahName || `Surah ${sid}`;
  const totalV = audio.totalVerses || 30;

  const cycleSpeed = () => {
    const idx = SPEEDS.indexOf(audio.speed as (typeof SPEEDS)[number]);
    audio.setSpeed(SPEEDS[(idx + 1) % SPEEDS.length]);
  };

  const toggleReciterPicker = () => {
    const nextOpen = !reciterPickerOpen;
    setReciterPickerOpen(nextOpen);
    setSleepPickerOpen(false);
    if (nextOpen && window.matchMedia("(max-width: 767px)").matches) audio.setDockExpanded(false);
  };

  const toggleSleepPicker = () => {
    const nextOpen = !sleepPickerOpen;
    setSleepPickerOpen(nextOpen);
    setReciterPickerOpen(false);
    if (nextOpen && window.matchMedia("(max-width: 767px)").matches) audio.setDockExpanded(false);
  };

  return (
    <div className="audio-dock-root no-print fixed bottom-[calc(5rem+env(safe-area-inset-bottom))] md:bottom-0 inset-x-0 md:left-[var(--rail-w)] z-[45] pointer-events-none">
      {/* Soft fade scrim underneath so clipped text never peeks harshly beneath the floating dock (Fix #23) */}
      <div className="hidden md:block dock-scrim pt-6 pb-3 px-6">
        <div className="max-w-5xl mx-auto pointer-events-auto relative rounded-2xl border border-line bg-surface-elevated/98 backdrop-blur-md dock-shadow overflow-visible">
          {renderDockInner()}
        </div>
      </div>

      {/* Flush mobile bar directly above the mobile tab bar */}
      <div className="md:hidden pointer-events-auto relative border-t border-line bg-surface-elevated/98 backdrop-blur-md dock-shadow">
        {renderDockInner()}
      </div>
    </div>
  );

  function renderDockInner() {
    return (
      <>
        {/* Active Echo Pause Shadowing Banner (with Voice Record indicator!) */}
        {audio.phase === "echo" && (
          <div className="flex items-center justify-between gap-2 px-4 py-2 bg-gold-soft border-b border-gold-line/60 text-xs rounded-t-2xl">
            <div className="flex items-center gap-2 min-w-0">
              <span className="echo-breath w-6 h-6 rounded-full bg-gold text-white flex items-center justify-center shrink-0">
                <Mic className="w-3.5 h-3.5" />
              </span>
              <span className="font-semibold text-ink truncate">
                {audio.recordingActive
                  ? `Recording your recitation (${audio.activeVerseKey ?? sName})…`
                  : `Your turn — recite ${audio.activeVerseKey ?? sName} aloud`}
              </span>
              <span className="text-gold font-mono tabular-nums shrink-0">
                {audio.echoRemaining.toFixed(1)}s / {audio.echoTotal.toFixed(0)}s
              </span>
            </div>
            <button
              type="button"
              onClick={audio.skipEcho}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-gold hover:underline shrink-0"
            >
              Skip <FastForward className="w-3 h-3" />
            </button>
          </div>
        )}

        {/* Styled Custom Reciter Picker Popover (Fix #23 — replaces native <select>) */}
        {reciterPickerOpen && (
          <div
            className="audio-dock-popover absolute bottom-full left-3 mb-2 w-80 max-w-[calc(100vw-24px)] max-h-80 overflow-y-auto rounded-2xl border border-line bg-surface-elevated dock-shadow p-2 z-50"
            role="listbox"
            aria-label="Choose reciter"
          >
            <div className="flex items-center justify-between px-2.5 py-1.5 mb-1 border-b border-line">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                Reciters ({RECITERS.length})
              </span>
              <button
                type="button"
                onClick={() => setReciterPickerOpen(false)}
                className="tap-target p-1.5 text-ink-muted hover:text-ink"
                aria-label="Close reciter list"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            {RECITERS.map((r) => (
              <button
                key={r.id}
                type="button"
                role="option"
                aria-selected={r.id === reciter.id}
                onClick={() => {
                  audio.changeReciter(r.id);
                  setReciterPickerOpen(false);
                }}
                className={`w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-left transition-colors ${
                  r.id === reciter.id
                    ? "bg-accent-soft text-accent"
                    : "hover:bg-wash text-ink"
                }`}
              >
                <div className="min-w-0">
                  <p className="text-xs font-semibold truncate flex items-center gap-1.5">
                    {r.name}
                    {r.qiraat === "warsh" && (
                      <span className="text-[9px] uppercase font-bold px-1.5 py-0.5 rounded bg-gold-soft text-gold">
                        Warsh
                      </span>
                    )}
                    {r.kind === "mujawwad" && (
                      <span className="text-[9px] uppercase font-bold px-1.5 py-0.5 rounded bg-wash text-ink-soft">
                        Muj.
                      </span>
                    )}
                  </p>
                  <p className="text-[10px] text-ink-muted truncate">{r.style}</p>
                </div>
                {r.id === reciter.id && <Check className="w-3.5 h-3.5 shrink-0 ml-2" />}
              </button>
            ))}
          </div>
        )}

        {/* Sleep Timer Popover */}
        {sleepPickerOpen && (
          <div className="audio-dock-popover absolute bottom-full right-3 mb-2 w-[min(13rem,calc(100vw-24px))] rounded-2xl border border-line bg-surface-elevated dock-shadow p-2 z-50" role="dialog" aria-label="Sleep timer">
            <p className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
              Sleep Timer
            </p>
            {(
              [
                [0, "Off"],
                [10, "10 minutes"],
                [15, "15 minutes"],
                [30, "30 minutes"],
                [60, "60 minutes"],
                [-1, "End of Surah"],
              ] as Array<[SleepTimerMode, string]>
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => {
                  audio.setSleepTimer(val);
                  setSleepPickerOpen(false);
                }}
                className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs ${
                  audio.sleepTimer === val
                    ? "bg-accent-soft text-accent font-semibold"
                    : "text-ink-soft hover:bg-wash"
                }`}
              >
                <span>{label}</span>
                {audio.sleepTimer === val && <Check className="w-3 h-3" />}
              </button>
            ))}
          </div>
        )}

        {/* Expandable Engine / Hifz Looper Panel */}
        {audio.dockExpanded && (
          <div className="audio-controls-panel px-4 py-3.5 bg-canvas/95 border-b border-line space-y-3 max-h-[50vh] overflow-y-auto rounded-t-2xl">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex items-center bg-wash p-0.5 rounded-full border border-line">
                <button
                  type="button"
                  onClick={() => audio.switchEngine("surah")}
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold transition-colors ${
                    audio.engine === "surah"
                      ? "bg-surface text-accent shadow-2xs"
                      : "text-ink-muted hover:text-ink"
                  }`}
                >
                  <Headphones className="w-3.5 h-3.5" />
                  Full Surah
                </button>
                <button
                  type="button"
                  onClick={() => audio.switchEngine("hifz")}
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold transition-colors ${
                    audio.engine === "hifz"
                      ? "bg-surface text-accent shadow-2xs"
                      : "text-ink-muted hover:text-ink"
                  }`}
                >
                  <Repeat className="w-3.5 h-3.5" />
                  Hifz &amp; Echo
                </button>
              </div>

              <div className="flex items-center gap-2">
                {!isReader && (
                  <Link
                    href={`/reader?surah=${sid}${
                      audio.activeVerseKey ? `&verse=${audio.activeVerseKey}` : ""
                    }`}
                    className="text-xs font-semibold text-accent hover:underline"
                  >
                    Open in Reader →
                  </Link>
                )}
                <button
                  type="button"
                  onClick={() => audio.setDockExpanded(false)}
                  className="text-xs font-medium text-ink-muted hover:text-ink inline-flex items-center gap-0.5"
                >
                  Collapse <ChevronDown className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="flex items-center gap-2 sm:hidden text-xs text-ink-soft">
              <button
                type="button"
                onClick={cycleSpeed}
                className="inline-flex items-center gap-1.5 min-h-10 px-3 rounded-full bg-surface border border-line font-semibold"
                aria-label={`Playback speed ${audio.speed}x, tap to change`}
              >
                <FastForward className="w-3.5 h-3.5 text-accent" /> Speed {audio.speed}×
              </button>
              <button
                type="button"
                onClick={toggleSleepPicker}
                aria-expanded={sleepPickerOpen}
                aria-haspopup="dialog"
                className="inline-flex items-center gap-1.5 min-h-10 px-3 rounded-full bg-surface border border-line font-semibold"
              >
                <Moon className="w-3.5 h-3.5 text-gold" />
                {audio.sleepTimer === 0 ? "Sleep timer" : audio.sleepTimer === -1 ? "End of Surah" : `${Math.ceil(audio.sleepRemainingSec / 60)}m left`}
              </button>
            </div>

            {audio.engine === "surah" ? (
              <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-ink-soft">
                <div className="flex flex-wrap items-center gap-3">
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={audio.autoNextSurah}
                      onChange={(e) => audio.setAutoNextSurah(e.target.checked)}
                      className="accent-[var(--accent-primary)]"
                    />
                    Auto-next Surah
                  </label>
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={audio.autoScroll}
                      onChange={(e) => audio.setAutoScroll(e.target.checked)}
                      className="accent-[var(--accent-primary)]"
                    />
                    Follow verse
                  </label>
                  <button
                    type="button"
                    onClick={() => audio.setRepeatSurah(!audio.repeatSurah)}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full border text-[11px] font-medium ${
                      audio.repeatSurah
                        ? "bg-accent-soft text-accent border-accent/35"
                        : "bg-surface text-ink-soft border-line"
                    }`}
                  >
                    <Repeat1 className="w-3.5 h-3.5" />
                    Repeat Surah
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={toggleSleepPicker}
                    aria-expanded={sleepPickerOpen}
                    aria-haspopup="dialog"
                    className="hidden sm:inline-flex items-center gap-1 min-h-9 px-3 rounded-full bg-surface border border-line text-xs text-ink-soft hover:text-ink"
                  >
                    <Moon className="w-3 h-3 text-gold" />
                    {audio.sleepTimer === 0
                      ? "Sleep timer"
                      : audio.sleepTimer === -1
                      ? "End of Surah"
                      : `${Math.ceil(audio.sleepRemainingSec / 60)}m left`}
                  </button>
                  <Link
                    href="/listen"
                    className="text-[11px] font-semibold text-accent hover:underline"
                  >
                    Playlists &amp; Reciters
                  </Link>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex flex-wrap items-center gap-3">
                    <label className="inline-flex items-center gap-1.5 font-semibold text-ink cursor-pointer">
                      <input
                        type="checkbox"
                        checked={audio.hifzConfig.enabled}
                        onChange={(e) => audio.setHifzConfig({ enabled: e.target.checked })}
                        className="accent-[var(--accent-primary)]"
                      />
                      Range loop
                    </label>
                    <label className="inline-flex items-center gap-1.5 text-ink-soft cursor-pointer" title="Plays 1, then 1–2, then 1–3 up to your end verse">
                      <input
                        type="checkbox"
                        checked={audio.hifzConfig.cumulative}
                        onChange={(e) =>
                          audio.setHifzConfig({ cumulative: e.target.checked, enabled: true })
                        }
                        className="accent-[var(--accent-primary)]"
                      />
                      Stacking (1, 1–2, 1–3…)
                    </label>
                  </div>

                  <div className="flex items-center gap-1">
                    <span className="text-[11px] text-ink-muted mr-1">Echo:</span>
                    {([0, 1, 1.5] as EchoMultiplier[]).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => updatePreferences({ echoPauseMultiplier: m })}
                        className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${
                          echoMult === m
                            ? "bg-gold-soft text-gold border-gold-line"
                            : "bg-surface text-ink-muted border-line"
                        }`}
                      >
                        {m === 0 ? "Off" : `${m}×`}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <div>
                    <label className="block text-[10px] font-semibold uppercase tracking-wider text-ink-muted mb-1">
                      From
                    </label>
                    <select
                      value={audio.hifzConfig.startVerseKey}
                      onChange={(e) =>
                        audio.setHifzConfig({ startVerseKey: e.target.value, enabled: true })
                      }
                      className="w-full px-2 py-1.5 rounded-lg border border-line bg-surface text-xs text-ink"
                    >
                      {Array.from({ length: totalV }, (_, i) => `${sid}:${i + 1}`).map((k) => (
                        <option key={k} value={k}>
                          {k}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[10px] font-semibold uppercase tracking-wider text-ink-muted mb-1">
                      To
                    </label>
                    <select
                      value={audio.hifzConfig.endVerseKey}
                      onChange={(e) =>
                        audio.setHifzConfig({ endVerseKey: e.target.value, enabled: true })
                      }
                      className="w-full px-2 py-1.5 rounded-lg border border-line bg-surface text-xs text-ink"
                    >
                      {Array.from({ length: totalV }, (_, i) => `${sid}:${i + 1}`).map((k) => (
                        <option key={k} value={k}>
                          {k}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[10px] font-semibold uppercase tracking-wider text-ink-muted mb-1">
                      Each verse
                    </label>
                    <select
                      value={audio.hifzConfig.verseRepeat}
                      onChange={(e) =>
                        audio.setHifzConfig({ verseRepeat: Number(e.target.value), enabled: true })
                      }
                      className="w-full px-2 py-1.5 rounded-lg border border-line bg-surface text-xs text-ink"
                    >
                      {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
                        <option key={n} value={n}>
                          {n}×
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[10px] font-semibold uppercase tracking-wider text-ink-muted mb-1">
                      Block loop
                    </label>
                    <select
                      value={audio.hifzConfig.blockRepeat}
                      onChange={(e) =>
                        audio.setHifzConfig({ blockRepeat: Number(e.target.value), enabled: true })
                      }
                      className="w-full px-2 py-1.5 rounded-lg border border-line bg-surface text-xs text-ink"
                    >
                      {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
                        <option key={n} value={n}>
                          {n}×
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  {/* Voice Record Replay (compare your voice vs reciter!) */}
                  <div className="flex items-center gap-2">
                    {audio.lastRecordingUrl && (
                      <>
                        <button
                          type="button"
                          onClick={audio.playRecordedEcho}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 rounded-full bg-gold-soft text-gold border border-gold-line"
                        >
                          <Mic className="w-3 h-3" /> Replay my echo
                        </button>
                        <button
                          type="button"
                          onClick={audio.clearRecordedEcho}
                          className="p-1 text-ink-muted hover:text-ink"
                          aria-label="Discard recording"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                        const res = await fetch("/api/hifz-ranges", {
                          method: "POST",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({
                            title: `${sName} ${audio.hifzConfig.startVerseKey.split(":")[1]}–${audio.hifzConfig.endVerseKey.split(":")[1]}`,
                            surahId: sid,
                            startVerseKey: audio.hifzConfig.startVerseKey,
                            endVerseKey: audio.hifzConfig.endVerseKey,
                            verseRepeat: audio.hifzConfig.verseRepeat,
                            blockRepeat: audio.hifzConfig.blockRepeat,
                            echoMultiplier: echoMult,
                            confidence: "building",
                          }),
                        });
                        if (res.ok) showToast("Saved range to Hifz Hub", "success");
                        else showToast("Couldn't save this range. Please try again.", "gold");
                        } catch {
                          showToast("Couldn't save this range. Check your connection.", "gold");
                        }
                      }}
                      className="text-xs font-medium px-3 py-1.5 rounded-lg border border-line bg-surface text-ink-soft hover:bg-wash"
                    >
                      Save range
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        audio.startHifzLoop({
                          surahId: sid,
                          surahName: sName,
                          totalVerses: totalV,
                          config: { ...audio.hifzConfig, enabled: true },
                        })
                      }
                      className="inline-flex items-center gap-1 text-xs font-semibold px-3.5 py-1.5 rounded-lg bg-accent text-accent-ink hover:bg-accent-hover"
                    >
                      <Play className="w-3 h-3" /> Start loop
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Interactive Scrubber */}
        <div className="dock-scrub px-3.5 sm:px-4 pt-2 flex items-center gap-2.5">
          <span className="text-[11px] font-mono tabular-nums text-ink-muted w-10 text-right shrink-0">
            {formatClock(audio.currentTime)}
          </span>
          <input
            type="range"
            aria-label="Seek recitation position"
            min={0}
            max={audio.duration || 100}
            step={0.1}
            value={Math.min(audio.currentTime, audio.duration || 100)}
            disabled={audio.duration <= 0 || audio.phase === "echo"}
            onChange={(e) => audio.seek(Number(e.target.value))}
            className="tilawah-range has-fill flex-1 h-6"
            style={{
              backgroundImage: `linear-gradient(to right, ${
                audio.phase === "echo" ? "var(--gold-primary)" : "var(--accent-primary)"
              } calc(6px + (100% - 12px) * ${progressPct / 100}), transparent calc(6px + (100% - 12px) * ${progressPct / 100})), linear-gradient(var(--border-strong), var(--border-strong))`,
              backgroundSize: "100% 4px",
              backgroundRepeat: "no-repeat",
              backgroundPosition: "center",
            }}
          />
          <span className="text-[11px] font-mono tabular-nums text-ink-muted w-10 shrink-0">
            {audio.duration > 0 ? formatClock(audio.duration) : "--:--"}
          </span>
        </div>

        {/* Main Balanced 3-Column Transport Row */}
        <div className="px-3 sm:px-4 pt-1 pb-2.5 grid grid-cols-[minmax(0,1fr)_auto_auto] md:grid-cols-[1fr_auto_1fr] items-center gap-1.5 sm:gap-2">
          {/* Left: Surah + Styled Reciter Button */}
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="min-w-0">
              <p className="text-sm font-semibold text-ink truncate">
                <Link href={`/reader?surah=${sid}`} className="hover:text-accent">
                  {sid}. {sName}
                </Link>
                {audio.activeVerseKey && (
                  <span className="ml-1.5 font-mono text-[11px] font-medium text-accent">
                    {audio.activeVerseKey}
                  </span>
                )}
              </p>
              <div className="flex items-center gap-1.5 text-[10px] text-ink-muted min-w-0">
                <button
                  type="button"
                  onClick={toggleReciterPicker}
                  aria-haspopup="listbox"
                  aria-expanded={reciterPickerOpen}
                  className="inline-flex items-center gap-1 py-1 text-xs text-ink-soft hover:text-accent font-medium truncate max-w-[140px] sm:max-w-[175px]"
                >
                  <span className="truncate">{reciter.shortName}</span>
                  <ChevronUp className="w-3 h-3 shrink-0 opacity-70" />
                </button>
                {audio.sourceNote && (
                  <span className="hidden lg:inline truncate">· {audio.sourceNote}</span>
                )}
              </div>
            </div>
          </div>

          {/* Center: Skip / Play / Skip */}
          <div className="flex items-center justify-center gap-0.5 sm:gap-2">
            <button
              type="button"
              onClick={() => audio.skip(-1)}
              className="tap-target p-2.5 rounded-full text-ink-soft hover:text-ink hover:bg-wash"
              aria-label="Previous verse"
            >
              <SkipBack className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={audio.togglePlay}
              className={`w-11 h-11 rounded-full flex items-center justify-center shadow-xs ${
                audio.phase === "echo"
                  ? "bg-gold text-white"
                  : "bg-accent hover:bg-accent-hover text-accent-ink"
              }`}
              aria-label={audio.phase === "playing" || audio.phase === "echo" ? "Pause" : "Play full Surah"}
            >
              {audio.phase === "loading" ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : audio.phase === "playing" || audio.phase === "echo" ? (
                <Pause className="w-4 h-4" />
              ) : (
                <Play className="w-4 h-4 ml-0.5" />
              )}
            </button>
            <button
              type="button"
              onClick={() => audio.skip(1)}
              className="tap-target p-2.5 rounded-full text-ink-soft hover:text-ink hover:bg-wash"
              aria-label="Next verse"
            >
              <SkipForward className="w-4 h-4" />
            </button>
          </div>

          {/* Right: Volume, Speed, Sleep, Mode/Expand */}
          <div className="flex items-center justify-end gap-1 sm:gap-1.5 shrink-0">
            <div className="hidden lg:flex items-center gap-1 mr-1">
              <button
                type="button"
                onClick={audio.toggleMute}
                className="tap-target p-2 rounded-full text-ink-muted hover:text-ink"
                aria-label={audio.muted ? "Unmute" : "Mute"}
              >
                {audio.muted || audio.volume === 0 ? (
                  <VolumeX className="w-3.5 h-3.5" />
                ) : (
                  <Volume2 className="w-3.5 h-3.5" />
                )}
              </button>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={audio.muted ? 0 : audio.volume}
                onChange={(e) => audio.setVolume(Number(e.target.value))}
                aria-label="Volume"
                className="tilawah-range w-14"
              />
            </div>

            <button
              type="button"
              onClick={cycleSpeed}
              className="hidden sm:inline-flex items-center justify-center min-w-[44px] min-h-9 px-2.5 rounded-full text-xs font-semibold font-mono bg-wash text-ink-soft hover:text-ink border border-line"
              title="Playback speed"
              aria-label={`Playback speed ${audio.speed}x, tap to change`}
            >
              {audio.speed}×
            </button>

            <button
              type="button"
              onClick={toggleSleepPicker}
              aria-expanded={sleepPickerOpen}
              aria-haspopup="dialog"
              className={`hidden sm:inline-flex items-center justify-center w-9 h-9 rounded-full border ${
                audio.sleepTimer !== 0
                  ? "bg-gold-soft text-gold border-gold-line"
                  : "bg-wash text-ink-muted border-line hover:text-ink"
              }`}
              title="Sleep timer"
              aria-label="Sleep timer"
            >
              <Moon className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={() => audio.setDockExpanded((e) => !e)}
              aria-expanded={audio.dockExpanded}
              aria-label={audio.dockExpanded ? "Hide player controls" : "Show player controls"}
              className={`inline-flex items-center justify-center gap-1 min-h-10 min-w-10 px-2.5 rounded-full text-xs font-semibold border ${
                audio.dockExpanded
                  ? "bg-accent-soft text-accent border-accent/35"
                  : "bg-surface text-ink-soft border-line hover:bg-wash"
              }`}
            >
              <span className="hidden sm:inline">
                {audio.engine === "hifz" ? "Hifz" : "Controls"}
              </span>
              {audio.dockExpanded ? (
                <ChevronDown className="w-3.5 h-3.5" />
              ) : (
                <ChevronUp className="w-3.5 h-3.5" />
              )}
            </button>

            {!isReader && (
              <button
                type="button"
                onClick={audio.stopPlayback}
                className="tap-target p-2 rounded-full text-ink-muted hover:text-ink"
                aria-label="Stop and dismiss player"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </>
    );
  }
}
