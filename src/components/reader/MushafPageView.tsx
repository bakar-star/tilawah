"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  Bookmark,
  BookOpenText,
  ChevronLeft,
  ChevronRight,
  Copy,
  GitCompare,
  Headphones,
  Image as ImageIcon,
  Layers,
  Loader2,
  Play,
  StickyNote,
  X,
} from "lucide-react";
import { toArabicDigits } from "@/lib/arabic";
import { mapTajweedToWordIndex } from "@/lib/tajweed";
import { downloadVerseQuoteCard } from "@/lib/quote-card";
import type {
  BlurMode,
  MistakeMarkerDTO,
  MutashabihatDTO,
  QiraatMode,
  ScriptMode,
  SurahDTO,
  TajweedMode,
  VerseDTO,
  VerseWordDTO,
} from "@/lib/types";
import { AyahMedallion, SurahOrnamentBanner } from "../BrandMark";
import { TajweedWordText } from "./TajweedText";
import { useTilawah } from "../TilawahProvider";

type Token =
  | { type: "word"; word: VerseWordDTO; verse: VerseDTO }
  | { type: "end"; verse: VerseDTO };

type LineSlot =
  | { kind: "header"; surah: SurahDTO; basmalah: boolean }
  | { kind: "basmalah" }
  | { kind: "words"; tokens: Token[]; hizbQuarterStart?: number; hasSajdah?: boolean; hasRuku?: boolean }
  | { kind: "empty" };

export interface TafsirEntry {
  ibnKathir: string;
  ibnKathirTruncated?: boolean;
  jalalayn: string;
  asSadi: string;
  thirdLabel?: string;
}

const MAX_FONT_PX = 40;
const MIN_FONT_PX = 12;
const BASE_FONT_PX = 22;
const BASMALAH = "بِسْمِ ٱللَّهِ ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ";

