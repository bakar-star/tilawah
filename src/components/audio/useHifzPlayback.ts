"use client";

import { useCallback, useEffect, useRef, type Dispatch, type SetStateAction } from "react";
import { getReciter, getVerseAudioUrl } from "@/lib/types";
import { playGentleCue } from "@/lib/audio-engine";
import { setPlayhead } from "@/lib/playhead";
import type {
  AudioMetadataUpdater,
  AudioPhase,
  AudioStateSnapshot,
  AudioSurahName,
  HifzLoopConfig,
  MinimalVerse,
  MutableRef,
  PlaySurahOpts,
  SleepTimerMode,
  SurahChangeCallbackRef,
} from "./audio-types";

/** Character-length weighted position tracking for untimed ayah recitations. */
function wordAtWeightedProgress(weights: number[], fraction: number): number {
  if (!weights.length) return 1;
  const total = weights.reduce((sum, weight) => sum + weight, 0) || weights.length;
  const target = Math.max(0, Math.min(0.999, fraction)) * total;
  let accumulated = 0;
  for (let index = 0; index < weights.length; index++) {
    accumulated += weights[index];
    if (target < accumulated) return index + 1;
  }
  return weights.length;
}

export interface HifzPlaybackDependencies {
  stateRef: MutableRef<AudioStateSnapshot>;
  audioRef: MutableRef<HTMLAudioElement | null>;
  timerRef: MutableRef<number | null>;
  rafRef: MutableRef<number>;
  runIdRef: MutableRef<number>;
  versesCacheRef: MutableRef<Map<number, MinimalVerse[]>>;
  surahNamesRef: MutableRef<Map<number, AudioSurahName>>;
  surahChangeCbRef: SurahChangeCallbackRef;
  playFullSurahRef: MutableRef<(opts: PlaySurahOpts) => Promise<void>>;
  ensureSurahVerses: (surahId: number) => Promise<MinimalVerse[]>;
  getNextSurahId: (currentId: number) => number | null;
  stopAll: () => void;
  stopPlayback: () => void;
  startEchoRecording: () => Promise<void>;
  stopRecording: () => void;
  updateMediaSession: AudioMetadataUpdater;
  showToast: (message: string, tone?: "success" | "gold") => void;
  setPhase: Dispatch<SetStateAction<AudioPhase>>;
  setSurahId: Dispatch<SetStateAction<number | null>>;
  setSurahName: Dispatch<SetStateAction<string>>;
  setTotalVerses: Dispatch<SetStateAction<number>>;
  setActiveVerseKey: Dispatch<SetStateAction<string | null>>;
  setCurrentTime: Dispatch<SetStateAction<number>>;
  setDuration: Dispatch<SetStateAction<number>>;
  setSourceNote: Dispatch<SetStateAction<string>>;
  setEchoRemaining: Dispatch<SetStateAction<number>>;
  setEchoTotal: Dispatch<SetStateAction<number>>;
  setCurrentVerseRep: Dispatch<SetStateAction<number>>;
  setCurrentBlockRep: Dispatch<SetStateAction<number>>;
  setCumulativeStep: Dispatch<SetStateAction<number>>;
  setSleepTimerState: Dispatch<SetStateAction<SleepTimerMode>>;
}

