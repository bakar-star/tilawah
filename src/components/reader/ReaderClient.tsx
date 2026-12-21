"use client";

import Link from "next/link";
import { ReciteBar } from "./ReciteBar";
import { ReadingSettingsSheet } from "./ReadingSettingsSheet";
import { BLUR_MODES } from "./reader-settings";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { noteReading } from "@/lib/reading-log";
import {
  AlignJustify,
  ArrowDown,
  Bookmark,
  BookOpen,
  BookOpenText,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  GitCompare,
  Headphones,
  Image as ImageIcon,
  Info,
  Layers,
  Loader2,
  Maximize2,
  Pause,
  Pin,
  Play,
  SlidersHorizontal,
  StickyNote,
  Volume2,
  X,
} from "lucide-react";
import {
  JUZ_META,
  TRANSLATION_EDITIONS,
  translationDir,
  type TafsirScholar,
  type BlurMode,
  type MistakeMarkerDTO,
  type MutashabihatDTO,
  type ReadingMode,
  type SurahDTO,
  type TajweedMode,
  type VerseDTO,
  type VerseWordDTO,
} from "@/lib/types";
import { mapTajweedToWordIndex } from "@/lib/tajweed";
import { playWordPronunciation, playWordSequence } from "@/lib/audio-engine";
import { downloadVerseQuoteCard } from "@/lib/quote-card";
import {
  downloadSurahPack,
  getLocalLastRead,
  getOfflineMushafPage,
  getOfflineSurahPack,
  listOfflineSurahPacks,
  saveLocalLastRead,
} from "@/lib/offline-store";
import { useTilawah } from "../TilawahProvider";
import { useGlobalAudio, type MinimalVerse } from "../GlobalAudioProvider";
import { replaceReaderUrl } from "@/lib/reader-url";
import { AyahMedallion, SurahOrnamentBanner } from "../BrandMark";
import { MutashabihatModal } from "../MutashabihatModal";
import { AddToThreadModal } from "../AddToThreadModal";
import { SurahInfoModal } from "../SurahInfoModal";
import { WordInspectorCard } from "./WordInspectorCard";
import { MushafPageView, type TafsirEntry } from "./MushafPageView";
import { PlayheadOverlay } from "./PlayheadOverlay";
import { TajweedWordText } from "./TajweedText";
import type { EchoMultiplier } from "@/lib/types";

export interface PageSummary {
  pageNumber: number;
  juz: number;
  surahNames: string[];
  firstVerseKey: string;
  verseCount: number;
  isFullMadani: boolean;
}

interface PageBundle {
  pageNumber: number;
  juz: number;
  surahs: SurahDTO[];
  verses: VerseDTO[];
  prevPage: number | null;
  nextPage: number | null;
}

export interface LooperPreset {
  from?: string;
  to?: string;
  verseRepeat?: number;
  blockRepeat?: number;
  echo?: EchoMultiplier;
}

const VERSES_CHUNK = 35;
function toMinimal(verses: VerseDTO[]): MinimalVerse[] {
  return verses.map((v) => ({
    verseKey: v.verseKey,
    surahId: v.surahId,
    durationSec: v.durationSec || 5,
    wordWeights: v.words.map((w) =>
      Math.max(2, w.textUthmani.replace(/[\u064B-\u065F]/g, "").length)
    ),
  }));
}



