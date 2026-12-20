import type { EchoMultiplier, SurahDTO } from "@/lib/types";

export type AudioEngineMode = "surah" | "hifz";
export type AudioPhase = "idle" | "loading" | "playing" | "echo" | "paused";
export type SleepTimerMode = 0 | 10 | 15 | 30 | 60 | -1;

export interface MinimalVerse {
  verseKey: string;
  surahId: number;
  durationSec: number;
  wordWeights: number[];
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
  cumulative: boolean;
}

/** Latest values read by callbacks that outlive a React render. */
export interface AudioStateSnapshot {
  engine: AudioEngineMode;
  phase: AudioPhase;
  surahId: number | null;
  surahName: string;
  totalVerses: number;
  activeVerseKey: string | null;
  reciterId: string;
  echoMultiplier: EchoMultiplier;
  speed: number;
  volume: number;
  muted: boolean;
  repeatSurah: boolean;
  autoNextSurah: boolean;
  autoScroll: boolean;
  sleepTimer: SleepTimerMode;
  hifzConfig: HifzLoopConfig;
  currentVerseRep: number;
  currentBlockRep: number;
  cumulativeStep: number;
  playlist: number[];
}

export interface AudioSurahName {
  name: string;
  total: number;
}

export type MutableRef<T> = { current: T };
export type AudioMetadataUpdater = (name: string, id: number, verseKey: string | null, reciterName: string, isPlaying: boolean) => void;
export type SurahChangeCallbackRef = MutableRef<((nextId: number) => void) | null>;
export type AudioContextSurah = Pick<SurahDTO, "id" | "nameTranslit" | "totalVerses">;