export function useHifzPlayback(dependencies: HifzPlaybackDependencies) {
  const {
    stateRef,
    audioRef,
    timerRef,
    rafRef,
    runIdRef,
    versesCacheRef,
    surahNamesRef,
    surahChangeCbRef,
    playFullSurahRef,
    ensureSurahVerses,
    getNextSurahId,
    stopAll,
    stopPlayback,
    startEchoRecording,
    stopRecording,
    updateMediaSession,
    showToast,
    setPhase,
    setSurahId,
    setSurahName,
    setTotalVerses,
    setActiveVerseKey,
    setCurrentTime,
    setDuration,
    setSourceNote,
    setEchoRemaining,
    setEchoTotal,
    setCurrentVerseRep,
    setCurrentBlockRep,
    setCumulativeStep,
    setSleepTimerState,
  } = dependencies;
  const playVerseStepRef = useRef<(sid: number, verseKey: string, vRep: number, bRep: number, cumStep: number, forceNoEcho?: boolean) => void>(() => {});
  const preloadRef = useRef<HTMLAudioElement | null>(null);

  const getQueueForSurah = useCallback((sid: number, config: HifzLoopConfig, overrideStep?: number): MinimalVerse[] => {
    const all = versesCacheRef.current.get(sid) ?? [];
    if (!config.enabled || all.length === 0) return all;
    const startIndex = all.findIndex((verse) => verse.verseKey === config.startVerseKey);
    const endIndex = all.findIndex((verse) => verse.verseKey === config.endVerseKey);
    if (startIndex === -1 || endIndex === -1) return all;
    const range = all.slice(Math.min(startIndex, endIndex), Math.max(startIndex, endIndex) + 1);
    if (!config.cumulative) return range;
    const step = overrideStep ?? stateRef.current.cumulativeStep;
    return range.slice(0, Math.min(range.length, Math.max(1, step)));
  }, [stateRef, versesCacheRef]);

  const advanceAfterVerse = useCallback(
    (sid: number, verseKey: string, vRep: number, bRep: number, cumStep: number, forceNoEcho?: boolean) => {
      const s = stateRef.current;
      const cfg = s.hifzConfig;
      const all = versesCacheRef.current.get(sid) ?? [];
      const q = getQueueForSurah(sid, cfg, cumStep);
      if (q.length === 0) {
        stopPlayback();
        return;
      }

      const targetVRep = cfg.enabled && !forceNoEcho ? cfg.verseRepeat : 1;
      if (vRep < targetVRep) {
        playVerseStepRef.current(sid, verseKey, vRep + 1, bRep, cumStep, forceNoEcho);
        return;
      }
      const idx = q.findIndex((v) => v.verseKey === verseKey);
      if (idx >= 0 && idx < q.length - 1) {
        playVerseStepRef.current(sid, q[idx + 1].verseKey, 1, bRep, cumStep, forceNoEcho);
        return;
      }

      // Cumulative / stacking loop (1 -> 1-2 -> 1-3 -> ... -> full range!)
      if (cfg.enabled && cfg.cumulative && !forceNoEcho) {
        const sIdx = all.findIndex((v) => v.verseKey === cfg.startVerseKey);
        const eIdx = all.findIndex((v) => v.verseKey === cfg.endVerseKey);
        const fullLen = Math.max(1, Math.abs(eIdx - sIdx) + 1);
        if (cumStep < fullLen) {
          const nextStep = cumStep + 1;
          setCumulativeStep(nextStep);
          showToast(`Stacking verses 1–${nextStep} of ${fullLen}`, "gold");
          playVerseStepRef.current(sid, q[0].verseKey, 1, bRep, nextStep, forceNoEcho);
          return;
        }
      }

      const targetBRep = cfg.enabled && !forceNoEcho ? cfg.blockRepeat : 1;
      if (cfg.enabled && !forceNoEcho && bRep < targetBRep) {
        setCumulativeStep(1);
        playVerseStepRef.current(sid, q[0].verseKey, 1, bRep + 1, 1, forceNoEcho);
        return;
      }

      // End of Surah / range
      if (s.sleepTimer === -1) {
        setSleepTimerState(0);
        stopPlayback();
        showToast("End of Surah reached — sleep timer paused audio", "gold");
        return;
      }
      if (cfg.enabled && !forceNoEcho) {
        stopPlayback();
        showToast("Hifz loop complete — MashaAllah!", "success");
        return;
      }
      if (s.repeatSurah) {
        playVerseStepRef.current(sid, all[0]?.verseKey ?? `${sid}:1`, 1, 1, 1, forceNoEcho);
        return;
      }
      const nextId = s.autoNextSurah ? getNextSurahId(sid) : null;
      if (nextId) {
        surahChangeCbRef.current?.(nextId);
        playFullSurahRef.current({ surahId: nextId, seekToSec: 0 });
      } else {
        stopPlayback();
      }
    },
    [
      getNextSurahId,
      getQueueForSurah,
      playFullSurahRef,
      setCumulativeStep,
      setSleepTimerState,
      showToast,
      stateRef,
      stopPlayback,
      surahChangeCbRef,
      versesCacheRef,
    ]
  );

  const startEchoPause = useCallback(
    (sid: number, verseKey: string, durSec: number, vRep: number, bRep: number, cumStep: number, myRun: number, forceNoEcho?: boolean) => {
      const mult = forceNoEcho ? 0 : stateRef.current.echoMultiplier;
      if (mult <= 0) {
        advanceAfterVerse(sid, verseKey, vRep, bRep, cumStep, forceNoEcho);
        return;
      }
      const total = Math.max(2.5, Number((durSec * mult).toFixed(1)));
      setPhase("echo");
      setEchoTotal(total);
      setEchoRemaining(total);
      setDuration(total);
      setCurrentTime(0);
      playGentleCue("echo-start");
      setPlayhead({ playing: false });
      void startEchoRecording();

      const startedAt = Date.now();
      timerRef.current = window.setInterval(() => {
        if (runIdRef.current !== myRun) return;
        const elapsed = (Date.now() - startedAt) / 1000;
        const rem = Math.max(0, total - elapsed);
        setEchoRemaining(rem);
        setCurrentTime(Math.min(total, elapsed));
        if (rem <= 0) {
          if (timerRef.current) window.clearInterval(timerRef.current);
          timerRef.current = null;
          stopRecording();
          playGentleCue("echo-end");
          advanceAfterVerse(sid, verseKey, vRep, bRep, cumStep, forceNoEcho);
        }
      }, 100);
    },
    [
      advanceAfterVerse,
      runIdRef,
      setCurrentTime,
      setDuration,
      setEchoRemaining,
      setEchoTotal,
      setPhase,
      startEchoRecording,
      stateRef,
      stopRecording,
      timerRef,
    ]
  );

  const playVerseStep = useCallback(
    async (sid: number, verseKey: string, vRep: number, bRep: number, cumStep: number, forceNoEcho?: boolean) => {
      const selected = getReciter(stateRef.current.reciterId);
      if (!selected.supportsAyahAudio) {
        stopPlayback();
        showToast(`${selected.shortName} is available for full Surahs only. Choose an ayah-enabled reciter for Hifz practice.`, "gold");
        return;
      }
      stopAll();
      const myRun = runIdRef.current;

      const list = await ensureSurahVerses(sid);
      if (runIdRef.current !== myRun) return;

      const sMeta = surahNamesRef.current.get(sid);
      setSurahId(sid);
      if (sMeta) {
        setSurahName(sMeta.name);
        setTotalVerses(sMeta.total);
      }
      const verse = list.find((v) => v.verseKey === verseKey) ?? list[0];
      if (!verse) return;

      const reciter = getReciter(stateRef.current.reciterId);
      setActiveVerseKey(verse.verseKey);
      setCurrentVerseRep(vRep);
      setCurrentBlockRep(bRep);
      setCumulativeStep(cumStep);
      setPhase("loading");
      setCurrentTime(0);
      setDuration(Math.max(2.5, verse.durationSec || 5));
      setEchoRemaining(0);
      setSourceNote(forceNoEcho ? "Continuous ayah stream" : "Hifz ayah audio");
      setPlayhead({ verseKey: verse.verseKey, wordPos: 1, playing: false });
      updateMediaSession(sMeta?.name ?? `Surah ${sid}`, sid, verse.verseKey, reciter.name, true);

      // Preload next verse
      const idx = list.findIndex((v) => v.verseKey === verse.verseKey);
      if (idx >= 0 && idx + 1 < list.length) {
        try {
          const nextA = new Audio(getVerseAudioUrl(list[idx + 1].verseKey, reciter.id));
          nextA.preload = "auto";
          preloadRef.current = nextA;
        } catch {
          // ignore
        }
      }

      const fallbackDur = Math.max(2.6, verse.durationSec || 5);
      const startWeightedLoop = (getFrac: () => number) => {
        cancelAnimationFrame(rafRef.current);
        const tick = () => {
          if (runIdRef.current !== myRun) return;
          const frac = getFrac();
          setPlayhead({
            verseKey: verse.verseKey,
            wordPos: wordAtWeightedProgress(verse.wordWeights, frac),
            playing: true,
          });
          rafRef.current = requestAnimationFrame(tick);
        };
        rafRef.current = requestAnimationFrame(tick);
      };

      const runCadenceFallback = () => {
        if (runIdRef.current !== myRun) return;
        setSourceNote("Guided cadence (offline)");
        setPhase("playing");
        setDuration(fallbackDur);
        const startedAt = Date.now();
        startWeightedLoop(() => (Date.now() - startedAt) / 1000 / fallbackDur);
        timerRef.current = window.setInterval(() => {
          if (runIdRef.current !== myRun) return;
          const elapsed = (Date.now() - startedAt) / 1000;
          setCurrentTime(Math.min(fallbackDur, elapsed));
          if (elapsed >= fallbackDur) {
            if (timerRef.current) window.clearInterval(timerRef.current);
            timerRef.current = null;
            cancelAnimationFrame(rafRef.current);
            startEchoPause(sid, verse.verseKey, fallbackDur, vRep, bRep, cumStep, myRun, forceNoEcho);
          }
        }, 100);
      };

      try {
        const audio = new Audio(getVerseAudioUrl(verse.verseKey, reciter.id));
        audio.preload = "auto";
        audio.playbackRate = stateRef.current.speed;
        audio.volume = stateRef.current.muted ? 0 : stateRef.current.volume;
        audioRef.current = audio;
        let started = false;

        const timeout = window.setTimeout(() => {
          if (!started && runIdRef.current === myRun) {
            audio.pause();
            audioRef.current = null;
            runCadenceFallback();
          }
        }, 5000);

        audio.onloadedmetadata = () => {
          if (runIdRef.current === myRun && Number.isFinite(audio.duration)) {
            setDuration(audio.duration);
          }
        };
        audio.onplaying = () => {
          if (runIdRef.current !== myRun) return;
          started = true;
          window.clearTimeout(timeout);
          setPhase("playing");
          startWeightedLoop(() => {
            const d = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : fallbackDur;
            return audio.currentTime / d;
          });
        };
        audio.ontimeupdate = () => {
          if (runIdRef.current === myRun) setCurrentTime(audio.currentTime);
        };
        audio.onended = () => {
          if (runIdRef.current !== myRun) return;
          window.clearTimeout(timeout);
          cancelAnimationFrame(rafRef.current);
          const actualDur = Number.isFinite(audio.duration) ? audio.duration : fallbackDur;
          audioRef.current = null;
          startEchoPause(sid, verse.verseKey, actualDur, vRep, bRep, cumStep, myRun, forceNoEcho);
        };
        audio.onerror = () => {
          window.clearTimeout(timeout);
          if (!started && runIdRef.current === myRun) {
            audioRef.current = null;
            runCadenceFallback();
          }
        };
        audio.play().catch(() => {
          window.clearTimeout(timeout);
          if (!started && runIdRef.current === myRun) {
            audioRef.current = null;
            runCadenceFallback();
          }
        });
      } catch {
        runCadenceFallback();
      }
    },
    [
      audioRef,
      ensureSurahVerses,
      rafRef,
      runIdRef,
      setActiveVerseKey,
      setCumulativeStep,
      setCurrentBlockRep,
      setCurrentTime,
      setCurrentVerseRep,
      setDuration,
      setEchoRemaining,
      setPhase,
      setSourceNote,
      setSurahId,
      setSurahName,
      setTotalVerses,
      startEchoPause,
      stateRef,
      stopAll,
      stopPlayback,
      showToast,
      surahNamesRef,
      timerRef,
      updateMediaSession,
    ]
  );

  useEffect(() => {
    playVerseStepRef.current = (sid, vk, vr, br, cs, fn) => {
      void playVerseStep(sid, vk, vr, br, cs, fn);
    };
  }, [playVerseStep]);


  return { playVerseStep, advanceAfterVerse };
}