export function MushafPageView({
  pageNumber,
  juz,
  pageSurahs,
  verses,
  prevPage: prevPageSingle,
  nextPage: nextPageSingle,
  onChangePage,
  script,
  qiraat,
  arabicScale,
  tajweedMode,
  blurMode,
  revealedKeys,
  onToggleReveal,
  activeVerseKey,
  selectedWordId,
  bookmarkedKeys,
  ribbonPage,
  onToggleRibbon,
  mistakeMap,
  noteMap,
  onSaveNote,
  focusMode,
  rtlPages,
  fitPageMode,
  spreadCompanion,
  tafsirCache,
  onEnsureTafsir,
  onWordClick,
  onPlayVerse,
  onPlaySurah,
  onOpenMutashabihat,
  onToggleBookmark,
  onAddToThread,
  compact = false,
}: {
  pageNumber: number;
  juz: number;
  pageSurahs: SurahDTO[];
  verses: VerseDTO[];
  prevPage: number | null;
  nextPage: number | null;
  onChangePage: (p: number) => void;
  script: ScriptMode;
  qiraat: QiraatMode;
  arabicScale: number;
  tajweedMode: TajweedMode;
  blurMode: BlurMode;
  revealedKeys: Set<string>;
  onToggleReveal: (key: string) => void;
  activeVerseKey: string | null;
  selectedWordId: number | null;
  bookmarkedKeys: Set<string>;
  ribbonPage: number;
  onToggleRibbon: (page: number, verseKey: string) => void;
  mistakeMap: Map<string, MistakeMarkerDTO>;
  noteMap: Map<string, string>;
  onSaveNote: (verseKey: string, text: string) => Promise<boolean>;
  focusMode: boolean;
  rtlPages: boolean;
  fitPageMode: boolean;
  spreadCompanion?: { pageNumber: number; juz: number; surahs: SurahDTO[]; verses: VerseDTO[] } | null;
  tafsirCache: Record<string, TafsirEntry | "loading">;
  onEnsureTafsir: (verse: VerseDTO, full?: boolean) => void;
  onWordClick: (word: VerseWordDTO, verse: VerseDTO) => void;
  onPlayVerse: (verse: VerseDTO) => void;
  onPlaySurah: (surahId: number) => void;
  onOpenMutashabihat: (items: MutashabihatDTO[]) => void;
  onToggleBookmark: (verseKey: string) => void;
  onAddToThread: (verseKey: string) => void;
  compact?: boolean;
}) {
  const { showToast } = useTilawah();
  const [selectedVerseKey, setSelectedVerseKey] = useState<string | null>(null);
  const [tafsirTab, setTafsirTab] = useState<"ibnKathir" | "jalalayn" | "asSadi">("ibnKathir");
  const [showTafsir, setShowTafsir] = useState(false);
  const [showNote, setShowNote] = useState(false);
  const [noteDraft, setNoteDraft] = useState("");
  const [jumpInput, setJumpInput] = useState(String(pageNumber));
  const sheetRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const pagesRef = useRef<HTMLDivElement>(null);
  const navRef = useRef<HTMLDivElement>(null);
  const touchStartX = useRef<number | null>(null);

  useEffect(() => {
    const id = window.setTimeout(() => setJumpInput(String(pageNumber)), 0);
    return () => window.clearTimeout(id);
  }, [pageNumber]);

  const surahMap = useMemo(
    () => new Map(pageSurahs.map((s) => [s.id, s])),
    [pageSurahs]
  );
  const isOpeningPage = pageNumber === 1 || pageNumber === 2;
  // A spread always pairs an odd page (right-hand) with the even page that follows it,
  // so turning moves two pages at a time and never repeats the same pair.
  const pairStart = pageNumber % 2 === 1 ? pageNumber : pageNumber - 1;
  const prevPage = spreadCompanion ? (pairStart - 2 >= 1 ? pairStart - 2 : null) : prevPageSingle;
  const nextPage = spreadCompanion ? (pairStart + 2 <= 604 ? pairStart + 2 : null) : nextPageSingle;
  const isRibbon = ribbonPage === pageNumber;

  // Build exact 15-line Madani grid + Hizb / Sajdah / Ruku markers (Fix #19)
  const buildLines = (pgVerses: VerseDTO[], pgSurahs: SurahDTO[], pgNum: number) => {
    const verses = pgVerses;
    const pageNumber = pgNum;
    const surahMap = new Map(pgSurahs.map((s) => [s.id, s]));
    const isOpeningPage = pgNum === 1 || pgNum === 2;
    const grid = new Map<number, LineSlot>();
    for (let l = 1; l <= 15; l++) grid.set(l, { kind: "empty" });

    for (const v of verses) {
      if (v.ayahNumber !== 1) continue;
      const s = surahMap.get(v.surahId);
      if (!s) continue;
      if (v.surahId === 1 || v.surahId === 9) {
        const h = v.lineStart - 1;
        if (h >= 1) grid.set(h, { kind: "header", surah: s, basmalah: false });
      } else if (v.lineStart - 2 >= 1) {
        grid.set(v.lineStart - 2, { kind: "header", surah: s, basmalah: false });
        grid.set(v.lineStart - 1, { kind: "basmalah" });
      } else {
        grid.set(1, { kind: "header", surah: s, basmalah: true });
      }
    }

    let prevHq = verses[0]?.hizbQuarter ?? 1;
    let prevRuku = verses[0]?.ruku ?? 1;
    for (const v of verses) {
      const sorted = [...v.words].sort((a, b) => a.position - b.position);
      const startsHq = v.hizbQuarter !== prevHq && v.ayahNumber > 1 || (v.ayahNumber === 1 && v.hizbQuarter % 4 === 1 && pageNumber > 1);
      if (v.hizbQuarter !== prevHq) prevHq = v.hizbQuarter;
      const startsRuku = v.ruku !== prevRuku;
      if (v.ruku !== prevRuku) prevRuku = v.ruku;

      sorted.forEach((w, idx) => {
        const ln = Math.min(15, Math.max(1, w.lineNumber || v.lineStart || 1));
        const existing = grid.get(ln);
        const slot: Extract<LineSlot, { kind: "words" }> =
          existing && existing.kind === "words"
            ? existing
            : { kind: "words", tokens: [] };
        if (idx === 0 && startsHq) slot.hizbQuarterStart = v.hizbQuarter;
        if (v.sajdah && idx === sorted.length - 1) slot.hasSajdah = true;
        if (startsRuku && idx === sorted.length - 1) slot.hasRuku = true;
        slot.tokens.push({ type: "word", word: w, verse: v });
        if (idx === sorted.length - 1) slot.tokens.push({ type: "end", verse: v });
        grid.set(ln, slot);
      });
    }

    const raw = Array.from({ length: 15 }, (_, i) => ({
      lineNumber: i + 1,
      slot: grid.get(i + 1) ?? ({ kind: "empty" } as LineSlot),
    }));
    // Fix #10: On Opening Pages 1 & 2, drop empty trailing slots so the frame centers vertically!
    return isOpeningPage ? raw.filter((r) => r.slot.kind !== "empty") : raw;
  };
  const lines = useMemo(
     
    () => buildLines(verses, pageSurahs, pageNumber),
    [verses, pageSurahs, pageNumber]
  );
  const companionLines = useMemo(
     
    () => (spreadCompanion ? buildLines(spreadCompanion.verses, spreadCompanion.surahs, spreadCompanion.pageNumber) : []),
    [spreadCompanion]
  );

  // Pre-compute letter-level Tajweed map per verse on this page
  const tajweedByVerse = useMemo(() => {
    const m = new Map<string, ReturnType<typeof mapTajweedToWordIndex>>();
    if (tajweedMode === "off" || qiraat === "warsh") return m;
    for (const v of [...verses, ...(spreadCompanion?.verses ?? [])]) {
      if (v.tajweedText) {
        m.set(v.verseKey, mapTajweedToWordIndex(v.tajweedText, v.words.length));
      }
    }
    return m;
  }, [verses, spreadCompanion, tajweedMode, qiraat]);

  // Size the page to the space that is really visible. Width follows height, so the
  // sheet is as large as the screen allows, with no clipped footer and no stretched
  // word gaps; then the type is fitted to each row of the resulting page.
  useLayoutEffect(() => {
    const stage = stageRef.current;
    const pages = pagesRef.current;
    if (!stage || !pages) return;
    const spread = Boolean(spreadCompanion);
    const GAP = 24;
    const naturalWidth = (row: HTMLElement) => {
      let w = 0;
      for (let i = 0; i < row.children.length; i++) w += (row.children[i] as HTMLElement).offsetWidth;
      return w;
    };

    // Bottom edge of the space that is not covered by the floating nav and audio dock.
    const measureVisibleBottom = () => {
      const viewportHeight = window.visualViewport?.height ?? window.innerHeight;
      let bottom = viewportHeight;
      for (const overlay of document.querySelectorAll<HTMLElement>(".app-mobile-nav, .audio-dock-root")) {
        const style = window.getComputedStyle(overlay);
        const rect = overlay.getBoundingClientRect();
        if (style.display === "none" || style.visibility === "hidden" || rect.height <= 0) continue;
        bottom = Math.min(bottom, rect.top);
      }
      return bottom;
    };
    let lastBottom = measureVisibleBottom();

    const fit = () => {
      lastBottom = measureVisibleBottom();
      const sheets = Array.from(pages.querySelectorAll<HTMLElement>(".mushaf-sheet"));
      const rows = Array.from(pages.querySelectorAll<HTMLElement>("[data-fit]"));
      if (!sheets.length || rows.length === 0) return;
      const viewportHeight = window.visualViewport?.height ?? window.innerHeight;
      const setVar = (name: string, value: string) => sheets.forEach((sheet) => sheet.style.setProperty(name, value));
      sheets.forEach((sheet) => { sheet.dataset.fitPage = fitPageMode ? "1" : "0"; });
      setVar("--mushaf-line-height", fitPageMode ? String(Math.min(1.62, Math.max(1.3, viewportHeight / 500))) : "2.08");

      const cap = isOpeningPage ? Math.min(MAX_FONT_PX, 31) : MAX_FONT_PX;
      const userScale = arabicScale === 1 ? 1 : Math.min(1.18, Math.max(0.75, arabicScale));
      const fitFont = () => {
        let fs = BASE_FONT_PX;
        setVar("--mushaf-fs", `${fs}px`);
        for (let pass = 0; pass < 4; pass++) {
          let scale = Infinity;
          for (const row of rows) {
            const avail = row.clientWidth;
            if (avail <= 0) continue;
            const natural = naturalWidth(row) + Math.max(0, row.children.length - 1) * fs * 0.14;
            if (natural > 0) scale = Math.min(scale, avail / natural);
          }
          if (!Number.isFinite(scale)) break;
          const next = Math.min(MAX_FONT_PX, Math.max(MIN_FONT_PX, fs * scale));
          const done = Math.abs(next - fs) < 0.15;
          fs = next;
          setVar("--mushaf-fs", `${fs}px`);
          if (done) break;
        }
        const finalFs = Math.min(cap, fs) * userScale;
        setVar("--mushaf-fs", `${finalFs}px`);
        return finalFs;
      };

      const container = stage.clientWidth;
      const hardMax = Math.max(240, Math.min(spread ? (container - GAP) / 2 : container, spread ? 760 : 820));
      const minWidth = container <= 640 ? Math.min(hardMax, Math.max(260, container * 0.9)) : Math.min(hardMax, 300);
      const setPageWidth = (w: number) => { pages.style.width = `${spread ? w * 2 + GAP : w}px`; };
      const pagesHeight = () => pages.getBoundingClientRect().height;

      const visibleBottom = measureVisibleBottom();
      const top = pages.getBoundingClientRect().top + window.scrollY;
      const navHeight = navRef.current ? navRef.current.offsetHeight + 16 : 0;
      const availableHeight = Math.max(220, visibleBottom - top - navHeight - 10);

      let width = hardMax;
      setPageWidth(width);
      let fs = fitFont();
      if (fitPageMode && pagesHeight() > availableHeight) {
        let low = minWidth;
        let high = hardMax;
        let best = minWidth;
        for (let pass = 0; pass < 8; pass++) {
          const mid = (low + high) / 2;
          setPageWidth(mid);
          fitFont();
          if (pagesHeight() <= availableHeight) { best = mid; low = mid; } else { high = mid; }
        }
        width = best;
        setPageWidth(width);
        fs = fitFont();
        // Narrow phones keep the full page width; shrink the type as the last resort.
        if (pagesHeight() > availableHeight) {
          let lo = Math.min(MIN_FONT_PX, fs);
          let hi = fs;
          let ok = lo;
          for (let pass = 0; pass < 8; pass++) {
            const candidate = (lo + hi) / 2;
            setVar("--mushaf-fs", `${candidate}px`);
            if (pagesHeight() <= availableHeight) { ok = candidate; lo = candidate; } else { hi = candidate; }
          }
          fs = ok;
        }
      }
      setVar("--mushaf-fs", `${fs}px`);
      stage.dataset.edge = (container - pages.getBoundingClientRect().width) / 2 >= 64 ? "1" : "0";
      for (const row of rows) {
        const short = naturalWidth(row) < row.clientWidth * 0.72;
        row.dataset.center = isOpeningPage || (short && row.dataset.end === "1") ? "1" : "0";
      }
    };

    let frame = 0;
    let lastWidth = stage.clientWidth;
    const scheduleFit = () => {
      if (frame) window.cancelAnimationFrame(frame);
      frame = window.requestAnimationFrame(() => { frame = 0; fit(); });
    };

    fit();
    // Only the container width retriggers a fit; observing the pages themselves would loop.
    const widthObserver = new ResizeObserver(() => {
      const width = stage.clientWidth;
      if (Math.abs(width - lastWidth) > 0.5) { lastWidth = width; scheduleFit(); }
    });
    widthObserver.observe(stage);
    const chromeObserver = new ResizeObserver(scheduleFit);
    for (const element of document.querySelectorAll<HTMLElement>(".app-mobile-nav, .audio-dock-root")) chromeObserver.observe(element);
    if (navRef.current) chromeObserver.observe(navRef.current);
    // The audio dock mounts after the page does; refit only when the free space really changed.
    const dockObserver = new MutationObserver(() => {
      if (Math.abs(measureVisibleBottom() - lastBottom) > 1) scheduleFit();
    });
    dockObserver.observe(document.body, { childList: true, subtree: true });
    window.addEventListener("resize", scheduleFit);
    window.visualViewport?.addEventListener("resize", scheduleFit);
    document.fonts?.ready.then(scheduleFit).catch(() => {});
    return () => {
      widthObserver.disconnect();
      chromeObserver.disconnect();
      dockObserver.disconnect();
      window.removeEventListener("resize", scheduleFit);
      window.visualViewport?.removeEventListener("resize", scheduleFit);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, [pageNumber, script, qiraat, verses, isOpeningPage, arabicScale, fitPageMode, spreadCompanion]);

  // Arrow-key navigation (Feature #20 / #25)
  useEffect(() => {
    if (compact) return;
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)) return;
      if (e.key === "ArrowLeft") {
        const targetPage = rtlPages ? nextPage : prevPage;
        if (targetPage) onChangePage(targetPage);
      } else if (e.key === "ArrowRight") {
        const targetPage = rtlPages ? prevPage : nextPage;
        if (targetPage) onChangePage(targetPage);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [compact, nextPage, onChangePage, prevPage, rtlPages]);

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0]?.clientX ?? null;
  };
  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null || compact) return;
    const dx = (e.changedTouches[0]?.clientX ?? touchStartX.current) - touchStartX.current;
    touchStartX.current = null;
    if (Math.abs(dx) < 60) return;
    // Authentic RTL book turn: swipe right -> next page, swipe left -> prev page
    if (dx > 0) {
      const target = rtlPages ? nextPage : prevPage;
      if (target) onChangePage(target);
    } else {
      const target = rtlPages ? prevPage : nextPage;
      if (target) onChangePage(target);
    }
  };

  const arClass = script === "indopak" ? "arabic-indopak" : "arabic-uthmani";
  const selectedVerse = verses.find((v) => v.verseKey === selectedVerseKey) ?? null;
  const selectedTafsir = selectedVerse ? tafsirCache[selectedVerse.verseKey] : undefined;

  const handleJump = (e: React.FormEvent) => {
    e.preventDefault();
    const n = Number(jumpInput);
    if (Number.isInteger(n) && n >= 1 && n <= 604 && n !== pageNumber) onChangePage(n);
    else setJumpInput(String(pageNumber));
  };

  // Show ALL Surahs present on a multi-Surah page in the running header (Fix #19)
  const headerSurahsLabel = pageSurahs.map((s) => `سورة ${s.nameArabic}`).join(" · ");

  // RTL page button order (authentic Mushaf: Next page is on the LEFT!)
  const leftBtnPage = rtlPages ? nextPage : prevPage;
  const rightBtnPage = rtlPages ? prevPage : nextPage;
  const leftLabel = leftBtnPage ? `Page ${leftBtnPage}` : rtlPages ? "End" : "Start";
  const rightLabel = rightBtnPage ? `Page ${rightBtnPage}` : rtlPages ? "Start" : "End";

  const copyVerse = async (v: VerseDTO) => {
    const s = surahMap.get(v.surahId);
    const txt = `${v.textUthmani}\n\n"${v.translationEn}"\n— Quran ${v.verseKey} (${s?.nameTranslit ?? ""})`;
    try {
      await navigator.clipboard.writeText(txt);
      showToast(`Copied ${v.verseKey}`, "success");
    } catch {
      showToast("Copy unavailable");
    }
  };

  const renderSheet = (
    pgNum: number,
    pgJuz: number,
    pgSurahs: SurahDTO[],
    pgVerses: VerseDTO[],
    isMain: boolean
  ) => {
    const opening = pgNum === 1 || pgNum === 2;
    const pageLines = isMain ? lines : companionLines;
    const pageSurahMap = new Map(pgSurahs.map((sr) => [sr.id, sr]));
    return (
    <div className={`flex min-w-0 flex-col ${fitPageMode ? "gap-2" : "gap-3"}`}>
      {/* Running header showing ALL Surahs on this page */}
      <div className="flex items-center justify-between gap-2 px-1 text-xs text-ink-muted">
        <span className="arabic-display leading-none text-sm sm:text-base text-ink-soft font-bold truncate max-w-[42%]">
          {pgSurahs.map((s) => `سورة ${s.nameArabic}`).join(" · ")}
        </span>
        {!focusMode && isMain && (
          <div className="flex items-center gap-1.5 shrink-0">
            <span className="text-[11px] uppercase tracking-[0.1em] font-medium">
              p.{pgNum} · Juz {pgJuz}
            </span>
            <button
              type="button"
              onClick={() => onToggleRibbon(pgNum, pgVerses[0]?.verseKey ?? "1:1")}
              title={isRibbon ? "Silk ribbon placed on this page" : "Place silk ribbon here"}
              className={`p-1 rounded-full border transition-colors ${
                ribbonPage === pgNum
                  ? "bg-rose-600 text-white border-rose-600"
                  : "bg-surface text-ink-muted border-line hover:text-rose-600"
              }`}
              aria-label="Place silk ribbon bookmark"
            >
              <Bookmark className="w-3 h-3" fill={ribbonPage === pgNum ? "currentColor" : "none"} />
            </button>
            <button
              type="button"
              onClick={() => onPlaySurah(pgSurahs[0]?.id ?? 1)}
              className="hidden sm:inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-accent-soft text-accent hover:bg-accent hover:text-accent-ink transition-colors"
            >
              <Headphones className="w-3 h-3" /> Listen
            </button>
          </div>
        )}
        <span className="arabic-display leading-none text-sm sm:text-base text-ink-soft font-bold shrink-0">
          الجزء {toArabicDigits(pgJuz)}
        </span>
      </div>

      {/* The Framed 15-Line Sheet */}
      <div
        ref={isMain ? sheetRef : undefined}
        data-opening={opening ? "1" : undefined}
        onTouchStart={isMain ? handleTouchStart : undefined}
        onTouchEnd={isMain ? handleTouchEnd : undefined}
        className={`relative mushaf-sheet mushaf-page-in flex-1 rounded-2xl ${
          fitPageMode ? "px-3 sm:px-8" : "px-4 sm:px-8"
        } ${
          opening
            ? fitPageMode
              ? "py-3 sm:py-4 flex flex-col justify-center"
              : "py-8 sm:py-10 flex flex-col justify-center"
            : fitPageMode
              ? "py-2 sm:py-3"
              : "py-5 sm:py-7"
        }`}
      >
        {/* Subtle Silk Ribbon visual hanging from top edge */}
        {ribbonPage === pgNum && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-1 left-8 w-3 h-9 bg-rose-600/90 shadow-md rounded-b-[2px] z-10"
            style={{ clipPath: "polygon(0 0, 100% 0, 100% 100%, 50% 80%, 0 100%)" }}
          />
        )}

        {opening && (
          <p className={`text-center text-gold/65 text-xs tracking-[0.8em] ${fitPageMode ? "mb-2" : "mb-4"} select-none`}>
            ۞✦۞
          </p>
        )}

        <div className="flex flex-col relative">
          {pageLines.map(({ lineNumber, slot }) => {
                if (slot.kind === "empty") {
                  return <div key={lineNumber} aria-hidden="true" className="mushaf-slot" />;
                }
                if (slot.kind === "header") {
                  return (
                    <div
                      key={lineNumber}
                      className="mushaf-slot flex flex-col justify-center gap-1.5 py-1"
                    >
                      <SurahOrnamentBanner
                        nameArabic={slot.surah.nameArabic}
                        nameTranslit={slot.surah.nameTranslit}
                        revelationPlace={slot.surah.revelationPlace}
                        totalVerses={slot.surah.totalVerses}
                        compact
                      />
                      {slot.basmalah && (
                        <p dir="rtl" className={`${arClass} mushaf-basmalah ph-text-above`}>
                          {BASMALAH}
                        </p>
                      )}
                    </div>
                  );
                }
                if (slot.kind === "basmalah") {
                  return (
                    <div key={lineNumber} className="mushaf-slot flex items-center justify-center">
                      <p dir="rtl" className={`${arClass} mushaf-basmalah ph-text-above`}>
                        {BASMALAH}
                      </p>
                    </div>
                  );
                }

                return (
                  <div key={lineNumber} className="relative">
                    {/* Rub' al-Hizb / Ruku / Sajdah margin indicators (Fix #19) */}
                    {slot.hizbQuarterStart && (
                      <span
                        title={`Hizb ${Math.ceil(slot.hizbQuarterStart / 4)}`}
                        className="hidden sm:flex items-center justify-center absolute -left-7 top-1/2 -translate-y-1/2 text-gold text-xs select-none"
                      >
                        ۞
                      </span>
                    )}
                    {slot.hasSajdah && (
                      <span
                        title="Ayah of Sajdah (Prostration)"
                        className="hidden sm:flex items-center justify-center absolute -right-7 top-1/2 -translate-y-1/2 text-accent text-xs font-bold select-none"
                      >
                        ۩
                      </span>
                    )}
                    {slot.hasRuku && !slot.hasSajdah && (
                      <span
                        title="Ruku' section marker"
                        className="hidden sm:flex items-center justify-center absolute -right-6 top-1/2 -translate-y-1/2 text-ink-muted/70 text-[10px] font-serif select-none"
                      >
                        ع
                      </span>
                    )}

                    <div
                      data-fit="1"
                      data-end={
                        slot.tokens.some(
                          (t) =>
                            t.type === "end" &&
                            pageSurahMap.get(t.verse.surahId)?.totalVerses === t.verse.ayahNumber
                        )
                          ? "1"
                          : undefined
                      }
                      dir="rtl"
                      className={`${arClass} mushaf-row text-ink`}
                    >
                      {slot.tokens.map((tok, tIdx) => {
                        if (tok.type === "end") {
                          const v = tok.verse;
                          return (
                            <AyahMedallion
                              key={`end-${v.verseKey}-${tIdx}`}
                              number={v.ayahNumber}
                              verseKey={v.verseKey}
                              active={activeVerseKey === v.verseKey || selectedVerseKey === v.verseKey}
                              hasMutashabihat={v.mutashabihat.length > 0}
                              title={`Ayah ${v.verseKey} — tap for translation, tafsir & actions`}
                              onClick={() => {
                                setSelectedVerseKey((cur) => (cur === v.verseKey ? null : v.verseKey));
                                setShowTafsir(false);
                                setShowNote(false);
                                setNoteDraft(noteMap.get(v.verseKey) ?? "");
                              }}
                            />
                          );
                        }

                        const { word, verse } = tok;
                        const isWordSelected = selectedWordId === word.id;
                        const wordRevealKey = `w:${verse.verseKey}:${word.position}`;
                        const verseRevealKey = `v:${verse.verseKey}`;
                        const isEndWord = word.position === verse.words.length;
                        const isRandomHidden =
                          blurMode === "random" &&
                          ((word.position * 7 + verse.ayahNumber * 13) % 3 === 0);
                        const isMasked =
                          (blurMode === "words" && word.position > 1 && !revealedKeys.has(wordRevealKey)) ||
                          (blurMode === "endings" && isEndWord && !revealedKeys.has(wordRevealKey)) ||
                          (isRandomHidden && !revealedKeys.has(wordRevealKey)) ||
                          (blurMode === "verses" &&
                            verse.ayahNumber > (pgVerses[0]?.ayahNumber ?? 1) &&
                            !revealedKeys.has(verseRevealKey));
                        const isFirstHint =
                          blurMode === "first-letter" &&
                          word.position > 1 &&
                          !revealedKeys.has(wordRevealKey);
                        const mistake = mistakeMap.get(`${verse.verseKey}:${word.position}`);
                        const rawWord =
                          script === "indopak" ? word.textIndopak : word.textUthmani;
                        const tjSegs = tajweedByVerse.get(verse.verseKey)?.get(word.position);

                        return (
                          <span
                            key={word.id}
                            data-wk={`${verse.verseKey}:${word.position}`}
                            role="button"
                            tabIndex={0}
                            onClick={() => {
                              if (isMasked || isFirstHint) {
                                onToggleReveal(blurMode === "verses" ? verseRevealKey : wordRevealKey);
                                return;
                              }
                              onWordClick(word, verse);
                            }}
                            onKeyDown={(e) => {
                              if (e.key === "Enter" || e.key === " ") {
                                e.preventDefault();
                                onWordClick(word, verse);
                              }
                            }}
                            className={`inline-block whitespace-nowrap rounded-md cursor-pointer focus:outline-none focus-visible:ring-1 focus-visible:ring-accent ${
                              isWordSelected ? "bg-accent text-accent-ink" : ""
                            } ${
                              mistake
                                ? mistake.severity === "red"
                                  ? "word-mistake-red"
                                  : "word-mistake-amber"
                                : ""
                            } ${isMasked ? "hifz-masked" : "hifz-revealed"}`}
                          >
                            {isFirstHint ? (
                              <span>
                                {rawWord.slice(0, 2)}
                                <span className="opacity-25">•••</span>
                              </span>
                            ) : (
                              <TajweedWordText
                                text={rawWord}
                                segments={tjSegs}
                                mode={qiraat === "warsh" ? "off" : tajweedMode}
                              />
                            )}
                          </span>
                        );
                      })}
                    </div>
                  </div>
                );
          })}
        </div>

        {opening && (
          <p className={`text-center text-gold/65 text-xs tracking-[0.8em] ${fitPageMode ? "mt-2" : "mt-4"} select-none`}>
            ۞✦۞
          </p>
        )}

        <div className={`${fitPageMode ? "mt-2 pt-2" : "mt-4 pt-3"} border-t border-gold-line/45 flex items-center justify-center gap-3 text-xs text-ink-muted`}>
          <span className="text-gold/70">✦</span>
          <span className="arabic-display leading-none text-base font-bold text-ink-soft">
            {toArabicDigits(pgNum)}
          </span>
          <span className="text-[11px] font-mono">({pgNum})</span>
          <span className="text-gold/70">✦</span>
        </div>
      </div>
    </div>
    );
  };

  void headerSurahsLabel;

  return (
    <div ref={stageRef} className="mushaf-stage relative mx-auto w-full space-y-4">
      {!focusMode && !compact && (
        <>
          <button type="button" aria-label={leftLabel} disabled={!leftBtnPage} onClick={() => leftBtnPage && onChangePage(leftBtnPage)} className="mushaf-edge mushaf-edge--left">
            <ChevronLeft className="h-5 w-5" aria-hidden="true" />
          </button>
          <button type="button" aria-label={rightLabel} disabled={!rightBtnPage} onClick={() => rightBtnPage && onChangePage(rightBtnPage)} className="mushaf-edge mushaf-edge--right">
            <ChevronRight className="h-5 w-5" aria-hidden="true" />
          </button>
        </>
      )}
      <div
        ref={pagesRef}
        className={`mx-auto max-w-full ${spreadCompanion ? `grid grid-cols-2 gap-6 ${rtlPages ? "[direction:rtl] [&>*]:[direction:ltr]" : ""}` : ""}`}
      >
        {spreadCompanion ? (
          (() => {
            const main = renderSheet(pageNumber, juz, pageSurahs, verses, true);
            const companion = renderSheet(spreadCompanion.pageNumber, spreadCompanion.juz, spreadCompanion.surahs, spreadCompanion.verses, false);
            const mainIsOdd = pageNumber % 2 === 1;
            // Right-to-left books put the odd page on the right, which is the first grid cell.
            const oddFirst = rtlPages;
            return mainIsOdd === oddFirst ? <>{main}{companion}</> : <>{companion}{main}</>;
          })()
        ) : (
          renderSheet(pageNumber, juz, pageSurahs, verses, true)
        )}
      </div>

      {/* Selected Ayah Quick Inspector (with multi-Surah Play, Copy, Quote Card, Note & Full Tafsir!) */}
      {selectedVerse && (
        <div className="rounded-2xl card-calm p-4 sm:p-5 space-y-3 border-accent/45">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-accent bg-accent-soft px-2.5 py-1 rounded-full">
              {surahMap.get(selectedVerse.surahId)?.nameTranslit} · {selectedVerse.verseKey}
              {selectedVerse.sajdah ? " · ۩ Sajdah" : ""}
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => onPlayVerse(selectedVerse)}
                className="inline-flex items-center gap-1 text-xs font-medium px-2.5 py-1.5 rounded-lg bg-accent text-accent-ink hover:bg-accent-hover"
              >
                <Play className="w-3 h-3" /> Play
              </button>
              <button
                type="button"
                onClick={() => {
                  const next = !showTafsir;
                  setShowTafsir(next);
                  setShowNote(false);
                  if (next) onEnsureTafsir(selectedVerse);
                }}
                className={`inline-flex items-center gap-1 text-xs font-medium px-2.5 py-1.5 rounded-lg border ${
                  showTafsir ? "bg-accent-soft text-accent border-accent/30" : "border-line hover:bg-wash text-ink-soft"
                }`}
              >
                <BookOpenText className="w-3 h-3" /> Tafsir
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowNote((n) => !n);
                  setShowTafsir(false);
                  setNoteDraft(noteMap.get(selectedVerse.verseKey) ?? "");
                }}
                className="p-1.5 rounded-lg border border-line text-ink-muted hover:text-ink"
                title="Private note"
              >
                <StickyNote className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => copyVerse(selectedVerse)}
                className="p-1.5 rounded-lg border border-line text-ink-muted hover:text-ink"
                title="Copy verse"
              >
                <Copy className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() =>
                  downloadVerseQuoteCard({
                    verseKey: selectedVerse.verseKey,
                    surahName: surahMap.get(selectedVerse.surahId)?.nameTranslit ?? "",
                    arabicText: selectedVerse.textUthmani,
                    translationEn: selectedVerse.translationEn,
                  })
                }
                className="p-1.5 rounded-lg border border-line text-ink-muted hover:text-ink"
                title="Save shareable image card"
              >
                <ImageIcon className="w-3.5 h-3.5" />
              </button>
              {selectedVerse.mutashabihat.length > 0 && (
                <button
                  type="button"
                  onClick={() => onOpenMutashabihat(selectedVerse.mutashabihat)}
                  className="inline-flex items-center gap-1 text-xs font-medium px-2.5 py-1.5 rounded-lg bg-gold-soft text-gold border border-gold-line/70"
                >
                  <GitCompare className="w-3 h-3" /> Similar
                </button>
              )}
              <button
                type="button"
                onClick={() => onToggleBookmark(selectedVerse.verseKey)}
                className={`p-1.5 rounded-lg border ${
                  bookmarkedKeys.has(selectedVerse.verseKey)
                    ? "bg-accent-soft text-accent border-accent/30"
                    : "border-line text-ink-muted hover:text-ink"
                }`}
                aria-label="Bookmark verse"
              >
                <Bookmark
                  className="w-3.5 h-3.5"
                  fill={bookmarkedKeys.has(selectedVerse.verseKey) ? "currentColor" : "none"}
                />
              </button>
              <button
                type="button"
                onClick={() => onAddToThread(selectedVerse.verseKey)}
                className="p-1.5 rounded-lg border border-line text-ink-muted hover:text-ink"
                aria-label="Add to thread"
              >
                <Layers className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setSelectedVerseKey(null)}
                className="p-1.5 rounded-lg text-ink-muted hover:text-ink"
                aria-label="Close"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <p className="font-serif text-[15px] text-ink-soft leading-relaxed">
            {selectedVerse.translationEn}
          </p>

          {showNote && (
            <div className="space-y-2 pt-2 border-t border-line">
              <textarea
                rows={2}
                value={noteDraft}
                onChange={(e) => setNoteDraft(e.target.value)}
                placeholder="Write a private reflection on this verse…"
                className="w-full px-3 py-2 rounded-xl border border-line bg-canvas text-xs text-ink"
              />
              <button
                type="button"
                onClick={async () => {
                  if (await onSaveNote(selectedVerse.verseKey, noteDraft)) setShowNote(false);
                }}
                className="px-3 py-1.5 rounded-lg bg-accent text-accent-ink text-xs font-semibold"
              >
                Save note
              </button>
            </div>
          )}

          {showTafsir && (
            <div className="rounded-xl bg-wash/60 border border-line p-3.5 space-y-2.5">
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    ["ibnKathir", "Ibn Kathir"],
                    ["jalalayn", "Al-Jalalayn"],
                    [
                      "asSadi",
                      (selectedTafsir && selectedTafsir !== "loading"
                        ? selectedTafsir.thirdLabel
                        : selectedVerse.tafsirThirdSource) || "Tazkirul Quran",
                    ],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setTafsirTab(key)}
                    className={`text-xs font-medium px-2.5 py-1 rounded-full transition-colors ${
                      tafsirTab === key ? "bg-accent text-accent-ink" : "text-ink-muted hover:text-ink"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              {selectedTafsir === "loading" ? (
                <div className="py-3 flex items-center gap-2 text-xs text-ink-muted">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-accent" />
                  Loading commentary…
                </div>
              ) : (
                <div className="space-y-2">
                  <p className="text-xs sm:text-[13px] text-ink-soft leading-relaxed whitespace-pre-line">
                    {selectedTafsir
                      ? selectedTafsir[tafsirTab]
                      : tafsirTab === "ibnKathir"
                      ? selectedVerse.tafsirIbnKathir
                      : tafsirTab === "jalalayn"
                      ? selectedVerse.tafsirJalalayn
                      : selectedVerse.tafsirAsSadi}
                  </p>
                  {tafsirTab === "ibnKathir" &&
                    selectedTafsir &&
                    selectedTafsir.ibnKathirTruncated && (
                      <button
                        type="button"
                        onClick={() => onEnsureTafsir(selectedVerse, true)}
                        className="text-xs font-semibold text-accent hover:underline"
                      >
                        Read full Ibn Kathir →
                      </button>
                    )}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Page Navigation (RTL-aware: Next on LEFT when rtlPages is true!) */}
      {!focusMode && (
        <div ref={navRef} className="mushaf-nav flex items-center justify-between gap-2 pt-1">
          <button
            type="button"
            disabled={!leftBtnPage}
            onClick={() => leftBtnPage && onChangePage(leftBtnPage)}
            className="inline-flex items-center gap-1.5 px-3.5 sm:px-4 py-2 rounded-full border border-line bg-surface hover:bg-wash text-xs font-medium text-ink disabled:opacity-40 disabled:pointer-events-none"
          >
            <ChevronLeft className="w-4 h-4" />
            <span>{leftLabel}</span>
          </button>

          <form onSubmit={handleJump} className="inline-flex items-center gap-1.5 text-xs text-ink-muted">
            <span className="hidden sm:inline">Go to</span>
            <input
              type="number"
              min={1}
              max={604}
              value={jumpInput}
              onChange={(e) => setJumpInput(e.target.value)}
              onBlur={() => setJumpInput(String(pageNumber))}
              aria-label="Jump to Madani page number"
              className="w-14 px-2 py-1 rounded-lg border border-line bg-surface text-center font-mono text-xs text-ink focus:outline-none focus:border-accent"
            />
            <span className="font-mono">/ 604</span>
          </form>

          <button
            type="button"
            disabled={!rightBtnPage}
            onClick={() => rightBtnPage && onChangePage(rightBtnPage)}
            className="inline-flex items-center gap-1.5 px-3.5 sm:px-4 py-2 rounded-full border border-line bg-surface hover:bg-wash text-xs font-medium text-ink disabled:opacity-40 disabled:pointer-events-none"
          >
            <span>{rightLabel}</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}