export function ReaderClient({
  allSurahs,
  availablePages,
  initialSurah,
  initialVerses,
  initialPageBundle,
  initialMode,
  initialTargetVerse,
  shouldResumeScroll,
  autoPlaySurah,
  initialBookmarkedKeys,
  initialSavedRoots,
  initialNotes,
  initialMistakes,
  looperPreset,
}: {
  allSurahs: SurahDTO[];
  availablePages: PageSummary[];
  initialSurah: SurahDTO;
  initialVerses: VerseDTO[];
  initialPageBundle: PageBundle | null;
  initialMode: ReadingMode;
  initialTargetVerse: string | null;
  shouldResumeScroll: boolean;
  autoPlaySurah: boolean;
  initialBookmarkedKeys: string[];
  initialSavedRoots: string[];
  initialNotes: Array<{ verseKey: string; note: string }>;
  initialMistakes: MistakeMarkerDTO[];
  looperPreset?: LooperPreset;
}) {
  const { preferences, updatePreferences, focusMode, setFocusMode, showToast } =
    useTilawah();
  const audio = useGlobalAudio();

  const [mode, setMode] = useState<ReadingMode>(initialMode);
  const [surah, setSurah] = useState<SurahDTO>(initialSurah);
  const [verses, setVerses] = useState<VerseDTO[]>(initialVerses);
  const [pageBundle, setPageBundle] = useState<PageBundle | null>(initialPageBundle);
  const [companionPage, setCompanionPage] = useState<PageBundle | null>(null);
  const [loading, setLoading] = useState(false);

  const initialTargetIdx = initialTargetVerse
    ? initialVerses.findIndex((v) => v.verseKey === initialTargetVerse)
    : 0;
  const [visibleCount, setVisibleCount] = useState<number>(() =>
    Math.min(
      initialVerses.length,
      Math.max(VERSES_CHUNK, (initialTargetIdx >= 0 ? initialTargetIdx : 0) + 20)
    )
  );
  const sentinelRef = useRef<HTMLDivElement | null>(null);

  // Drawers & popovers
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerTab, setPickerTab] = useState<"surah" | "juz" | "page">("surah");
  const [pickerFilter, setPickerFilter] = useState("");
  const [pageJumpVal, setPageJumpVal] = useState(
    String(initialPageBundle?.pageNumber ?? initialSurah.pageStart)
  );
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [infoModalOpen, setInfoModalOpen] = useState(false);
  const [toolbarHidden, setToolbarHidden] = useState(false);
  const lastScrollY = useRef(0);

  // Blur & Reveal
  const [blurMode, setBlurMode] = useState<BlurMode>("off");
  const [revealedKeys, setRevealedKeys] = useState<Set<string>>(new Set());

  // Auto-scroll silent reading mode (Feature #41)
  const [autoScrollRead, setAutoScrollRead] = useState(false);
  const [autoScrollSpeed, setAutoScrollSpeed] = useState(1);

  // Multiple & dual translations cache (Feature #31)
  const [transCache, setTransCache] = useState<Record<string, Record<string, string>>>({});

  // Word inspector, Tafsir, Notes, Mistakes, Modals
  const [pinnedVerseKey, setPinnedVerseKey] = useState<string>(
    preferences.lastReadVerseKey
  );
  const [selectedWord, setSelectedWord] = useState<{
    word: VerseWordDTO;
    verse: VerseDTO;
    audioStatus: "idle" | "playing" | "reciter" | "speech" | "cue";
  } | null>(null);
  const [openTafsir, setOpenTafsir] = useState<Record<string, boolean>>({});
  const [tafsirScholar, setTafsirScholar] = useState<Record<string, TafsirScholar>>({});
  const [wordSeqVerse, setWordSeqVerse] = useState<string | null>(null);
  const [playingWordKey, setPlayingWordKey] = useState<string | null>(null);
  const wordSeqAbort = useRef<AbortController | null>(null);
  const [tafsirCache, setTafsirCache] = useState<Record<string, TafsirEntry | "loading">>({});
  const [openNotes, setOpenNotes] = useState<Record<string, boolean>>({});
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const [noteMap, setNoteMap] = useState<Map<string, string>>(
    () => new Map(initialNotes.map((n) => [n.verseKey, n.note]))
  );
  const [mistakeMap, setMistakeMap] = useState<Map<string, MistakeMarkerDTO>>(
    () => new Map(initialMistakes.map((m) => [`${m.verseKey}:${m.wordPosition}`, m]))
  );
  const [mutModal, setMutModal] = useState<MutashabihatDTO[] | null>(null);
  const [threadVerseKey, setThreadVerseKey] = useState<string | null>(null);
  const [ayahJump, setAyahJump] = useState("");

  // True browser-verified offline IDs ONLY (Fix #6!)
  const [bookmarkedKeys, setBookmarkedKeys] = useState<Set<string>>(
    () => new Set(initialBookmarkedKeys)
  );
  const [savedRoots, setSavedRoots] = useState<Set<string>>(
    () => new Set(initialSavedRoots)
  );
  const [offlineIds, setOfflineIds] = useState<Set<number>>(new Set());
  const [downloadingPack, setDownloadingPack] = useState(false);

  const canvasRef = useRef<HTMLDivElement | null>(null);
  const pinTimerRef = useRef<number | null>(null);
  const loadRequestRef = useRef(0);
  const modeSwitchRef = useRef<ReadingMode | null>(null);
  const restoredRef = useRef(false);

  const arClass =
    preferences.script === "indopak" ? "arabic-indopak" : "arabic-uthmani";
  const tajweedMode: TajweedMode = preferences.tajweedMode ?? (preferences.tajweedHotspots ? "hotspots" : "off");

  // Load real client offline packs from IndexedDB (Fix #6)
  useEffect(() => {
    listOfflineSurahPacks().then((packs) => {
      setOfflineIds(new Set(packs.map((p) => p.surahId)));
    });
  }, []);

  // Register Surah context with GlobalAudioProvider
  useEffect(() => {
    audio.setSurahContext(surah, toMinimal(verses));
  }, [audio, surah, verses]);

  // Apply Hifz looper preset if launched from Hifz Hub
  const appliedLooperRef = useRef(false);
  useEffect(() => {
    if (looperPreset?.from && !appliedLooperRef.current) {
      appliedLooperRef.current = true;
      audio.setHifzConfig({
        enabled: true,
        startVerseKey: looperPreset.from,
        endVerseKey: looperPreset.to ?? looperPreset.from,
        verseRepeat: looperPreset.verseRepeat ?? 3,
        blockRepeat: looperPreset.blockRepeat ?? 3,
      });
      audio.switchEngine("hifz");
      if (looperPreset.echo !== undefined) {
        updatePreferences({ echoPauseMultiplier: looperPreset.echo });
      }
    }
  }, [audio, looperPreset, updatePreferences]);

  // Auto-play Surah on ?autoplay=1
  const autoPlayedRef = useRef(false);
  useEffect(() => {
    if (autoPlaySurah && !autoPlayedRef.current) {
      autoPlayedRef.current = true;
      const t = window.setTimeout(() => {
        void audio.playFullSurah({
          surahId: surah.id,
          surahName: surah.nameTranslit,
          totalVerses: surah.totalVerses,
          verses: toMinimal(verses),
        });
      }, 220);
      return () => window.clearTimeout(t);
    }
  }, [audio, autoPlaySurah, surah.id, surah.nameTranslit, surah.totalVerses, verses]);

  // Auto-hide reader toolbar on mobile scroll down (Fix #22)
  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY;
      if (window.innerWidth >= 768) {
        setToolbarHidden(false);
        return;
      }
      if (y < 80) setToolbarHidden(false);
      else if (y > lastScrollY.current + 14) setToolbarHidden(true);
      else if (y < lastScrollY.current - 14) setToolbarHidden(false);
      lastScrollY.current = y;
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Silent reading auto-scroll loop (Feature #41)
  useEffect(() => {
    if (!autoScrollRead) return;
    let raf = 0;
    const step = () => {
      window.scrollBy({ top: autoScrollSpeed * 0.55, behavior: "auto" });
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [autoScrollRead, autoScrollSpeed]);

  // Fetch non-Sahih translations on demand
  const fetchEdition = useCallback(
    async (edition: string, sid: number) => {
      if (!edition || edition === "sahih") return;
      const key = `${edition}:${sid}`;
      if (transCache[key]) return;
      try {
        const res = await fetch(`/api/translations/${sid}?edition=${encodeURIComponent(edition)}`);
        if (res.ok) {
          const d = (await res.json()) as { verses: Record<string, string> };
          setTransCache((prev) => ({ ...prev, [key]: d.verses }));
        }
      } catch {
        // offline
      }
    },
    [transCache]
  );

  useEffect(() => {
    const id = window.setTimeout(() => {
      void fetchEdition(preferences.translationEdition, surah.id);
      if (preferences.secondTranslationEdition) {
        void fetchEdition(preferences.secondTranslationEdition, surah.id);
      }
    }, 0);
    return () => window.clearTimeout(id);
  }, [fetchEdition, preferences.secondTranslationEdition, preferences.translationEdition, surah.id]);

  // Two pages side by side whenever the screen is wide and landscape enough to hold them.
  const [wideLandscape, setWideLandscape] = useState(false);
  useEffect(() => {
    const query = window.matchMedia("(min-width: 1024px) and (min-aspect-ratio: 5/4)");
    const update = () => setWideLandscape(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  const spreadActive = wideLandscape && (preferences.spreadMode || preferences.spreadAuto);

  // Load companion page for the two-page open-book spread (Feature #20)
  useEffect(() => {
    if (mode !== "mushaf" || !spreadActive || !pageBundle) {
      const t = window.setTimeout(() => setCompanionPage(null), 0);
      return () => window.clearTimeout(t);
    }
    const nextPg = pageBundle.pageNumber % 2 === 1 ? pageBundle.pageNumber + 1 : pageBundle.pageNumber - 1;
    if (nextPg < 1 || nextPg > 604) return;
    let active = true;
    fetch(`/api/pages/${nextPg}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (active && d) setCompanionPage(d);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [mode, pageBundle, spreadActive]);

  // Restore target verse / scroll on first arrival
  useEffect(() => {
    if (restoredRef.current) return;
    if (mode !== "study") {
      restoredRef.current = true;
      return;
    }
    const timer = window.setTimeout(() => {
      restoredRef.current = true;
      if (initialTargetVerse) {
        document.getElementById(`verse-${initialTargetVerse}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
        return;
      }
      if (shouldResumeScroll) {
        const local = getLocalLastRead();
        if (local && local.surahId === surah.id && local.scrollY > 80) {
          window.scrollTo({ top: local.scrollY, behavior: "smooth" });
        }
      }
    }, 150);
    return () => window.clearTimeout(timer);
  }, [initialTargetVerse, mode, shouldResumeScroll, surah.id]);

  // Infinite scroll expansion for long Surahs
  useEffect(() => {
    if (mode !== "study" || visibleCount >= verses.length) return;
    const node = sentinelRef.current;
    if (!node) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setVisibleCount((c) => Math.min(verses.length, c + VERSES_CHUNK));
        }
      },
      { rootMargin: "600px" }
    );
    io.observe(node);
    return () => io.disconnect();
  }, [mode, verses.length, visibleCount]);

  // Auto last-read pin (Fix #12: while playing, follow recited aya instead of scroll position!)
  const persistPin = useCallback(
    (verseKey: string, surahId: number, page: number) => {
      setPinnedVerseKey(verseKey);
      if (mode === "study") noteReading({ mode, verseKey, page });
      const scrollY = Math.round(window.scrollY || 0);
      saveLocalLastRead({ surahId, verseKey, page, scrollY });
      if (pinTimerRef.current) window.clearTimeout(pinTimerRef.current);
      pinTimerRef.current = window.setTimeout(() => {
        updatePreferences({
          lastReadSurahId: surahId,
          lastReadVerseKey: verseKey,
          lastReadPage: page,
          lastReadScrollY: scrollY,
        });
      }, 900);
    },
    [updatePreferences, mode]
  );

  // Sync pin & Mushaf page turn when GlobalAudio advances verse
  const visibleVerses = useMemo(() => verses.slice(0, visibleCount), [verses, visibleCount]);

  // Recite to unlock: the first still-hidden ayah is the one the learner is asked to recite.
  const [reciteOpen, setReciteOpen] = useState(false);
  useEffect(() => {
    const on = () => { setBlurMode((m) => (m === "off" ? "verses" : m)); setReciteOpen(true); };
    window.addEventListener("tilawah:recite", on);
    return () => window.removeEventListener("tilawah:recite", on);
  }, []);
  const reciteTarget = useMemo(
    () => visibleVerses.find((v, i) => !(blurMode === "verses" && i === 0) && !revealedKeys.has(`v:${v.verseKey}`)) ?? null,
    [visibleVerses, blurMode, revealedKeys],
  );
  const unlockWords = useCallback((verseKey: string, positions: number[]) => {
    setRevealedKeys((prev) => {
      const next = new Set(prev);
      positions.forEach((p) => next.add(`w:${verseKey}:${p}`));
      return next;
    });
  }, []);
  const unlockVerse = useCallback((verseKey: string, count: number) => {
    setRevealedKeys((prev) => {
      const next = new Set(prev);
      next.add(`v:${verseKey}`);
      for (let p = 1; p <= count; p++) next.add(`w:${verseKey}:${p}`);
      return next;
    });
  }, []);

  useEffect(() => {
    if (audio.phase !== "playing" && audio.phase !== "echo") return;
    const vk = audio.activeVerseKey;
    if (!vk) return;
    const sid = Number(vk.split(":")[0]);
    if (sid !== surah.id) return;
    const vObj = verses.find((v) => v.verseKey === vk);
    if (!vObj) return;
    const t = window.setTimeout(() => {
      persistPin(vk, sid, vObj.pageNumber);
      if (mode === "study") {
        const idx = verses.findIndex((x) => x.verseKey === vk);
        if (idx >= 0) setVisibleCount((c) => Math.max(c, Math.min(verses.length, idx + 15)));
      }
    }, 0);
    return () => window.clearTimeout(t);
  }, [audio.activeVerseKey, audio.phase, mode, persistPin, surah.id, verses]);

  // Mushaf: a page counts as read once you have stayed on it for a few seconds (page-flipping does not count).
  const mushafPageNumber = pageBundle?.pageNumber;
  const mushafFirstKey = pageBundle?.verses[0]?.verseKey ?? "";
  useEffect(() => {
    if (mode !== "mushaf" || !mushafPageNumber) return;
    const t = window.setTimeout(() => noteReading({ mode: "mushaf", verseKey: mushafFirstKey, page: mushafPageNumber }), 4000);
    return () => window.clearTimeout(t);
  }, [mode, mushafPageNumber, mushafFirstKey]);

  // Scroll-based pin ONLY when audio is idle/paused (Fix #12)
  useEffect(() => {
    if (mode !== "study" || visibleVerses.length === 0) return;
    if (audio.phase === "playing" || audio.phase === "echo") return;
    const observer = new IntersectionObserver(
      (entries) => {
        const top = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
        if (!top) return;
        const vk = top.target.getAttribute("data-verse-key");
        const pg = Number(top.target.getAttribute("data-page") || surah.pageStart);
        if (vk) persistPin(vk, surah.id, pg);
      },
      { rootMargin: "-22% 0px -55% 0px", threshold: 0.1 }
    );
    visibleVerses.forEach((v) => {
      const el = document.getElementById(`verse-${v.verseKey}`);
      if (el) observer.observe(el);
    });
    return () => observer.disconnect();
  }, [audio.phase, mode, persistPin, surah.id, surah.pageStart, visibleVerses]);

  const scrollToVerse = useCallback(
    (verseKey: string) => {
      const idx = verses.findIndex((v) => v.verseKey === verseKey);
      if (idx === -1) return;
      if (idx >= 0) {
        setVisibleCount((c) => Math.max(c, Math.min(verses.length, idx + 15)));
        window.setTimeout(() => {
          document.getElementById(`verse-${verseKey}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
        }, 120);
      }
    },
    [verses]
  );

  // Word-by-word listening: plays each word of a verse in turn and highlights it.
  const stopWordSequence = useCallback(() => {
    wordSeqAbort.current?.abort();
    wordSeqAbort.current = null;
    setWordSeqVerse(null);
  }, []);
  const toggleWordSequence = useCallback(
    async (verse: VerseDTO) => {
      if (wordSeqAbort.current && wordSeqVerse === verse.verseKey) return stopWordSequence();
      wordSeqAbort.current?.abort();
      const ctrl = new AbortController();
      wordSeqAbort.current = ctrl;
      setWordSeqVerse(verse.verseKey);
      const played = await playWordSequence(
        verse.words.map((w) => ({ key: `${verse.verseKey}:${w.position}`, audioUrl: w.audioUrl })),
        { onWord: setPlayingWordKey, signal: ctrl.signal },
      );
      if (wordSeqAbort.current === ctrl) {
        wordSeqAbort.current = null;
        setWordSeqVerse(null);
        if (!ctrl.signal.aborted && played === 0) showToast("Word audio isn’t available right now.", "gold");
      }
    },
    [showToast, stopWordSequence, wordSeqVerse],
  );
  useEffect(() => stopWordSequence, [stopWordSequence, surah.id]);
  useEffect(() => {
    if (!playingWordKey) return;
    const el = document.querySelector(`[data-wk="${playingWordKey}"]`);
    el?.classList.add("word-playing");
    el?.scrollIntoView?.({ block: "nearest", behavior: "smooth" });
    return () => el?.classList.remove("word-playing");
  }, [playingWordKey]);

  // On-demand 3-scholar tafsir with full-text option (Fix #11)
  const ensureTafsir = useCallback(
    async (verse: VerseDTO, full = false) => {
      if (!full && tafsirCache[verse.verseKey] && tafsirCache[verse.verseKey] !== "loading") return;
      setTafsirCache((prev) => ({ ...prev, [verse.verseKey]: "loading" }));
      try {
        const res = await fetch(
          `/api/tafsir/${encodeURIComponent(verse.verseKey)}${full ? "?full=1" : ""}`
        );
        if (res.ok) {
          const data = (await res.json()) as TafsirEntry;
          setTafsirCache((prev) => ({ ...prev, [verse.verseKey]: data }));
          return;
        }
      } catch {
        // offline
      }
      setTafsirCache((prev) => ({
        ...prev,
        [verse.verseKey]: {
          ibnKathir: verse.tafsirIbnKathir || "Unavailable offline.",
          jalalayn: verse.tafsirJalalayn || "Unavailable offline.",
          asSadi: verse.tafsirAsSadi || "Unavailable offline.",
          thirdLabel: verse.tafsirThirdSource || "Tazkirul Quran",
        },
      }));
    },
    [tafsirCache]
  );

  const loadSurah = useCallback(
    async (surahId: number, targetVerse?: string) => {
      const requestId = ++loadRequestRef.current;
      setLoading(true);
      setPickerOpen(false);
      setSelectedWord(null);
      setRevealedKeys(new Set());
      setAyahJump("");
      try {
        let data: { surah: SurahDTO; verses: VerseDTO[] } | null = null;
        try {
          const res = await fetch(`/api/surahs/${surahId}`);
          if (res.ok) data = await res.json();
        } catch {
          // try offline
        }
        if (requestId !== loadRequestRef.current) return;
        if (!data) {
          const pack = await getOfflineSurahPack(surahId);
          if (requestId !== loadRequestRef.current) return;
          if (pack) {
            data = { surah: pack.surah, verses: pack.verses };
            showToast(`Loaded ${pack.surah.nameTranslit} offline`, "gold");
          }
        }
        if (!data) {
          showToast("Surah unavailable offline — download it when connected");
          return;
        }
        setSurah(data.surah);
        setVerses(data.verses);
        setMode("study");
        setPageJumpVal(String(data.surah.pageStart));
        updatePreferences({ readingMode: "study" });

        const targetIdx = targetVerse
          ? data.verses.findIndex((x) => x.verseKey === targetVerse)
          : 0;
        setVisibleCount(
          Math.min(data.verses.length, Math.max(VERSES_CHUNK, (targetIdx >= 0 ? targetIdx : 0) + 20))
        );
        const firstKey = targetVerse ?? data.verses[0]?.verseKey;
        if (firstKey) {
          const v = data.verses.find((x) => x.verseKey === firstKey) ?? data.verses[0];
          if (v) persistPin(v.verseKey, data.surah.id, v.pageNumber);
        }
        replaceReaderUrl(
          `/reader?surah=${surahId}${targetVerse ? `&verse=${targetVerse}` : ""}`
        );
        if (targetVerse) {
          window.setTimeout(() => {
            document.getElementById(`verse-${targetVerse}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
          }, 120);
        } else {
          window.scrollTo({ top: 0, behavior: "smooth" });
        }
      } finally {
        if (requestId === loadRequestRef.current) setLoading(false);
      }
    },
    [persistPin, showToast, updatePreferences]
  );

  const loadPage = useCallback(
    async (pageNum: number, opts?: { silent?: boolean; preferSurahId?: number }) => {
      const clamped = Math.min(604, Math.max(1, pageNum));
      const requestId = ++loadRequestRef.current;
      setLoading(!opts?.silent);
      setPickerOpen(false);
      setSelectedWord(null);
      setRevealedKeys(new Set());
      try {
        let data: PageBundle | null = null;
        try {
          const res = await fetch(`/api/pages/${clamped}`);
          if (res.ok) data = await res.json();
        } catch {
          // Offline Mushaf fallback from IndexedDB (Fix #5!)
        }
        if (requestId !== loadRequestRef.current) return;
        if (!data) {
          data = await getOfflineMushafPage(clamped);
          if (requestId !== loadRequestRef.current) return;
          if (data) showToast(`Page ${clamped} loaded from offline storage`, "gold");
        }
        if (!data) {
          showToast(`Page ${clamped} unavailable offline`);
          return;
        }
        const idsOnPage = data.surahs.map((s) => s.id);
        const wanted = opts?.preferSurahId ?? surah.id;
        const pageSid = idsOnPage.includes(wanted) ? wanted : idsOnPage[0] ?? surah.id;
        let nextSurahData: { surah: SurahDTO; verses: VerseDTO[] } | null = null;
        if (pageSid !== surah.id) {
          try {
            const sr = await fetch(`/api/surahs/${pageSid}`);
            if (sr.ok) nextSurahData = (await sr.json()) as { surah: SurahDTO; verses: VerseDTO[] };
          } catch {
            // offline
          }
          if (requestId !== loadRequestRef.current) return;
          if (!nextSurahData) {
            const pack = await getOfflineSurahPack(pageSid);
            if (requestId !== loadRequestRef.current) return;
            if (pack) nextSurahData = { surah: pack.surah, verses: pack.verses };
          }
        }
        if (requestId !== loadRequestRef.current) return;
        setPageBundle(data);
        setPageJumpVal(String(clamped));
        if (nextSurahData) {
          setSurah(nextSurahData.surah);
          setVerses(nextSurahData.verses);
        }
        setMode("mushaf");
        updatePreferences({ readingMode: "mushaf" });
        const first = data.verses.find((v) => v.surahId === pageSid) ?? data.verses[0];
        if (first) persistPin(first.verseKey, first.surahId, clamped);
        replaceReaderUrl(`/reader?surah=${pageSid}&mode=mushaf&page=${clamped}`);
        if (!opts?.silent) window.scrollTo({ top: 0, behavior: "smooth" });
      } finally {
        if (requestId === loadRequestRef.current) setLoading(false);
      }
    },
    [persistPin, showToast, surah.id, updatePreferences]
  );

  // Auto-turn Mushaf page while GlobalAudio recites across page boundaries
  useEffect(() => {
    if (mode !== "mushaf" || !audio.activeVerseKey || audio.phase !== "playing") return;
    if (!pageBundle) return;
    const onPage =
      pageBundle.verses.some((v) => v.verseKey === audio.activeVerseKey) ||
      (companionPage?.verses.some((v) => v.verseKey === audio.activeVerseKey) ?? false);
    if (!onPage) {
      const target = verses.find((v) => v.verseKey === audio.activeVerseKey);
      if (target) {
        const id = window.setTimeout(() => {
          void loadPage(target.pageNumber, { silent: true, preferSurahId: target.surahId });
        }, 0);
        return () => window.clearTimeout(id);
      }
    }
  }, [audio.activeVerseKey, audio.phase, companionPage, loadPage, mode, pageBundle, verses]);

  // Listen to auto-next Surah advances from GlobalAudioProvider
  useEffect(() => {
    audio.onSurahChangeCallback((nextId) => {
      if (mode === "study") {
        void loadSurah(nextId);
      } else {
        const ns = allSurahs.find((s) => s.id === nextId);
        if (ns) void loadPage(ns.pageStart, { preferSurahId: nextId });
      }
    });
    return () => audio.onSurahChangeCallback(null);
  }, [allSurahs, audio, loadPage, loadSurah, mode]);

  const switchMode = async (next: ReadingMode) => {
    if (next === mode && !modeSwitchRef.current) return;
    const live = audio.activeVerseKey && audio.phase !== "idle" ? audio.activeVerseKey : null;
    if (next === "mushaf") {
      if (modeSwitchRef.current === "mushaf") return;
      modeSwitchRef.current = "mushaf";
      const anchor =
        verses.find((v) => v.verseKey === (live ?? pinnedVerseKey)) ?? verses[0];
      try {
        await loadPage(anchor?.pageNumber ?? surah.pageStart, { preferSurahId: surah.id });
      } finally {
        if (modeSwitchRef.current === "mushaf") modeSwitchRef.current = null;
      }
      return;
    }

    if (modeSwitchRef.current === "study") return;
    modeSwitchRef.current = "study";
    ++loadRequestRef.current;
    setLoading(false);
    const onPage = pageBundle?.verses ?? [];
    const anchorKey =
      live ??
      (onPage.find((v) => v.surahId === surah.id) ?? onPage[0])?.verseKey ??
      pinnedVerseKey;
    const idx = anchorKey ? verses.findIndex((v) => v.verseKey === anchorKey) : -1;
    if (idx >= 0) setVisibleCount((c) => Math.max(c, Math.min(verses.length, idx + 15)));
    setMode("study");
    updatePreferences({ readingMode: "study" });
    replaceReaderUrl(`/reader?surah=${surah.id}${anchorKey ? `&verse=${anchorKey}` : ""}`);
    if (idx >= 0 && anchorKey) {
      window.setTimeout(() => {
        document.getElementById(`verse-${anchorKey}`)?.scrollIntoView({ behavior: "auto", block: "center" });
      }, 80);
    }
    modeSwitchRef.current = null;
  };

  // Multi-Surah Mushaf fix: pass clicked verse's ACTUAL Surah ID & metadata (Fix #2!)
  const handlePlayVerse = async (verse: VerseDTO) => {
    const targetSurah = allSurahs.find((s) => s.id === verse.surahId);
    let targetVerses: MinimalVerse[] | undefined =
      verse.surahId === surah.id ? toMinimal(verses) : undefined;
    if (!targetVerses) {
      const res = await fetch(`/api/surahs/${verse.surahId}`).catch(() => null);
      if (res?.ok) {
        const d = (await res.json()) as { verses: VerseDTO[] };
        targetVerses = toMinimal(d.verses);
      }
    }
    audio.playVerse({
      surahId: verse.surahId,
      verseKey: verse.verseKey,
      surahName: targetSurah?.nameTranslit ?? surah.nameTranslit,
      totalVerses: targetSurah?.totalVerses ?? surah.totalVerses,
      verses: targetVerses,
    });
  };

  const handleWordClick = async (word: VerseWordDTO, verse: VerseDTO) => {
    audio.setDockExpanded(false);
    setSelectedWord({ word, verse, audioStatus: "playing" });
    const status = await playWordPronunciation(word.audioUrl, word.textUthmani);
    setSelectedWord((cur) =>
      cur && cur.word.id === word.id ? { ...cur, audioStatus: status } : cur
    );
  };

  const handleSaveRoot = async (word: VerseWordDTO) => {
    if (!word.rootArabic) return;
    const res = await fetch("/api/vocab", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        rootArabic: word.rootArabic,
        rootLatin: word.rootLatin ?? "",
        rootMeaning: word.rootMeaning ?? word.meaningEn,
        rootFrequency: word.rootFrequency ?? 1,
        sampleWordUthmani: word.textUthmani,
        sampleTranslit: word.transliteration,
        sampleMeaningEn: word.meaningEn,
        sourceVerseKey: word.verseKey,
      }),
    });
    if (res.ok) {
      setSavedRoots((prev) => new Set(prev).add(word.rootArabic!));
      showToast(`Saved root ${word.rootArabic} to Vocabulary Deck`, "success");
    }
  };

  const handleToggleMistake = async (word: VerseWordDTO, severity: "amber" | "red") => {
    const key = `${word.verseKey}:${word.position}`;
    const res = await fetch("/api/mistakes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        verseKey: word.verseKey,
        wordPosition: word.position,
        wordText: word.textUthmani,
        severity,
        toggle: true,
      }),
    });
    if (res.ok) {
      const d = (await res.json()) as { flagged: boolean; markers: MistakeMarkerDTO[] };
      setMistakeMap(new Map(d.markers.map((m) => [`${m.verseKey}:${m.wordPosition}`, m])));
      showToast(d.flagged ? `Flagged word (${severity})` : "Cleared stumble marker", d.flagged ? "gold" : "neutral");
    } else {
      void key;
    }
  };

  const handleSaveNote = async (verseKey: string, text: string): Promise<boolean> => {
    try {
      const res = await fetch("/api/notes", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ verseKey, note: text }),
      });
      if (!res.ok) throw new Error("Unable to save note");
      setNoteMap((prev) => {
        const next = new Map(prev);
        if (text.trim()) next.set(verseKey, text.trim()); else next.delete(verseKey);
        return next;
      });
      showToast(text.trim() ? "Private note saved" : "Note cleared", "success");
      return true;
    } catch {
      showToast("Couldn't save your note. Check your connection and try again.", "gold");
      return false;
    }
  };

  const handleToggleBookmark = async (verseKey: string) => {
    const currently = bookmarkedKeys.has(verseKey);
    try {
      const res = await fetch("/api/bookmarks", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ verseKey, toggle: true }),
      });
      if (!res.ok) throw new Error("Unable to save bookmark");
      setBookmarkedKeys((prev) => {
        const next = new Set(prev);
        if (currently) next.delete(verseKey); else next.add(verseKey);
        return next;
      });
      showToast(currently ? `Removed bookmark ${verseKey}` : `Bookmarked ${verseKey}`, currently ? "neutral" : "success");
    } catch {
      showToast("Couldn't save bookmark. Check your connection and try again.", "gold");
    }
  };

  const handleToggleRibbon = (page: number, verseKey: string) => {
    updatePreferences({ ribbonPage: page, ribbonVerseKey: verseKey });
    showToast(`Silk ribbon moved to Page ${page}`, "gold");
  };

  const handleDownloadCurrent = async () => {
    setDownloadingPack(true);
    try {
      const pack = await downloadSurahPack(surah.id, {
        includeAudio: true,
        includeVerseAudio: true,
        reciter: preferences.reciter,
      });
      setOfflineIds((prev) => new Set(prev).add(surah.id));
      const sizeLabel =
        pack.sizeKb >= 1024 ? `${(pack.sizeKb / 1024).toFixed(1)} MB` : `${pack.sizeKb} KB`;
      showToast(`${surah.nameTranslit} saved offline (${sizeLabel})`, "success");
    } catch {
      showToast("Could not download pack right now");
    } finally {
      setDownloadingPack(false);
    }
  };

  const copyVerse = async (v: VerseDTO) => {
    const txt = `${v.textUthmani}\n\n"${v.translationEn}"\n— Quran ${v.verseKey} (${surah.nameTranslit})`;
    try {
      await navigator.clipboard.writeText(txt);
      showToast(`Copied ${v.verseKey}`, "success");
    } catch {
      showToast("Copy unavailable");
    }
  };

  const toggleReveal = (key: string) => {
    setRevealedKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const filteredSurahs = useMemo(() => {
    const q = pickerFilter.trim().toLowerCase();
    if (!q) return allSurahs;
    const qc = q.replace(/[\s\-_'"`’]/g, "");
    return allSurahs.filter(
      (s) =>
        String(s.id) === q ||
        s.nameTranslit.toLowerCase().includes(q) ||
        s.nameTranslit.toLowerCase().replace(/[\s\-_'"`’]/g, "").includes(qc) ||
        s.nameEnglish.toLowerCase().includes(q) ||
        s.nameArabic.includes(q)
    );
  }, [allSurahs, pickerFilter]);

  const primaryTransMap = transCache[`${preferences.translationEdition}:${surah.id}`];
  const secondaryTransMap = preferences.secondTranslationEdition
    ? transCache[`${preferences.secondTranslationEdition}:${surah.id}`]
    : undefined;
  const primaryTransMeta = TRANSLATION_EDITIONS.find((e) => e.id === preferences.translationEdition);
  const secondaryTransMeta = TRANSLATION_EDITIONS.find((e) => e.id === preferences.secondTranslationEdition);

  const activeHotspot = selectedWord
    ? selectedWord.verse.tajweedHotspots.find((h) => h.wordIndex === selectedWord.word.position)
    : undefined;

  const prevSurah = surah.id > 1 ? allSurahs.find((s) => s.id === surah.id - 1) : null;
  const nextSurah = surah.id < 114 ? allSurahs.find((s) => s.id === surah.id + 1) : null;
  // Swipe between surahs on touch screens (horizontal, deliberate swipes only)
  useEffect(() => {
    let x0 = 0, y0 = 0;
    const down = (e: TouchEvent) => { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; };
    const up = (e: TouchEvent) => {
      const dx = e.changedTouches[0].clientX - x0;
      const dy = e.changedTouches[0].clientY - y0;
      if (Math.abs(dx) < 90 || Math.abs(dx) < Math.abs(dy) * 2) return;
      const t = e.target as HTMLElement | null;
      if (t?.closest("input,textarea,[role=dialog],.no-swipe")) return;
      const target = dx < 0 ? nextSurah : prevSurah; // RTL reading: swipe left = forward
      if (!target) return;
      if (mode === "mushaf") {
        void loadPage(target.pageStart, { preferSurahId: target.id });
      } else {
        void loadSurah(target.id);
      }
    };
    window.addEventListener("touchstart", down, { passive: true });
    window.addEventListener("touchend", up, { passive: true });
    return () => { window.removeEventListener("touchstart", down); window.removeEventListener("touchend", up); };
  }, [loadPage, loadSurah, mode, nextSurah, prevSurah]);

  useEffect(() => {
    const root = document.documentElement;
    if (mode === "mushaf") root.dataset.mushaf = "1";
    else delete root.dataset.mushaf;
    return () => { delete root.dataset.mushaf; };
  }, [mode]);

  return (
    <div className="reader-root min-h-screen">
      {/* Sticky Reader Sub-Toolbar (auto-hides on mobile scroll down — Fix #22!) */}
      {!focusMode && (
        <div
          className={`no-print sticky top-14 md:top-0 z-30 reader-bar transition-transform duration-200 ${
            toolbarHidden ? "-translate-y-32 pointer-events-none" : "translate-y-0"
          }`}
        >
          <div className="reader-progress" aria-hidden="true" />
          <div className="max-w-5xl mx-auto px-3 sm:px-6 py-1.5 sm:py-2 flex flex-row sm:grid sm:grid-cols-[1fr_auto_1fr] items-center gap-1.5 sm:gap-2">
            {/* Left: Surah Picker + Info button */}
            <div className="flex min-w-0 flex-1 items-center justify-between sm:flex-none sm:justify-start gap-1.5">
              <div className="flex items-center gap-1 min-w-0">
                <button
                  type="button"
                  onClick={() => {
                    setPickerOpen(true);
                    setSettingsOpen(false);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-surface border border-line hover:border-accent/50 text-xs sm:text-[13px] font-semibold text-ink whitespace-nowrap min-w-0"
                >
                  <span className="text-accent font-mono text-xs shrink-0">{surah.id}</span>
                  <span className="truncate">{surah.nameTranslit}</span>
                  {mode === "mushaf" && pageBundle && (
                    <span className="text-[11px] font-normal text-ink-muted shrink-0">
                      · p.{pageBundle.pageNumber}
                    </span>
                  )}
                  <ChevronDown className="w-3.5 h-3.5 text-ink-muted shrink-0" />
                </button>
                <button
                  type="button"
                  onClick={() => setInfoModalOpen(true)}
                  className="p-1.5 rounded-full bg-surface border border-line text-ink-muted hover:text-accent shrink-0"
                  title="Surah overview & context"
                  aria-label="Surah overview"
                >
                  <Info className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Mobile mode toggle */}
              <div className="sm:hidden inline-flex items-center bg-wash p-0.5 rounded-full border border-line shrink-0">
                <button
                  type="button"
                  onClick={() => switchMode("study")}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-semibold ${
                    mode === "study" ? "bg-surface text-accent shadow-2xs" : "text-ink-muted"
                  }`}
                >
                  Study
                </button>
                <button
                  type="button"
                  onClick={() => switchMode("mushaf")}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-semibold ${
                    mode === "mushaf" ? "bg-surface text-accent shadow-2xs" : "text-ink-muted"
                  }`}
                >
                  Mushaf
                </button>
              </div>
            </div>

            {/* Center: Study Flow | Mushaf 15L */}
            <div className="hidden sm:inline-flex items-center justify-center bg-wash p-0.5 rounded-full border border-line">
              <button
                type="button"
                onClick={() => switchMode("study")}
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold whitespace-nowrap ${
                  mode === "study" ? "bg-surface text-accent shadow-2xs" : "text-ink-muted hover:text-ink"
                }`}
              >
                <AlignJustify className="w-3.5 h-3.5" /> Study Flow
              </button>
              <button
                type="button"
                onClick={() => switchMode("mushaf")}
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold whitespace-nowrap ${
                  mode === "mushaf" ? "bg-surface text-accent shadow-2xs" : "text-ink-muted hover:text-ink"
                }`}
              >
                <BookOpen className="w-3.5 h-3.5" /> Mushaf 15L
              </button>
            </div>

            <div className="flex shrink-0 items-center justify-end gap-1.5">
              <Link href="/read" className="hidden sm:inline-flex min-h-9 shrink-0 items-center gap-1 rounded-full border border-line bg-surface px-2.5 text-xs font-semibold text-ink-muted transition hover:border-accent/45 hover:text-accent" aria-label="Back to Read" title="Back to Read">
                <ChevronLeft className="h-4 w-4 rtl:rotate-180" aria-hidden="true" />
                <span>Read</span>
              </Link>
              <button
                type="button"
                onClick={() => {
                  setSettingsOpen(true);
                  setPickerOpen(false);
                }}
                className="inline-flex min-h-9 min-w-9 items-center justify-center gap-1.5 rounded-full border border-line bg-surface px-0 sm:px-3 text-xs font-semibold text-ink-soft hover:border-accent/50 hover:text-accent"
                aria-label="Reading settings"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Reading settings</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setPickerOpen(false);
                  setSettingsOpen(false);
                  setFocusMode(true);
                }}
                title="Focus Mode (F)"
                aria-label="Enter focus mode"
                className="hidden sm:inline-flex items-center justify-center w-8 h-8 rounded-full bg-surface border border-line text-ink-muted hover:text-ink"
              >
                <Maximize2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {blurMode !== "off" && (
            <div className="border-t border-gold-line/50 bg-gold-soft/70 px-4 py-1.5">
              <div className="max-w-5xl mx-auto flex items-center justify-between text-[11px] text-ink">
                <span>
                  <strong className="text-gold">
                    Self-Test ({BLUR_MODES.find((b) => b.id === blurMode)?.label}):
                  </strong>{" "}
                  Tap any blurred item to peek.
                </span>
                <div className="flex items-center gap-3">
                  <button type="button" onClick={() => setReciteOpen(true)} className="font-semibold text-accent hover:underline">
                    Recite to unlock
                  </button>
                  <button
                    type="button"
                    onClick={() => setRevealedKeys(new Set())}
                    className="font-semibold text-gold hover:underline"
                  >
                    Re-mask
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Smart Auto-Scroll Recovery Pill (Fix #17) */}
      {!focusMode && audio.phase === "playing" && audio.userScrolledAway && audio.activeVerseKey && (
        <button
          type="button"
          onClick={audio.resumeAutoScroll}
          className="no-print fixed bottom-36 md:bottom-28 left-1/2 -translate-x-1/2 z-40 inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-accent text-accent-ink text-xs font-semibold dock-shadow hover:bg-accent-hover transition-all"
        >
          <ArrowDown className="w-3.5 h-3.5" />
          Jump to playing {audio.activeVerseKey}
        </button>
      )}

      {/* === LEFT DRAWER: NAVIGATE 114 SURAHS / 30 JUZ / 604 PAGES === */}
      {pickerOpen && !focusMode && (
        <div
          className="responsive-drawer-viewport fixed inset-0 z-50 flex justify-start bg-black/45 backdrop-blur-[1px]"
          onClick={() => setPickerOpen(false)}
        >
          <div
            className="responsive-drawer-panel w-full max-w-sm h-full bg-surface-elevated border-r border-line dock-shadow flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3.5 border-b border-line flex items-center justify-between">
              <div>
                <h2 className="font-serif text-lg font-semibold text-ink">Navigate Quran</h2>
                <p className="text-[11px] text-ink-muted">114 Surahs · 30 Juz · 604 Pages</p>
              </div>
              <button type="button" onClick={() => setPickerOpen(false)} className="p-1.5 rounded-full hover:bg-wash text-ink-muted">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-3 border-b border-line space-y-2.5 bg-canvas/60">
              <div className="grid grid-cols-3 bg-wash p-1 rounded-xl border border-line">
                {([["surah", "Surah (114)"], ["juz", "Juz (30)"], ["page", "Page (604)"]] as const).map(([t, label]) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setPickerTab(t)}
                    className={`py-1.5 rounded-lg text-[11px] font-semibold ${
                      pickerTab === t ? "bg-surface text-accent shadow-2xs" : "text-ink-muted"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              {pickerTab === "surah" && (
                <input
                  type="text"
                  value={pickerFilter}
                  onChange={(e) => setPickerFilter(e.target.value)}
                  placeholder="Search Surah name or #…"
                  className="w-full px-3 py-2 rounded-xl border border-line bg-surface text-xs text-ink"
                />
              )}
              {pickerTab === "page" && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const n = Number(pageJumpVal);
                    if (n >= 1 && n <= 604) void loadPage(n);
                  }}
                  className="flex gap-2"
                >
                  <input
                    type="number"
                    min={1}
                    max={604}
                    value={pageJumpVal}
                    onChange={(e) => setPageJumpVal(e.target.value)}
                    className="flex-1 px-3 py-2 rounded-xl border border-line bg-surface text-xs font-mono text-ink"
                  />
                  <button type="submit" className="px-4 py-2 rounded-xl bg-accent text-accent-ink text-xs font-semibold">
                    Go
                  </button>
                </form>
              )}
              {preferences.ribbonPage > 0 && (
                <button
                  type="button"
                  onClick={() => void loadPage(preferences.ribbonPage)}
                  className="w-full flex items-center justify-between px-3 py-2 rounded-xl bg-rose-500/10 border border-rose-500/25 text-xs text-rose-700 dark:text-rose-300 font-medium"
                >
                  <span className="inline-flex items-center gap-1.5">
                    <Bookmark className="w-3.5 h-3.5" fill="currentColor" />
                    Jump to Silk Ribbon
                  </span>
                  <span className="font-mono">Page {preferences.ribbonPage}</span>
                </button>
              )}
            </div>
            <div className="flex-1 overflow-y-auto p-2.5 space-y-1">
              {pickerTab === "surah" &&
                filteredSurahs.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => void loadSurah(s.id)}
                    className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-left ${
                      s.id === surah.id ? "bg-accent-soft text-accent" : "hover:bg-wash text-ink"
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="w-7 h-7 rounded-lg bg-surface border border-line text-[11px] font-mono font-semibold flex items-center justify-center shrink-0">
                        {s.id}
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs font-semibold truncate flex items-center gap-1.5">
                          {s.nameTranslit}
                          {offlineIds.has(s.id) && <span className="w-1.5 h-1.5 rounded-full bg-accent" title="Saved offline" />}
                        </p>
                        <p className="text-[10px] text-ink-muted truncate">{s.nameEnglish} · {s.totalVerses} ayahs</p>
                      </div>
                    </div>
                    <span className="arabic-display leading-none text-lg ml-2 shrink-0">{s.nameArabic}</span>
                  </button>
                ))}
              {pickerTab === "juz" &&
                JUZ_META.map((j) => (
                  <button
                    key={j.juz}
                    type="button"
                    onClick={() => void loadSurah(j.startSurah, j.startKey)}
                    className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl hover:bg-wash text-left"
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="w-7 h-7 rounded-lg bg-accent-soft text-accent text-[11px] font-mono font-semibold flex items-center justify-center">{j.juz}</span>
                      <div>
                        <p className="text-xs font-semibold text-ink">Juz {j.juz} · {j.name}</p>
                        <p className="text-[10px] text-ink-muted">{j.startKey} · p.{j.startPage}–{j.endPage}</p>
                      </div>
                    </div>
                    <span className="arabic-display leading-none text-base text-gold">{j.arabic}</span>
                  </button>
                ))}
              {pickerTab === "page" &&
                availablePages
                  .filter((p) => {
                    const n = Number(pageJumpVal);
                    return !n || (p.pageNumber >= Math.max(1, n - 5) && p.pageNumber <= Math.min(604, n + 25));
                  })
                  .slice(0, 50)
                  .map((p) => (
                    <button
                      key={p.pageNumber}
                      type="button"
                      onClick={() => void loadPage(p.pageNumber)}
                      className="w-full flex items-center justify-between px-3 py-2 rounded-xl hover:bg-wash text-left"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-ink">Page {p.pageNumber}</p>
                        <p className="text-[10px] text-ink-muted truncate">{p.surahNames.join(" · ")} · Juz {p.juz}</p>
                      </div>
                      <span className="text-[11px] text-ink-muted font-mono ml-2">{p.firstVerseKey}</span>
                    </button>
                  ))}
            </div>
          </div>
        </div>
      )}

      <ReadingSettingsSheet
        open={settingsOpen && !focusMode}
        onClose={() => setSettingsOpen(false)}
        blurMode={blurMode}
        onBlurModeChange={(mode) => {
          setBlurMode(mode);
          setRevealedKeys(new Set());
        }}
        autoScrollRead={autoScrollRead}
        onToggleAutoScroll={() => setAutoScrollRead((value) => !value)}
        autoScrollSpeed={autoScrollSpeed}
        onAutoScrollSpeedChange={setAutoScrollSpeed}
      />

      {/* === MAIN CANVAS (ph-scope isolates behind-text highlight z-index!) === */}
      <div
        ref={canvasRef}
        className={`ph-scope mx-auto px-4 sm:px-6 ${
          mode === "mushaf" ? "max-w-none" : "max-w-4xl 2xl:max-w-6xl"
        } ${focusMode ? "py-12" : "pt-6 pb-8"}`}
      >
        <PlayheadOverlay
          containerRef={canvasRef}
          layoutKey={`${mode}-${pageBundle?.pageNumber ?? 0}-${surah.id}-${spreadActive}-${preferences.arabicScale}-${preferences.fitPageMode}`}
        />

        {loading ? (
          <div className="py-32 flex flex-col items-center justify-center gap-3 text-ink-muted">
            <Loader2 className="w-6 h-6 animate-spin text-accent" />
            <p className="text-sm">Opening passage…</p>
          </div>
        ) : mode === "mushaf" && pageBundle ? (
          <MushafPageView
            key={`${pageBundle.pageNumber}-${spreadActive}`}
            pageNumber={pageBundle.pageNumber}
            juz={pageBundle.juz}
            pageSurahs={pageBundle.surahs}
            verses={pageBundle.verses}
            prevPage={pageBundle.prevPage}
            nextPage={pageBundle.nextPage}
            onChangePage={(p) => void loadPage(p)}
            script={preferences.script}
            qiraat={preferences.qiraat}
            arabicScale={preferences.arabicScale}
            tajweedMode={tajweedMode}
            blurMode={blurMode}
            revealedKeys={revealedKeys}
            onToggleReveal={toggleReveal}
            activeVerseKey={audio.activeVerseKey}
            selectedWordId={selectedWord?.word.id ?? null}
            bookmarkedKeys={bookmarkedKeys}
            ribbonPage={preferences.ribbonPage}
            onToggleRibbon={handleToggleRibbon}
            mistakeMap={mistakeMap}
            noteMap={noteMap}
            onSaveNote={handleSaveNote}
            focusMode={focusMode}
            rtlPages={preferences.rtlPages}
            fitPageMode={preferences.fitPageMode}
            spreadCompanion={spreadActive ? companionPage : null}
            tafsirCache={tafsirCache}
            onEnsureTafsir={ensureTafsir}
            onWordClick={handleWordClick}
            onPlayVerse={handlePlayVerse}
            onPlaySurah={(sid) => {
              const s = allSurahs.find((x) => x.id === sid) ?? surah;
              void audio.playFullSurah({
                surahId: s.id,
                surahName: s.nameTranslit,
                totalVerses: s.totalVerses,
                verses: s.id === surah.id ? toMinimal(verses) : undefined,
              });
            }}
            onOpenMutashabihat={(items) => setMutModal(items)}
            onToggleBookmark={handleToggleBookmark}
            onAddToThread={(vk) => setThreadVerseKey(vk)}
          />
        ) : (
          /* === STUDY FLOW MODE === */
          <div className="space-y-6">
            <div className="reader-hero relative z-[2] p-5 sm:p-7 space-y-4">
              <SurahOrnamentBanner
                nameArabic={surah.nameArabic}
                nameTranslit={surah.nameTranslit}
                revelationPlace={surah.revelationPlace}
                totalVerses={surah.totalVerses}
              />

              {!focusMode && (
                <>
                  <div className="text-center space-y-1">
                    <h1 className="font-serif text-xl sm:text-2xl font-semibold text-ink">
                      {surah.id}. Surah {surah.nameTranslit}{" "}
                      <span className="text-ink-muted font-normal italic">({surah.nameEnglish})</span>
                    </h1>
                    <p className="text-xs text-ink-muted">
                      {surah.revelationPlace} · {surah.totalVerses} verses · Juz {surah.juzStart} ·{" "}
                      {preferences.qiraat === "warsh" ? "Warsh 'an Nafi'" : "Hafs 'an 'Asim"}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() =>
                        void audio.playFullSurah({
                          surahId: surah.id,
                          surahName: surah.nameTranslit,
                          totalVerses: surah.totalVerses,
                          verses: toMinimal(verses),
                        })
                      }
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-accent hover:bg-accent-hover text-accent-ink text-xs sm:text-sm font-semibold shadow-xs"
                    >
                      <Headphones className="w-4 h-4" /> Listen to Full Surah
                    </button>

                    {/* Ayah Jump with visible Go button for mobile (Fix #25!) */}
                    {surah.totalVerses > 12 && (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          const n = Number(ayahJump);
                          if (n >= 1 && n <= surah.totalVerses) {
                            scrollToVerse(`${surah.id}:${n}`);
                          }
                        }}
                        className="inline-flex items-center gap-1 rounded-full border border-line bg-canvas pl-3 pr-1 py-0.5"
                      >
                        <input
                          type="number"
                          min={1}
                          max={surah.totalVerses}
                          value={ayahJump}
                          onChange={(e) => setAyahJump(e.target.value)}
                          placeholder={`1–${surah.totalVerses}`}
                          aria-label="Jump to ayah"
                          className="w-16 bg-transparent text-xs text-ink focus:outline-none"
                        />
                        <button
                          type="submit"
                          className="px-2.5 py-1 rounded-full bg-surface border border-line text-[11px] font-semibold text-accent hover:bg-accent-soft"
                        >
                          Go
                        </button>
                      </form>
                    )}

                    <button
                      type="button"
                      disabled={downloadingPack}
                      onClick={() => void handleDownloadCurrent()}
                      className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-full text-xs font-medium border ${
                        offlineIds.has(surah.id)
                          ? "bg-accent-soft text-accent border-accent/30"
                          : "bg-surface text-ink-soft border-line hover:border-accent"
                      }`}
                    >
                      {downloadingPack ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : offlineIds.has(surah.id) ? (
                        <Check className="w-3.5 h-3.5" />
                      ) : (
                        <Download className="w-3.5 h-3.5" />
                      )}
                      {offlineIds.has(surah.id) ? "Saved offline" : "Save offline"}
                    </button>
                  </div>
                </>
              )}
            </div>

            {surah.id !== 1 && surah.id !== 9 && (
              <p dir="rtl" className={`${arClass} ph-text-above text-center text-2xl sm:text-3xl text-ink py-1`}>
                بِسْمِ ٱللَّهِ ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ
              </p>
            )}

            <div className="space-y-3">
              {visibleVerses.map((verse, vIdx) => {
                const isActive = audio.activeVerseKey === verse.verseKey;
                const isPinned = pinnedVerseKey === verse.verseKey;
                const isBookmarked = bookmarkedKeys.has(verse.verseKey);
                const isTafsirOpen = Boolean(openTafsir[verse.verseKey]);
                const isNoteOpen = Boolean(openNotes[verse.verseKey]);
                const hasNote = noteMap.has(verse.verseKey);
                const scholar = tafsirScholar[verse.verseKey] ?? preferences.tafsirScholar ?? "ibnKathir";
                const cachedTafsir = tafsirCache[verse.verseKey];
                const verseRevealKey = `v:${verse.verseKey}`;
                const isVerseMasked =
                  blurMode === "verses" && vIdx > 0 && !revealedKeys.has(verseRevealKey);

                const tjMap =
                  tajweedMode !== "off" && preferences.qiraat === "hafs" && verse.tajweedText
                    ? mapTajweedToWordIndex(verse.tajweedText, verse.words.length)
                    : null;

                const counterpartKey =
                  verse.mutashabihat[0]?.sourceVerseKey === verse.verseKey
                    ? verse.mutashabihat[0]?.targetVerseKey
                    : verse.mutashabihat[0]?.sourceVerseKey;

                const primaryText = primaryTransMap?.[verse.verseKey] ?? verse.translationEn;
                const secondaryText = secondaryTransMap?.[verse.verseKey];

                return (
                  <article
                    key={verse.verseKey}
                    id={`verse-${verse.verseKey}`}
                    data-verse-key={verse.verseKey}
                    data-page={verse.pageNumber}
                    className={`reader-verse p-4 sm:p-6 transition-colors ${
                      isActive
                        ? "is-active verse-card-active"
                        : "verse-card-surface"
                    }`}
                  >
                    {!focusMode && (
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-3.5 ph-text-above">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`text-xs font-mono font-semibold px-2.5 py-0.5 rounded-full ${
                              isActive ? "bg-accent text-accent-ink" : "bg-wash text-ink-soft"
                            }`}
                          >
                            {verse.verseKey}
                          </span>
                          <span className="text-[11px] text-ink-muted">
                            p.{verse.pageNumber} · Juz {verse.juz}
                          </span>
                          {verse.sajdah && (
                            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-accent-soft text-accent">
                              ۩ Sajdah ({verse.sajdah})
                            </span>
                          )}
                          {isPinned && (
                            <span className="inline-flex items-center gap-1 text-[10px] font-medium text-accent">
                              <Pin className="w-2.5 h-2.5" /> Pinned
                            </span>
                          )}
                          {verse.mutashabihat.length > 0 && (
                            <button
                              type="button"
                              onClick={() => setMutModal(verse.mutashabihat)}
                              className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-gold-soft text-gold border border-gold-line/70 hover:bg-gold hover:text-white transition-colors"
                            >
                              <GitCompare className="w-3 h-3" /> Similar to {counterpartKey}
                            </button>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-0.5 sm:gap-1">
                          <button
                            type="button"
                            onClick={() => void handlePlayVerse(verse)}
                            className="tap-target p-2 rounded-lg text-ink-muted hover:text-accent hover:bg-accent-soft/60"
                            title={`Play ${verse.verseKey}`} aria-label={`Play ${verse.verseKey}`}
                          >
                            <Play className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const next = !isTafsirOpen;
                              setOpenTafsir((prev) => ({ ...prev, [verse.verseKey]: next }));
                              if (next) void ensureTafsir(verse);
                            }}
                            className={`inline-flex items-center gap-1 tap-target px-2.5 py-2 rounded-lg text-xs font-medium ${
                              isTafsirOpen ? "bg-accent-soft text-accent" : "text-ink-muted hover:text-ink hover:bg-wash"
                            }`}
                          >
                            <BookOpenText className="w-3.5 h-3.5" />
                            <span className="hidden sm:inline">Tafsir</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setOpenNotes((p) => ({ ...p, [verse.verseKey]: !p[verse.verseKey] }));
                              setNoteDrafts((d) => ({ ...d, [verse.verseKey]: noteMap.get(verse.verseKey) ?? "" }));
                            }}
                            className={`tap-target p-2 rounded-lg ${hasNote ? "text-gold bg-gold-soft/70" : "text-ink-muted hover:text-ink hover:bg-wash"}`}
                            title="Private verse note" aria-label="Private verse note"
                          >
                            <StickyNote className="w-3.5 h-3.5" />
                          </button>
                          {verse.words.some((w) => w.audioUrl) && (
                            <button
                              type="button"
                              onClick={() => void toggleWordSequence(verse)}
                              aria-pressed={wordSeqVerse === verse.verseKey}
                              className={`tap-target p-2 rounded-lg ${wordSeqVerse === verse.verseKey ? "text-accent bg-accent-soft/70" : "text-ink-muted hover:text-ink hover:bg-wash"}`}
                              title={wordSeqVerse === verse.verseKey ? "Stop word-by-word audio" : "Listen word by word"}
                              aria-label={wordSeqVerse === verse.verseKey ? "Stop word-by-word audio" : "Listen word by word"}
                            >
                              {wordSeqVerse === verse.verseKey ? <Pause className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => void copyVerse(verse)}
                            className="tap-target p-2 rounded-lg text-ink-muted hover:text-ink hover:bg-wash"
                            title="Copy verse" aria-label="Copy verse"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              void downloadVerseQuoteCard({
                                verseKey: verse.verseKey,
                                surahName: surah.nameTranslit,
                                arabicText: verse.textUthmani,
                                translationEn: primaryText,
                              })
                            }
                            className="hidden sm:inline-flex tap-target p-2 rounded-lg text-ink-muted hover:text-ink hover:bg-wash"
                            title="Download shareable verse card" aria-label="Download shareable verse card"
                          >
                            <ImageIcon className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setThreadVerseKey(verse.verseKey)}
                            className="tap-target p-2 rounded-lg text-ink-muted hover:text-ink hover:bg-wash"
                            title="Add to Verse Thread" aria-label="Add to Verse Thread"
                          >
                            <Layers className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleToggleBookmark(verse.verseKey)}
                            className={`tap-target p-2 rounded-lg ${
                              isBookmarked ? "text-accent bg-accent-soft/70" : "text-ink-muted hover:text-ink hover:bg-wash"
                            }`}
                            title="Bookmark"
                            aria-label={isBookmarked ? "Remove bookmark" : "Bookmark"}
                            aria-pressed={isBookmarked}
                          >
                            <Bookmark className="w-4 h-4" fill={isBookmarked ? "currentColor" : "none"} />
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Arabic Text: Warsh continuous OR Hafs interactive word-by-word */}
                    {preferences.qiraat === "warsh" && verse.textWarsh ? (
                      <p
                        dir="rtl"
                        className={`reader-ar ${arClass} ph-text-above text-right text-ink ${isVerseMasked ? "hifz-masked" : ""}`}
                        style={{ fontSize: `${Math.round(29 * preferences.arabicScale)}px` }}
                      >
                        {verse.textWarsh} <AyahMedallion number={verse.ayahNumber} verseKey={verse.verseKey} active={isActive} />
                      </p>
                    ) : preferences.showWbw ? (
                      /* Inline Word-by-Word translation cards (Feature #30) */
                      <div dir="rtl" className="reader-ar flex flex-wrap gap-2.5 items-start ph-text-above">
                        {verse.words.map((word) => {
                          const rawWord = preferences.script === "indopak" ? word.textIndopak : word.textUthmani;
                          const mistake = mistakeMap.get(`${verse.verseKey}:${word.position}`);
                          return (
                            <button
                              key={word.id}
                              type="button"
                              data-wk={`${verse.verseKey}:${word.position}`}
                              onClick={() => void handleWordClick(word, verse)}
                              className={`flex flex-col items-center px-2.5 py-2 rounded-xl border border-line/70 bg-canvas/55 hover:border-accent/50 transition-colors ${
                                mistake ? (mistake.severity === "red" ? "word-mistake-red" : "word-mistake-amber") : ""
                              }`}
                            >
                              <span
                                className={`${arClass} !leading-normal text-ink`}
                                style={{ fontSize: `${Math.round(24 * preferences.arabicScale)}px` }}
                              >
                                <TajweedWordText
                                  text={rawWord}
                                  segments={tjMap?.get(word.position)}
                                  mode={tajweedMode}
                                />
                              </span>
                              <span dir="ltr" className="text-[10px] font-medium text-ink-soft mt-1 max-w-[110px] text-center leading-tight">
                                {word.meaningEn}
                              </span>
                              {preferences.showTransliteration && (
                                <span dir="ltr" className="text-[9px] italic text-ink-muted">
                                  {word.transliteration}
                                </span>
                              )}
                            </button>
                          );
                        })}
                        <AyahMedallion number={verse.ayahNumber} verseKey={verse.verseKey} active={isActive} />
                      </div>
                    ) : (
                      <p
                        dir="rtl"
                        onClick={() => {
                          if (isVerseMasked) toggleReveal(verseRevealKey);
                        }}
                        className={`reader-ar ${arClass} ph-text-above text-right text-ink break-words ${
                          isVerseMasked ? "hifz-masked" : "hifz-revealed"
                        }`}
                        style={{ fontSize: `${Math.round(29 * preferences.arabicScale)}px` }}
                      >
                        {verse.words.map((word) => {
                          const isWordSelected = selectedWord?.word.id === word.id;
                          const wordRevealKey = `w:${verse.verseKey}:${word.position}`;
                          const isEndWord = word.position === verse.words.length;
                          const isRandomHidden =
                            blurMode === "random" && ((word.position * 7 + verse.ayahNumber * 13) % 3 === 0);
                          const isWordMasked =
                            (blurMode === "words" && word.position > 1 && !revealedKeys.has(wordRevealKey)) ||
                            (blurMode === "endings" && isEndWord && !revealedKeys.has(wordRevealKey)) ||
                            (isRandomHidden && !revealedKeys.has(wordRevealKey));
                          const isFirstHint =
                            blurMode === "first-letter" && word.position > 1 && !revealedKeys.has(wordRevealKey);
                          const mistake = mistakeMap.get(`${verse.verseKey}:${word.position}`);
                          const rawWord = preferences.script === "indopak" ? word.textIndopak : word.textUthmani;

                          return (
                            <span key={word.id}>
                              <span
                                data-wk={`${verse.verseKey}:${word.position}`}
                                role="button"
                                tabIndex={0}
                                onClick={(e) => {
                                  if (isVerseMasked) return;
                                  e.stopPropagation();
                                  if (isWordMasked || isFirstHint) {
                                    toggleReveal(wordRevealKey);
                                    return;
                                  }
                                  void handleWordClick(word, verse);
                                }}
                                title={`${word.meaningEn}${word.rootArabic ? ` · Root ${word.rootArabic} (${word.rootFrequency}×)` : ""}`}
                                className={`inline whitespace-nowrap px-0.5 rounded-md cursor-pointer focus:outline-none focus-visible:ring-1 focus-visible:ring-accent ${
                                  isWordSelected ? "bg-accent text-accent-ink" : ""
                                } ${
                                  mistake ? (mistake.severity === "red" ? "word-mistake-red" : "word-mistake-amber") : ""
                                } ${isWordMasked ? "hifz-masked" : ""}`}
                              >
                                {isFirstHint ? (
                                  <span>{rawWord.slice(0, 2)}<span className="opacity-25">•••</span></span>
                                ) : (
                                  <TajweedWordText
                                    text={rawWord}
                                    segments={tjMap?.get(word.position)}
                                    mode={tajweedMode}
                                  />
                                )}
                              </span>{" "}
                            </span>
                          );
                        })}
                        <AyahMedallion
                          number={verse.ayahNumber}
                          verseKey={verse.verseKey}
                          active={isActive}
                          hasMutashabihat={verse.mutashabihat.length > 0}
                          onClick={() => {
                            const next = !isTafsirOpen;
                            setOpenTafsir((prev) => ({ ...prev, [verse.verseKey]: next }));
                            if (next) void ensureTafsir(verse);
                          }}
                        />
                      </p>
                    )}

                    {preferences.showTransliteration && !preferences.showWbw && verse.transliteration && (
                      <p className="reader-side mt-2.5 text-xs sm:text-sm italic text-ink-muted leading-relaxed ph-text-above">
                        {verse.transliteration}
                      </p>
                    )}

                    {preferences.showTranslation && (
                      <div className="reader-side mt-3 space-y-2 ph-text-above">
                        <p
                          dir={primaryTransMap?.[verse.verseKey] ? translationDir(primaryTransMeta?.code) : "ltr"}
                          lang={primaryTransMap?.[verse.verseKey] ? primaryTransMeta?.code : "en"}
                          className={`font-serif text-ink-soft leading-relaxed max-w-3xl ${
                            isVerseMasked ? "hifz-masked" : ""
                          }`}
                          style={{ fontSize: `${Math.round(17 * preferences.translationScale)}px` }}
                          onClick={() => isVerseMasked && toggleReveal(verseRevealKey)}
                        >
                          {primaryText}
                          {preferences.secondTranslationEdition && primaryTransMeta && (
                            <span className="ml-2 text-[10px] font-sans uppercase tracking-wider text-ink-muted">
                              ({primaryTransMeta.lang})
                            </span>
                          )}
                        </p>
                        {secondaryText && (
                          <p
                            dir={translationDir(secondaryTransMeta?.code)}
                            lang={secondaryTransMeta?.code}
                            className="text-sm text-ink-muted leading-relaxed max-w-3xl border-l-2 border-gold-line pl-3"
                            style={{ fontSize: `${Math.round(15 * preferences.translationScale)}px` }}
                          >
                            {secondaryText}
                            {secondaryTransMeta && (
                              <span className="ml-2 text-[10px] uppercase tracking-wider text-gold">
                                ({secondaryTransMeta.lang})
                              </span>
                            )}
                          </p>
                        )}
                      </div>
                    )}

                    {/* Private per-verse note */}
                    {(isNoteOpen || hasNote) && (
                      <div className="mt-3 ph-text-above">
                        {isNoteOpen ? (
                          <div className="rounded-xl bg-canvas border border-line p-3 space-y-2">
                            <textarea
                              rows={2}
                              value={noteDrafts[verse.verseKey] ?? ""}
                              onChange={(e) =>
                                setNoteDrafts((d) => ({ ...d, [verse.verseKey]: e.target.value }))
                              }
                              placeholder="Your private reflection on this verse…"
                              className="w-full bg-surface border border-line rounded-lg px-3 py-2 text-xs text-ink"
                            />
                            <div className="flex justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => setOpenNotes((p) => ({ ...p, [verse.verseKey]: false }))}
                                className="text-xs text-ink-muted"
                              >
                                Cancel
                              </button>
                              <button
                                type="button"
                                onClick={async () => {
                                  if (await handleSaveNote(verse.verseKey, noteDrafts[verse.verseKey] ?? "")) {
                                    setOpenNotes((p) => ({ ...p, [verse.verseKey]: false }));
                                  }
                                }}
                                className="text-xs font-semibold px-3 py-1 rounded-lg bg-accent text-accent-ink"
                              >
                                Save note
                              </button>
                            </div>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setOpenNotes((p) => ({ ...p, [verse.verseKey]: true }));
                              setNoteDrafts((d) => ({ ...d, [verse.verseKey]: noteMap.get(verse.verseKey) ?? "" }));
                            }}
                            className="text-left w-full rounded-xl bg-gold-soft/45 border border-gold-line/60 px-3 py-2 text-xs text-ink-soft"
                          >
                            <strong className="text-gold">Your note: </strong>
                            {noteMap.get(verse.verseKey)}
                          </button>
                        )}
                      </div>
                    )}

                    {/* Inline Multi-Tafsir with exact scholar attribution + Read Full */}
                    {isTafsirOpen && (
                      <div className="mt-4 ph-text-above rounded-2xl border border-line bg-canvas p-4 sm:p-5 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="inline-flex flex-wrap items-center gap-1 bg-wash p-1 rounded-full border border-line">
                            {(
                              [
                                ["ibnKathir", "Ibn Kathir"],
                                ["jalalayn", "Al-Jalalayn"],
                                [
                                  "asSadi",
                                  (cachedTafsir && cachedTafsir !== "loading"
                                    ? cachedTafsir.thirdLabel
                                    : verse.tafsirThirdSource) || "Tazkirul Quran",
                                ],
                              ] as const
                            ).map(([key, label]) => (
                              <button
                                key={key}
                                type="button"
                                onClick={() => { setTafsirScholar((p) => ({ ...p, [verse.verseKey]: key })); if (preferences.tafsirScholar !== key) updatePreferences({ tafsirScholar: key }); }}
                                className={`px-3 py-1 rounded-full text-xs font-medium ${
                                  scholar === key ? "bg-accent text-accent-ink" : "text-ink-muted hover:text-ink"
                                }`}
                              >
                                {label}
                              </button>
                            ))}
                          </div>
                          <button
                            type="button"
                            onClick={() => setOpenTafsir((p) => ({ ...p, [verse.verseKey]: false }))}
                            className="text-xs text-ink-muted hover:text-ink"
                          >
                            Close
                          </button>
                        </div>

                        {cachedTafsir === "loading" ? (
                          <div className="py-4 flex items-center gap-2 text-xs text-ink-muted">
                            <Loader2 className="w-4 h-4 animate-spin text-accent" /> Fetching commentary…
                          </div>
                        ) : (
                          <div className="space-y-2">
                            <p className="text-sm text-ink-soft leading-relaxed whitespace-pre-line">
                              {cachedTafsir
                                ? cachedTafsir[scholar]
                                : scholar === "ibnKathir"
                                ? verse.tafsirIbnKathir
                                : scholar === "jalalayn"
                                ? verse.tafsirJalalayn
                                : verse.tafsirAsSadi}
                            </p>
                            {scholar === "ibnKathir" && cachedTafsir && cachedTafsir.ibnKathirTruncated && (
                              <button
                                type="button"
                                onClick={() => void ensureTafsir(verse, true)}
                                className="text-xs font-semibold text-accent hover:underline"
                              >
                                Read full Ibn Kathir commentary →
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    )}
                  </article>
                );
              })}
            </div>

            {visibleCount < verses.length && (
              <div ref={sentinelRef} className="py-6 flex flex-col items-center gap-2">
                <p className="text-xs text-ink-muted">Showing {visibleCount} of {verses.length} verses</p>
                <div className="flex items-center gap-2">
                  <button type="button" onClick={() => setVisibleCount((c) => Math.min(verses.length, c + VERSES_CHUNK))} className="px-4 py-2 rounded-full bg-surface border border-line text-xs font-semibold">
                    Load next {Math.min(VERSES_CHUNK, verses.length - visibleCount)}
                  </button>
                  <button type="button" onClick={() => setVisibleCount(verses.length)} className="px-4 py-2 rounded-full bg-wash text-xs font-medium text-ink-soft">
                    Show all {verses.length}
                  </button>
                </div>
              </div>
            )}

            {!focusMode && (
              <div className="surah-divider" aria-hidden="true"><span className="surah-divider__star" /></div>
            )}
            {!focusMode && (
              <div className="flex items-center justify-between gap-3 pt-4 border-t border-line">
                {prevSurah ? (
                  <button type="button" onClick={() => void loadSurah(prevSurah.id)} className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl border border-line bg-surface hover:border-accent/50 text-left">
                    <ChevronLeft className="w-4 h-4 text-accent shrink-0" />
                    <div>
                      <p className="text-[10px] uppercase tracking-wider text-ink-muted">Previous</p>
                      <p className="text-xs font-semibold text-ink">{prevSurah.id}. {prevSurah.nameTranslit}</p>
                    </div>
                  </button>
                ) : <div />}
                {nextSurah ? (
                  <button type="button" onClick={() => void loadSurah(nextSurah.id)} className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl border border-line bg-surface hover:border-accent/50 text-right">
                    <div>
                      <p className="text-[10px] uppercase tracking-wider text-ink-muted">Next Surah</p>
                      <p className="text-xs font-semibold text-ink">{nextSurah.id}. {nextSurah.nameTranslit}</p>
                    </div>
                    <ChevronRight className="w-4 h-4 text-accent shrink-0" />
                  </button>
                ) : <div />}
              </div>
            )}
          </div>
        )}
      </div>

      {!focusMode && (
        <WordInspectorCard
          word={selectedWord?.word ?? null}
          hotspot={activeHotspot}
          script={preferences.script}
          isSaved={selectedWord?.word.rootArabic ? savedRoots.has(selectedWord.word.rootArabic) : false}
          mistakeSeverity={
            selectedWord
              ? mistakeMap.get(`${selectedWord.word.verseKey}:${selectedWord.word.position}`)?.severity
              : undefined
          }
          audioStatus={selectedWord?.audioStatus ?? "idle"}
          onSaveRoot={handleSaveRoot}
          onToggleMistake={handleToggleMistake}
          onClose={() => setSelectedWord(null)}
        />
      )}

      {reciteOpen && (
        <ReciteBar
          verseKey={reciteTarget?.verseKey ?? null}
          words={reciteTarget ? reciteTarget.words.map((w) => w.textUthmani) : []}
          onMatched={(pos) => reciteTarget && unlockWords(reciteTarget.verseKey, pos)}
          onComplete={() => reciteTarget && unlockVerse(reciteTarget.verseKey, reciteTarget.words.length)}
          onClose={() => setReciteOpen(false)}
        />
      )}
      <MutashabihatModal items={mutModal} script={preferences.script} onClose={() => setMutModal(null)} />
      <AddToThreadModal verseKey={threadVerseKey} onClose={() => setThreadVerseKey(null)} />
      <SurahInfoModal surah={infoModalOpen ? surah : null} onClose={() => setInfoModalOpen(false)} />
    </div>
  );
}
