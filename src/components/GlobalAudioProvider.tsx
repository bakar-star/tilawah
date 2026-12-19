"use client";

import { workspaceRequest } from "@/lib/static-api";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  getReciter,
  getSurahAudioUrl,
  getVerseAudioUrl,
  type EchoMultiplier,
  type SurahDTO,
  type VerseTimestamp,
} from "@/lib/types";
import { playGentleCue } from "@/lib/audio-engine";
import { setPlayhead } from "@/lib/playhead";
import { useTilawah } from "./TilawahProvider";

export type AudioEngineMode = "surah" | "hifz";
export type AudioPhase = "idle" | "loading" | "playing" | "echo" | "paused";
export type SleepTimerMode = 0 | 10 | 15 | 30 | 60 | -1; // -1 = end of Surah

export interface MinimalVerse {
  verseKey: string;
  surahId: number;
  durationSec: number;
  wordWeights: number[]; // character length weights per word for smooth untimed tracking
}

export interface PlaySurahOpts {
  surahId: number;
  surahName?: string;
  totalVerses?: number;
  verses?: MinimalVerse[];
  seekToVerse?: string;
  seekToSec?: number;
  reciterId?: string;
  forceEngine?: AudioEngineMode;
}

export interface HifzLoopConfig {
  enabled: boolean;
  startVerseKey: string;
  endVerseKey: string;
  verseRepeat: number;
  blockRepeat: number;
  cumulative: boolean; // stacking loop: 1, 1-2, 1-3... (Feature #35)
}

interface GlobalAudioContextValue {
  engine: AudioEngineMode;
  phase: AudioPhase;
  surahId: number | null;
  surahName: string;
  totalVerses: number;
  activeVerseKey: string | null;
  currentTime: number;
  duration: number;
  speed: number;
  volume: number;
  muted: boolean;
  repeatSurah: boolean;
  autoNextSurah: boolean;
  autoScroll: boolean;
  userScrolledAway: boolean;
  sleepTimer: SleepTimerMode;
  sleepRemainingSec: number;
  sourceNote: string;
  echoRemaining: number;
  echoTotal: number;
  hifzConfig: HifzLoopConfig;
  currentVerseRep: number;
  currentBlockRep: number;
  cumulativeStep: number;
  playlist: number[];
  recordingActive: boolean;
  lastRecordingUrl: string | null;
  // Controls
  setSurahContext: (surah: SurahDTO, verses?: MinimalVerse[]) => void;
  playFullSurah: (opts: PlaySurahOpts) => Promise<void>;
  playVerse: (opts: {
    surahId: number;
    verseKey: string;
    surahName?: string;
    totalVerses?: number;
    verses?: MinimalVerse[];
    forceHifz?: boolean;
  }) => void;
  startHifzLoop: (opts: {
    surahId: number;
    surahName: string;
    totalVerses: number;
    verses?: MinimalVerse[];
    config: HifzLoopConfig;
  }) => void;
  togglePlay: () => void;
  stopPlayback: () => void;
  seek: (sec: number) => void;
  skip: (dir: -1 | 1) => void;
  skipEcho: () => void;
  setSpeed: (s: number) => void;
  setVolume: (v: number) => void;
  toggleMute: () => void;
  setRepeatSurah: (v: boolean) => void;
  setAutoNextSurah: (v: boolean) => void;
  setAutoScroll: (v: boolean) => void;
  resumeAutoScroll: () => void;
  setSleepTimer: (m: SleepTimerMode) => void;
  switchEngine: (next: AudioEngineMode) => void;
  changeReciter: (reciterId: string) => void;
  setHifzConfig: (patch: Partial<HifzLoopConfig>) => void;
  setPlaylist: (ids: number[]) => void;
  playRecordedEcho: () => void;
  clearRecordedEcho: () => void;
  onSurahChangeCallback: (cb: ((nextSurahId: number) => void) | null) => void;
  hasActiveTrack: boolean;
  dockExpanded: boolean;
  setDockExpanded: (v: boolean | ((p: boolean) => boolean)) => void;
}

const GlobalAudioContext = createContext<GlobalAudioContextValue | null>(null);

function wordAtTimestamp(t: VerseTimestamp, ms: number): number {
  const segs = t.segments;
  if (!segs || segs.length === 0) return 1;
  const hit = segs.find(([, from, to]) => ms >= from && ms < to);
  if (hit) return hit[0];
  const passed = segs.filter(([, from]) => ms >= from);
  return passed.length ? passed[passed.length - 1][0] : 1;
}

/**
 * Character-length weighted word position for untimed reciters & Hifz mode (Fix #16).
 */
function wordAtWeightedProgress(weights: number[], frac: number): number {
  if (!weights || weights.length === 0) return 1;
  const total = weights.reduce((a, b) => a + b, 0) || weights.length;
  const target = Math.max(0, Math.min(0.999, frac)) * total;
  let acc = 0;
  for (let i = 0; i < weights.length; i++) {
    acc += weights[i];
    if (target < acc) return i + 1;
  }
  return weights.length;
}

export function GlobalAudioProvider({ children }: { children: ReactNode }) {
  const { preferences, updatePreferences, showToast } = useTilawah();

  const [engine, setEngine] = useState<AudioEngineMode>("surah");
  const [phase, setPhase] = useState<AudioPhase>("idle");
  const [surahId, setSurahId] = useState<number | null>(null);
  const [surahName, setSurahName] = useState<string>("");
  const [totalVerses, setTotalVerses] = useState<number>(0);
  const [activeVerseKey, setActiveVerseKey] = useState<string | null>(null);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [speed, setSpeedState] = useState(1);
  const [volume, setVolumeState] = useState(1);
  const [muted, setMuted] = useState(false);
  const [repeatSurah, setRepeatSurah] = useState(false);
  const [autoNextSurah, setAutoNextSurah] = useState(true);
  const [autoScroll, setAutoScrollState] = useState(true);
  const [userScrolledAway, setUserScrolledAway] = useState(false);
  const [sleepTimer, setSleepTimerState] = useState<SleepTimerMode>(0);
  const [sleepRemainingSec, setSleepRemainingSec] = useState(0);
  const [sourceNote, setSourceNote] = useState("");
  const [echoRemaining, setEchoRemaining] = useState(0);
  const [echoTotal, setEchoTotal] = useState(0);
  const [dockExpanded, setDockExpanded] = useState(false);
  const [playlist, setPlaylist] = useState<number[]>([]);

  const [hifzConfig, setHifzConfigState] = useState<HifzLoopConfig>({
    enabled: false,
    startVerseKey: "67:1",
    endVerseKey: "67:5",
    verseRepeat: 1,
    blockRepeat: 1,
    cumulative: false,
  });
  const [currentVerseRep, setCurrentVerseRep] = useState(1);
  const [currentBlockRep, setCurrentBlockRep] = useState(1);
  const [cumulativeStep, setCumulativeStep] = useState(1);

  // Voice Record & Compare during Echo Pause (Feature #35)
  const [recordingActive, setRecordingActive] = useState(false);
  const [lastRecordingUrl, setLastRecordingUrl] = useState<string | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recChunksRef = useRef<Blob[]>([]);

  // Core refs
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const preloadRef = useRef<HTMLAudioElement | null>(null);
  const timerRef = useRef<number | null>(null);
  const rafRef = useRef<number>(0);
  const runIdRef = useRef(0);
  const loadedSurahUrlRef = useRef<string>("");
  const loadedSurahIdRef = useRef<number | null>(null);
  const timestampsRef = useRef<VerseTimestamp[]>([]);
  const versesCacheRef = useRef<Map<number, MinimalVerse[]>>(new Map());
  const surahNamesRef = useRef<Map<number, { name: string; total: number }>>(new Map());
  const surahChangeCbRef = useRef<((nextId: number) => void) | null>(null);
  const sleepDeadlineRef = useRef<number | null>(null);
  const lastReciterRef = useRef<string>(preferences.reciter);

  const echoMultiplier: EchoMultiplier =
    preferences.echoPauseMultiplier === 1.5
      ? 1.5
      : preferences.echoPauseMultiplier === 1
      ? 1
      : 0;

  const stateRef = useRef({
    engine,
    phase,
    surahId,
    surahName,
    totalVerses,
    activeVerseKey,
    reciterId: preferences.reciter,
    echoMultiplier,
    speed,
    volume,
    muted,
    repeatSurah,
    autoNextSurah,
    autoScroll,
    sleepTimer,
    hifzConfig,
    currentVerseRep,
    currentBlockRep,
    cumulativeStep,
    playlist,
  });

  useEffect(() => {
    stateRef.current = {
      engine,
      phase,
      surahId,
      surahName,
      totalVerses,
      activeVerseKey,
      reciterId: preferences.reciter,
      echoMultiplier,
      speed,
      volume,
      muted,
      repeatSurah,
      autoNextSurah,
      autoScroll,
      sleepTimer,
      hifzConfig,
      currentVerseRep,
      currentBlockRep,
      cumulativeStep,
      playlist,
    };
  }, [
    engine, phase, surahId, surahName, totalVerses, activeVerseKey,
    preferences.reciter, echoMultiplier, speed, volume, muted, repeatSurah,
    autoNextSurah, autoScroll, sleepTimer, hifzConfig, currentVerseRep,
    currentBlockRep, cumulativeStep, playlist,
  ]);

  // Smart auto-scroll detection: pause auto-scroll if user scrolls manually while playing (Fix #17)
  useEffect(() => {
    const onUserScroll = () => {
      if (stateRef.current.phase !== "playing" && stateRef.current.phase !== "echo") return;
      if (!stateRef.current.autoScroll) return;
      setUserScrolledAway(true);
      setPlayhead({ follow: false });
    };
    window.addEventListener("wheel", onUserScroll, { passive: true });
    window.addEventListener("touchmove", onUserScroll, { passive: true });
    return () => {
      window.removeEventListener("wheel", onUserScroll);
      window.removeEventListener("touchmove", onUserScroll);
    };
  }, []);

  const resumeAutoScroll = useCallback(() => {
    setUserScrolledAway(false);
    setAutoScrollState(true);
    setPlayhead({ follow: true });
    const vk = stateRef.current.activeVerseKey;
    if (vk) {
      document
        .getElementById(`verse-${vk}`)
        ?.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }, []);

  const setAutoScroll = useCallback((v: boolean) => {
    setAutoScrollState(v);
    setUserScrolledAway(!v);
    setPlayhead({ follow: v });
  }, []);

  // Live volume, mute & playback speed sync
  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.playbackRate = speed;
      audioRef.current.volume = muted ? 0 : volume;
    }
  }, [speed, volume, muted]);

  const stopRecording = useCallback(() => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      try {
        mediaRecorderRef.current.stop();
      } catch {
        // ignore
      }
    }
    mediaRecorderRef.current = null;
    setRecordingActive(false);
  }, []);

  const stopAll = useCallback(() => {
    runIdRef.current += 1;
    cancelAnimationFrame(rafRef.current);
    stopRecording();
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.onended = null;
      audioRef.current.onerror = null;
      audioRef.current.ontimeupdate = null;
      audioRef.current.onloadedmetadata = null;
      audioRef.current.onplaying = null;
      audioRef.current.onwaiting = null;
      audioRef.current = null;
    }
    loadedSurahUrlRef.current = "";
    loadedSurahIdRef.current = null;
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    setPlayhead({ playing: false });
  }, [stopRecording]);

  const stopPlayback = useCallback(() => {
    stopAll();
    setPhase("idle");
    setCurrentTime(0);
    setEchoRemaining(0);
    setPlayhead({ verseKey: null, wordPos: 0, playing: false });
  }, [stopAll]);

  // Sleep timer countdown
  useEffect(() => {
    if (sleepTimer <= 0) {
      sleepDeadlineRef.current = null;
      const t = window.setTimeout(() => setSleepRemainingSec(0), 0);
      return () => window.clearTimeout(t);
    }
    sleepDeadlineRef.current = Date.now() + sleepTimer * 60_000;
    const id = window.setInterval(() => {
      if (!sleepDeadlineRef.current) return;
      const rem = Math.max(0, Math.round((sleepDeadlineRef.current - Date.now()) / 1000));
      setSleepRemainingSec(rem);
      if (rem === 0) {
        sleepDeadlineRef.current = null;
        setSleepTimerState(0);
        stopPlayback();
        showToast("Sleep timer ended — sweet rest", "gold");
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [sleepTimer, stopPlayback, showToast]);

  const setSleepTimer = useCallback(
    (m: SleepTimerMode) => {
      setSleepTimerState(m);
      if (m === 0) showToast("Sleep timer off");
      else if (m === -1) showToast("Will pause at the end of this Surah", "gold");
      else showToast(`Sleep timer set for ${m} minutes`, "gold");
    },
    [showToast]
  );

  // Helper to fetch/cache minimal verse metadata for any Surah (for multi-Surah pages & global playback)
  const ensureSurahVerses = useCallback(async (sid: number): Promise<MinimalVerse[]> => {
    const cached = versesCacheRef.current.get(sid);
    if (cached && cached.length > 0) return cached;
    try {
      const res = await workspaceRequest(`/api/surahs/${sid}`);
      if (res.ok) {
        const d = (await res.json()) as {
          surah: SurahDTO;
          verses: Array<{
            verseKey: string;
            surahId: number;
            durationSec: number;
            words: Array<{ textUthmani: string }>;
          }>;
        };
        surahNamesRef.current.set(sid, {
          name: d.surah.nameTranslit,
          total: d.surah.totalVerses,
        });
        const list: MinimalVerse[] = d.verses.map((v) => ({
          verseKey: v.verseKey,
          surahId: v.surahId,
          durationSec: v.durationSec || 5,
          wordWeights: v.words.map((w) => Math.max(2, w.textUthmani.replace(/[\u064B-\u065F]/g, "").length)),
        }));
        versesCacheRef.current.set(sid, list);
        return list;
      }
    } catch {
      // offline
    }
    return [];
  }, []);

  const fetchTimestamps = useCallback(
    async (sid: number, rid: string): Promise<{ audioUrl: string; ts: VerseTimestamp[] }> => {
      const fallbackUrl = getSurahAudioUrl(sid, rid);
      try {
        const res = await workspaceRequest(`/api/recitation/${sid}?reciter=${encodeURIComponent(rid)}`);
        if (res.ok) {
          const d = (await res.json()) as {
            audioUrl?: string;
            timestamps?: VerseTimestamp[];
          };
          return {
            audioUrl: d.audioUrl || fallbackUrl,
            ts: Array.isArray(d.timestamps) ? d.timestamps : [],
          };
        }
      } catch {
        // offline
      }
      return { audioUrl: fallbackUrl, ts: [] };
    },
    []
  );

  // Build next Surah ID respecting playlist if set
  const getNextSurahId = useCallback((currentId: number): number | null => {
    const pl = stateRef.current.playlist;
    if (pl.length > 0) {
      const idx = pl.indexOf(currentId);
      if (idx >= 0 && idx + 1 < pl.length) return pl[idx + 1];
      return null;
    }
    return currentId < 114 ? currentId + 1 : null;
  }, []);

  // Media Session API for phone lock-screen / Bluetooth / CarPlay (Feature #24)
  const updateMediaSession = useCallback(
    (sName: string, sId: number, vKey: string | null, reciterName: string, isPlaying: boolean) => {
      if (typeof navigator === "undefined" || !("mediaSession" in navigator)) return;
      try {
        navigator.mediaSession.metadata = new MediaMetadata({
          title: vKey ? `Surah ${sName} (${vKey})` : `${sId}. Surah ${sName}`,
          artist: reciterName,
          album: "Tilawah — The Noble Quran",
          artwork: [
            { src: `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/images/icon-192.png`, sizes: "192x192", type: "image/png" },
            { src: `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/images/icon-512.png`, sizes: "512x512", type: "image/png" },
          ],
        });
        navigator.mediaSession.playbackState = isPlaying ? "playing" : "paused";
      } catch {
        // ignore
      }
    },
    []
  );

  const playVerseStepRef = useRef<
    (sid: number, verseKey: string, vRep: number, bRep: number, cumStep: number, forceNoEcho?: boolean) => void
  >(() => {});
  const playFullSurahRef = useRef<(opts: PlaySurahOpts) => Promise<void>>(async () => {});

  const getQueueForSurah = useCallback((sid: number, cfg: HifzLoopConfig, overrideStep?: number): MinimalVerse[] => {
    const all = versesCacheRef.current.get(sid) ?? [];
    if (!cfg.enabled || all.length === 0) return all;
    const sIdx = all.findIndex((v) => v.verseKey === cfg.startVerseKey);
    const eIdx = all.findIndex((v) => v.verseKey === cfg.endVerseKey);
    if (sIdx === -1 || eIdx === -1) return all;
    const lo = Math.min(sIdx, eIdx);
    const hi = Math.max(sIdx, eIdx);
    const slice = all.slice(lo, hi + 1);
    if (cfg.cumulative) {
      const step = overrideStep ?? stateRef.current.cumulativeStep;
      return slice.slice(0, Math.min(slice.length, Math.max(1, step)));
    }
    return slice;
  }, []);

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
    [getNextSurahId, getQueueForSurah, showToast, stopPlayback]
  );

  // Optional Voice Recording during Echo Pause (Feature #35)
  const startEchoRecording = useCallback(async () => {
    if (typeof window === "undefined" || !navigator.mediaDevices?.getUserMedia) return;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mr = new MediaRecorder(stream);
      recChunksRef.current = [];
      mr.ondataavailable = (ev) => {
        if (ev.data.size > 0) recChunksRef.current.push(ev.data);
      };
      mr.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        if (recChunksRef.current.length > 0) {
          const blob = new Blob(recChunksRef.current, { type: "audio/webm" });
          setLastRecordingUrl((prev) => {
            if (prev) URL.revokeObjectURL(prev);
            return URL.createObjectURL(blob);
          });
        }
        setRecordingActive(false);
      };
      mediaRecorderRef.current = mr;
      mr.start();
      setRecordingActive(true);
    } catch {
      // User denied mic permission — echo countdown still works silently!
    }
  }, []);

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
    [advanceAfterVerse, startEchoRecording, stopRecording]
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
    [ensureSurahVerses, startEchoPause, stopAll, stopPlayback, showToast, updateMediaSession]
  );

  useEffect(() => {
    playVerseStepRef.current = (sid, vk, vr, br, cs, fn) => {
      void playVerseStep(sid, vk, vr, br, cs, fn);
    };
  }, [playVerseStep]);

  const playFullSurah = useCallback(
    async (opts: PlaySurahOpts) => {
      const sid = opts.surahId;
      const rid = opts.reciterId ?? stateRef.current.reciterId;
      const reciter = getReciter(rid);
      if (opts.seekToVerse && !reciter.supportsAyahAudio && !reciter.qdcId) {
        showToast(`${reciter.shortName} has no verse timings; playback starts at the beginning of the Surah.`, "gold");
      }

      if (opts.verses) versesCacheRef.current.set(sid, opts.verses);
      if (opts.surahName) {
        surahNamesRef.current.set(sid, {
          name: opts.surahName,
          total: opts.totalVerses ?? surahNamesRef.current.get(sid)?.total ?? 0,
        });
      }

      setEngine(opts.forceEngine ?? "surah");
      setSurahId(sid);
      const sMeta = surahNamesRef.current.get(sid);
      if (sMeta) {
        setSurahName(sMeta.name);
        setTotalVerses(sMeta.total);
      }

      // Same Surah MP3 already loaded & no reciter switch -> fast seek & resume!
      if (
        audioRef.current &&
        loadedSurahIdRef.current === sid &&
        loadedSurahUrlRef.current &&
        opts.reciterId === undefined
      ) {
        const audio = audioRef.current;
        if (opts.seekToVerse && timestampsRef.current.length > 0) {
          const hit = timestampsRef.current.find((t) => t.verseKey === opts.seekToVerse);
          if (hit) {
            audio.currentTime = hit.fromMs / 1000;
            setActiveVerseKey(hit.verseKey);
            setPlayhead({ verseKey: hit.verseKey, wordPos: 1, playing: true });
          } else {
            void playVerseStep(sid, opts.seekToVerse, 1, 1, 1, true);
            return;
          }
        } else if (opts.seekToVerse && !reciter.supportsAyahAudio && !reciter.qdcId) {
          audio.currentTime = 0;
        } else if (opts.seekToSec !== undefined) {
          audio.currentTime = Math.max(0, opts.seekToSec);
        }
        try {
          await audio.play();
          setPhase("playing");
          return;
        } catch {
          // Reload below
        }
      }

      stopAll();
      const myRun = runIdRef.current;
      setPhase("loading");
      setSourceNote("Full Surah");

      await ensureSurahVerses(sid);
      const { audioUrl, ts } = await fetchTimestamps(sid, rid);
      if (runIdRef.current !== myRun) return;
      timestampsRef.current = ts;

      // Untimed Hafs reciters play continuous ayah audio so the glow STILL tracks every ayah!
      // Warsh reciters don't have EveryAyah ayah audio, so they stream the full Warsh Surah MP3 directly.
      if (ts.length === 0 && reciter.supportsAyahAudio) {
        setSourceNote("Continuous ayah stream");
        void playVerseStep(sid, opts.seekToVerse ?? `${sid}:1`, 1, 1, 1, true);
        return;
      }

      const audio = new Audio(audioUrl);
      audio.preload = "auto";
      audio.playbackRate = stateRef.current.speed;
      audio.volume = stateRef.current.muted ? 0 : stateRef.current.volume;
      audioRef.current = audio;
      loadedSurahUrlRef.current = audioUrl;
      loadedSurahIdRef.current = sid;

      let targetSec = opts.seekToSec ?? 0;
      if (opts.seekToVerse && ts.length > 0) {
        const hit = ts.find((t) => t.verseKey === opts.seekToVerse);
        if (hit) {
          targetSec = hit.fromMs / 1000;
          setActiveVerseKey(hit.verseKey);
        }
      }

      const tickWord = () => {
        if (runIdRef.current !== myRun) return;
        const a = audioRef.current;
        if (a && !a.paused && timestampsRef.current.length > 0) {
          const ms = a.currentTime * 1000;
          const hit = timestampsRef.current.find((t) => ms >= t.fromMs && ms < t.toMs);
          if (hit) {
            setPlayhead({
              verseKey: hit.verseKey,
              wordPos: wordAtTimestamp(hit, ms),
              playing: true,
            });
            if (hit.verseKey !== stateRef.current.activeVerseKey) {
              setActiveVerseKey(hit.verseKey);
            }
          }
        }
        rafRef.current = requestAnimationFrame(tickWord);
      };

      audio.onloadedmetadata = () => {
        if (runIdRef.current !== myRun) return;
        if (Number.isFinite(audio.duration)) setDuration(audio.duration);
        if (targetSec > 0 && targetSec < (audio.duration || Infinity)) {
          audio.currentTime = targetSec;
          setCurrentTime(targetSec);
        }
      };
      audio.onwaiting = () => {
        if (runIdRef.current === myRun) setPhase("loading");
      };
      audio.onplaying = () => {
        if (runIdRef.current !== myRun) return;
        setPhase("playing");
        setSourceNote(ts.length > 0 ? "Full Surah · Synced" : reciter.qiraat === "warsh" ? "Warsh · Full Surah" : "Full Surah");
        updateMediaSession(
          surahNamesRef.current.get(sid)?.name ?? `Surah ${sid}`,
          sid,
          stateRef.current.activeVerseKey,
          reciter.name,
          true
        );
        cancelAnimationFrame(rafRef.current);
        if (ts.length > 0) rafRef.current = requestAnimationFrame(tickWord);
      };
      audio.ontimeupdate = () => {
        if (runIdRef.current === myRun) setCurrentTime(audio.currentTime);
      };
      audio.onended = () => {
        if (runIdRef.current !== myRun) return;
        cancelAnimationFrame(rafRef.current);
        if (stateRef.current.sleepTimer === -1) {
          setSleepTimerState(0);
          stopPlayback();
          showToast("End of Surah reached — sleep timer paused", "gold");
          return;
        }
        if (stateRef.current.repeatSurah) {
          audio.currentTime = 0;
          audio.play().catch(() => {});
          return;
        }
        const nextId = stateRef.current.autoNextSurah ? getNextSurahId(sid) : null;
        if (nextId) {
          surahChangeCbRef.current?.(nextId);
          void playFullSurahRef.current({ surahId: nextId, seekToSec: 0 });
        } else {
          stopPlayback();
        }
      };
      audio.onerror = () => {
        if (runIdRef.current !== myRun) return;
        if (reciter.supportsAyahAudio) {
          void playVerseStep(sid, opts.seekToVerse ?? `${sid}:1`, 1, 1, 1, true);
        } else {
          stopPlayback();
          showToast("Could not stream this recitation right now");
        }
      };
      audio.play().catch(() => {
        if (runIdRef.current !== myRun) return;
        if (reciter.supportsAyahAudio) {
          void playVerseStep(sid, opts.seekToVerse ?? `${sid}:1`, 1, 1, 1, true);
        } else {
          setPhase("paused");
        }
      });
    },
    [ensureSurahVerses, fetchTimestamps, getNextSurahId, playVerseStep, showToast, stopAll, stopPlayback, updateMediaSession]
  );

  useEffect(() => {
    playFullSurahRef.current = playFullSurah;
  }, [playFullSurah]);

  const setSurahContext = useCallback((surah: SurahDTO, verses?: MinimalVerse[]) => {
    surahNamesRef.current.set(surah.id, { name: surah.nameTranslit, total: surah.totalVerses });
    if (verses && verses.length > 0) versesCacheRef.current.set(surah.id, verses);
    // Only update visible dock header when idle so navigating pages does NOT kill or hijack live audio!
    if (stateRef.current.phase === "idle") {
      setSurahId(surah.id);
      setSurahName(surah.nameTranslit);
      setTotalVerses(surah.totalVerses);
    }
  }, []);

  const playVerse = useCallback(
    (opts: {
      surahId: number;
      verseKey: string;
      surahName?: string;
      totalVerses?: number;
      verses?: MinimalVerse[];
      forceHifz?: boolean;
    }) => {
      // Fix #2: Always honor the clicked verse's ACTUAL Surah (multi-Surah Mushaf pages like 604 & 596!)
      if (opts.verses) versesCacheRef.current.set(opts.surahId, opts.verses);
      if (opts.surahName) {
        surahNamesRef.current.set(opts.surahId, {
          name: opts.surahName,
          total: opts.totalVerses ?? surahNamesRef.current.get(opts.surahId)?.total ?? 0,
        });
      }
      if (opts.forceHifz || stateRef.current.engine === "hifz") {
        setEngine("hifz");
        void playVerseStep(opts.surahId, opts.verseKey, 1, 1, 1);
      } else {
        void playFullSurah({
          surahId: opts.surahId,
          surahName: opts.surahName,
          totalVerses: opts.totalVerses,
          verses: opts.verses,
          seekToVerse: opts.verseKey,
        });
      }
    },
    [playFullSurah, playVerseStep]
  );

  const startHifzLoop = useCallback(
    (opts: {
      surahId: number;
      surahName: string;
      totalVerses: number;
      verses?: MinimalVerse[];
      config: HifzLoopConfig;
    }) => {
      if (opts.verses) versesCacheRef.current.set(opts.surahId, opts.verses);
      surahNamesRef.current.set(opts.surahId, { name: opts.surahName, total: opts.totalVerses });
      setEngine("hifz");
      setHifzConfigState(opts.config);
      setCumulativeStep(1);
      setDockExpanded(true);
      void playVerseStep(opts.surahId, opts.config.startVerseKey, 1, 1, 1);
    },
    [playVerseStep]
  );

  const togglePlay = useCallback(() => {
    const s = stateRef.current;
    if (s.phase === "playing" || s.phase === "loading") {
      if (audioRef.current) {
        audioRef.current.pause();
        cancelAnimationFrame(rafRef.current);
        setPhase("paused");
        setPlayhead({ playing: false });
      } else {
        stopAll();
        setPhase("paused");
      }
      return;
    }
    if (s.phase === "echo") {
      stopAll();
      setPhase("paused");
      return;
    }
    if (s.phase === "paused" && audioRef.current) {
      audioRef.current
        .play()
        .then(() => {
          setPhase("playing");
          setPlayhead({ playing: true });
          if (timestampsRef.current.length > 0 && s.engine === "surah") {
            const myRun = runIdRef.current;
            const tick = () => {
              if (runIdRef.current !== myRun) return;
              const a = audioRef.current;
              if (a && !a.paused) {
                const ms = a.currentTime * 1000;
                const hit = timestampsRef.current.find((t) => ms >= t.fromMs && ms < t.toMs);
                if (hit) setPlayhead({ verseKey: hit.verseKey, wordPos: wordAtTimestamp(hit, ms), playing: true });
              }
              rafRef.current = requestAnimationFrame(tick);
            };
            rafRef.current = requestAnimationFrame(tick);
          }
        })
        .catch(() => {
          if (s.surahId) void playFullSurah({ surahId: s.surahId });
        });
      return;
    }
    const targetSid = s.surahId ?? preferences.lastReadSurahId ?? 67;
    if (s.engine === "surah") {
      void playFullSurah({ surahId: targetSid });
    } else {
      const startKey = s.hifzConfig.enabled
        ? s.hifzConfig.startVerseKey
        : s.activeVerseKey ?? `${targetSid}:1`;
      void playVerseStep(targetSid, startKey, 1, 1, 1);
    }
  }, [playFullSurah, playVerseStep, preferences.lastReadSurahId, stopAll]);

  const seek = useCallback((nextSec: number) => {
    if (audioRef.current && Number.isFinite(audioRef.current.duration)) {
      audioRef.current.currentTime = Math.max(0, Math.min(audioRef.current.duration, nextSec));
      setCurrentTime(nextSec);
    }
  }, []);

  const skip = useCallback(
    (dir: -1 | 1) => {
      const s = stateRef.current;
      if (!s.surahId) return;
      if (s.engine === "surah" && loadedSurahUrlRef.current && audioRef.current) {
        if (timestampsRef.current.length > 0) {
          const curMs = audioRef.current.currentTime * 1000;
          const idx = timestampsRef.current.findIndex((t) => curMs >= t.fromMs && curMs < t.toMs);
          const nextIdx = Math.min(timestampsRef.current.length - 1, Math.max(0, (idx === -1 ? 0 : idx) + dir));
          const target = timestampsRef.current[nextIdx];
          audioRef.current.currentTime = target.fromMs / 1000;
          setActiveVerseKey(target.verseKey);
          setPlayhead({ verseKey: target.verseKey, wordPos: 1, playing: true });
          return;
        }
        seek(audioRef.current.currentTime + dir * 10);
        return;
      }
      const list = versesCacheRef.current.get(s.surahId) ?? [];
      if (list.length === 0) return;
      const idx = list.findIndex((v) => v.verseKey === s.activeVerseKey);
      const nextIdx = Math.min(list.length - 1, Math.max(0, (idx === -1 ? 0 : idx) + dir));
      void playVerseStep(s.surahId, list[nextIdx].verseKey, 1, s.currentBlockRep, s.cumulativeStep);
    },
    [playVerseStep, seek]
  );

  const skipEcho = useCallback(() => {
    const s = stateRef.current;
    if (s.phase !== "echo" || !s.surahId || !s.activeVerseKey) return;
    stopAll();
    advanceAfterVerse(s.surahId, s.activeVerseKey, s.currentVerseRep, s.currentBlockRep, s.cumulativeStep);
  }, [advanceAfterVerse, stopAll]);

  // Fix #4: Switching engine ALWAYS cleanly stops & resets the running stream!
  const switchEngine = useCallback(
    (next: AudioEngineMode) => {
      if (next === stateRef.current.engine) {
        if (next === "hifz") setDockExpanded((e) => !e);
        return;
      }
      stopAll();
      setPhase("idle");
      setCurrentTime(0);
      setDuration(0);
      setEchoRemaining(0);
      setSourceNote("");
      setEngine(next);
      setDockExpanded(next === "hifz");
    },
    [stopAll]
  );

  // Fix #3: Changing reciter ANYWHERE (header, Aa drawer, Listen hub, dock) switches live audio immediately!
  const changeReciter = useCallback(
    (nextId: string) => {
      updatePreferences({ reciter: nextId });
      lastReciterRef.current = nextId;
      stateRef.current.reciterId = nextId;
      const r = getReciter(nextId);
      showToast(`Reciter: ${r.name}`);
      const s = stateRef.current;
      const wasPlaying = s.phase === "playing" || s.phase === "loading";
      const sid = s.surahId;
      const preserveKey = s.activeVerseKey ?? undefined;
      const preserveSec = currentTime;
      stopAll();
      setPhase("idle");
      if (wasPlaying && sid) {
        if (s.engine === "surah") {
          void playFullSurah({
            surahId: sid,
            reciterId: nextId,
            seekToVerse: preserveKey,
            seekToSec: preserveKey ? undefined : preserveSec,
          });
        } else if (preserveKey) {
          void playVerseStep(sid, preserveKey, s.currentVerseRep, s.currentBlockRep, s.cumulativeStep);
        }
      }
    },
    [currentTime, playFullSurah, playVerseStep, showToast, stopAll, updatePreferences]
  );

  // Also react if preferences.reciter changes externally
  useEffect(() => {
    if (lastReciterRef.current !== preferences.reciter) {
      const next = preferences.reciter;
      lastReciterRef.current = next;
      const s = stateRef.current;
      if ((s.phase === "playing" || s.phase === "loading") && s.surahId) {
        const sid = s.surahId;
        const vk = s.activeVerseKey ?? undefined;
        stopAll();
        if (s.engine === "surah") {
          void playFullSurah({ surahId: sid, reciterId: next, seekToVerse: vk });
        } else if (vk) {
          void playVerseStep(sid, vk, s.currentVerseRep, s.currentBlockRep, s.cumulativeStep);
        }
      }
    }
  }, [preferences.reciter, playFullSurah, playVerseStep, stopAll]);

  // Register Media Session hardware controls
  useEffect(() => {
    if (typeof navigator === "undefined" || !("mediaSession" in navigator)) return;
    try {
      navigator.mediaSession.setActionHandler("play", () => togglePlay());
      navigator.mediaSession.setActionHandler("pause", () => togglePlay());
      navigator.mediaSession.setActionHandler("previoustrack", () => skip(-1));
      navigator.mediaSession.setActionHandler("nexttrack", () => skip(1));
    } catch {
      // ignore
    }
  }, [skip, togglePlay]);

  const setHifzConfig = useCallback((patch: Partial<HifzLoopConfig>) => {
    setHifzConfigState((prev) => ({ ...prev, ...patch }));
  }, []);

  const playRecordedEcho = useCallback(() => {
    if (!lastRecordingUrl) return;
    const a = new Audio(lastRecordingUrl);
    a.play().catch(() => {});
  }, [lastRecordingUrl]);

  const clearRecordedEcho = useCallback(() => {
    setLastRecordingUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });
  }, []);

  const onSurahChangeCallback = useCallback((cb: ((nextSurahId: number) => void) | null) => {
    surahChangeCbRef.current = cb;
  }, []);

  const value = useMemo<GlobalAudioContextValue>(
    () => ({
      engine, phase, surahId, surahName, totalVerses, activeVerseKey,
      currentTime, duration, speed, volume, muted, repeatSurah, autoNextSurah,
      autoScroll, userScrolledAway, sleepTimer, sleepRemainingSec, sourceNote,
      echoRemaining, echoTotal, hifzConfig, currentVerseRep, currentBlockRep,
      cumulativeStep, playlist, recordingActive, lastRecordingUrl,
      setSurahContext, playFullSurah, playVerse, startHifzLoop, togglePlay,
      stopPlayback, seek, skip, skipEcho,
      setSpeed: (s) => setSpeedState(s),
      setVolume: (v) => { setVolumeState(v); if (v > 0 && muted) setMuted(false); },
      toggleMute: () => setMuted((m) => !m),
      setRepeatSurah, setAutoNextSurah, setAutoScroll, resumeAutoScroll,
      setSleepTimer, switchEngine, changeReciter, setHifzConfig, setPlaylist,
      playRecordedEcho, clearRecordedEcho, onSurahChangeCallback,
      hasActiveTrack: phase !== "idle" && surahId !== null,
      dockExpanded, setDockExpanded,
    }),
    [
      engine, phase, surahId, surahName, totalVerses, activeVerseKey,
      currentTime, duration, speed, volume, muted, repeatSurah, autoNextSurah,
      autoScroll, userScrolledAway, sleepTimer, sleepRemainingSec, sourceNote,
      echoRemaining, echoTotal, hifzConfig, currentVerseRep, currentBlockRep,
      cumulativeStep, playlist, recordingActive, lastRecordingUrl,
      setSurahContext, playFullSurah, playVerse, startHifzLoop, togglePlay,
      stopPlayback, seek, skip, skipEcho, setAutoScroll, resumeAutoScroll,
      setSleepTimer, switchEngine, changeReciter, setHifzConfig,
      playRecordedEcho, clearRecordedEcho, onSurahChangeCallback, dockExpanded,
    ]
  );

  return (
    <GlobalAudioContext.Provider value={value}>
      {children}
    </GlobalAudioContext.Provider>
  );
}

export function useGlobalAudio() {
  const ctx = useContext(GlobalAudioContext);
  if (!ctx) throw new Error("useGlobalAudio must be used inside GlobalAudioProvider");
  return ctx;
}
