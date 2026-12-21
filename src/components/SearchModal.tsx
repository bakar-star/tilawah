"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { BookOpen, HandHeart, Hash, Loader2, Search, Sparkles, X } from "lucide-react";
import { useTilawah } from "./TilawahProvider";
import type { SurahDTO } from "@/lib/types";
import { useDialogFocus } from "@/lib/use-dialog-focus";
import { CATS } from "@/lib/adhkar";
import { searchItems } from "@/lib/adhkar-tools";

interface SearchResponse {
  surahs: SurahDTO[];
  roots: Array<{
    rootArabic: string;
    rootLatin: string;
    rootMeaning: string;
    rootFrequency: number;
    sampleWord: string;
    sampleVerseKey: string;
    matchingVerseKeys: string[];
    localMatches: number;
  }>;
  verses: Array<{
    verseKey: string;
    surahId: number;
    surahName: string;
    pageNumber: number;
    textUthmani: string;
    translationEn: string;
  }>;
  totalVerses: number;
  hasMore: boolean;
}

const QUICK_CHIPS = [
  { label: "2:255 · Ayat al-Kursi", q: "2:255" },
  { label: "yaseen", q: "yaseen" },
  { label: "الكتاب", q: "الكتاب" },
  { label: "الصلاة", q: "الصلاة" },
  { label: "Root ص ب ر", q: "ص ب ر" },
  { label: "patience", q: "patience" },
  { label: "Dua before sleep", q: "sleep" },
  { label: "Morning adhkar", q: "morning" },
  { label: "mercy", q: "mercy" },
];

function highlightMatch(text: string, q: string) {
  const trimmed = q.trim();
  if (!trimmed || trimmed.length < 2 || /[\u0600-\u06FF]/.test(trimmed)) return text;
  const idx = text.toLowerCase().indexOf(trimmed.toLowerCase());
  if (idx === -1) return text;
  return (
    <>
      {text.slice(0, idx)}
      <mark className="bg-gold-soft text-ink rounded px-0.5">{text.slice(idx, idx + trimmed.length)}</mark>
      {text.slice(idx + trimmed.length)}
    </>
  );
}

export function SearchModal() {
  const { searchOpen, setSearchOpen } = useTilawah();
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  useDialogFocus(searchOpen, dialogRef, () => setSearchOpen(false), inputRef);
  const [query, setQuery] = useState("");
  const [place, setPlace] = useState<"" | "Makkah" | "Madinah">("");
  const [juz, setJuz] = useState(0);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState("");
  const [results, setResults] = useState<SearchResponse>({
    surahs: [],
    roots: [],
    verses: [],
    totalVerses: 0,
    hasMore: false,
  });

  useEffect(() => {
    if (!searchOpen) {
      const id = window.setTimeout(() => {
        setQuery("");
        setError("");
        setPlace("");
        setJuz(0);
        setResults({ surahs: [], roots: [], verses: [], totalVerses: 0, hasMore: false });
      }, 0);
      return () => window.clearTimeout(id);
    }
    return;
  }, [searchOpen]);

  useEffect(() => {
    if (!searchOpen) return;
    const trimmed = query.trim();
    if (!trimmed) {
      const id = window.setTimeout(() => {
        setResults({ surahs: [], roots: [], verses: [], totalVerses: 0, hasMore: false });
        setLoading(false);
      }, 0);
      return () => window.clearTimeout(id);
    }
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setLoading(true);
      setError("");
      try {
        const params = new URLSearchParams({ q: trimmed });
        if (place) params.set("place", place);
        if (juz > 0) params.set("juz", String(juz));
        const res = await fetch(`/api/search?${params.toString()}`, { signal: controller.signal });
        if (!res.ok) throw new Error("Search failed");
        const data = (await res.json()) as SearchResponse;
        if (!controller.signal.aborted) setResults(data);
      } catch {
        if (!controller.signal.aborted) setError("Search is unavailable. Check your connection and try again.");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, 150);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [juz, place, query, searchOpen]);

  const loadMore = async () => {
    setLoadingMore(true);
    try {
      const params = new URLSearchParams({
        q: query.trim(),
        offset: String(results.verses.length),
      });
      if (place) params.set("place", place);
      if (juz > 0) params.set("juz", String(juz));
      const res = await fetch(`/api/search?${params.toString()}`);
      if (!res.ok) throw new Error("Search failed");
      {
        const data = (await res.json()) as SearchResponse;
        setResults((prev) => ({
          ...prev,
          verses: [...prev.verses, ...data.verses],
          hasMore: data.hasMore,
          totalVerses: data.totalVerses,
        }));
      }
    } catch {
      setError("Could not load more results. Please try again.");
    } finally {
      setLoadingMore(false);
    }
  };

  const adhkarMatches = useMemo(() => {
    const q = query.trim();
    return q.length >= 2 ? searchItems(q) : [];
  }, [query]);

  if (!searchOpen) return null;
  const goTo = (href: string) => {
    setSearchOpen(false);
    router.push(href);
  };

  const hasResults = results.surahs.length > 0 || results.roots.length > 0 || results.verses.length > 0 || adhkarMatches.length > 0;

  return (
    <div
      className="responsive-modal-viewport fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Search the Quran"
      onClick={() => setSearchOpen(false)}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        className="search-modal-panel motion-dialog w-full max-w-2xl rounded-2xl border border-line bg-surface-elevated dock-shadow overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-line">
          <Search className="w-5 h-5 text-accent shrink-0" />
          <input
            ref={inputRef}
            type="text"
            aria-label="Search Surahs, verses, roots and duas"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search a surah, verse (2:255), Arabic, root, English or a dua…"
            className="w-full bg-transparent text-sm text-ink placeholder:text-ink-muted focus:outline-none"
          />
          {loading && <Loader2 className="w-4 h-4 text-ink-muted animate-spin shrink-0" />}
          {query && (
            <button type="button" aria-label="Clear search" onClick={() => setQuery("")} className="p-2 rounded-lg text-ink-muted hover:text-ink">
              <X className="w-4 h-4" />
            </button>
          )}
          <button type="button" aria-label="Close search" onClick={() => setSearchOpen(false)} className="rounded-lg p-2 text-ink-muted hover:bg-wash hover:text-ink"><X className="h-4 w-4" /></button>
        </div>

        {/* Filter bar */}
        <div className="flex flex-wrap items-center gap-2 px-4 py-2 bg-wash/50 border-b border-line text-xs">
          {(["", "Makkah", "Madinah"] as const).map((p) => (
            <button
              key={p || "all"}
              type="button"
              onClick={() => setPlace(p)}
              className={`px-2.5 py-1 rounded-full border font-medium ${
                place === p ? "bg-accent text-accent-ink border-accent" : "bg-surface text-ink-soft border-line"
              }`}
            >
              {p || "All"}
            </button>
          ))}
          <select
            value={juz}
            onChange={(e) => setJuz(Number(e.target.value))}
            aria-label="Filter by Juz"
            className="ml-auto px-2.5 py-1 rounded-full border border-line bg-surface text-xs text-ink"
          >
            <option value={0}>All 30 Juz</option>
            {Array.from({ length: 30 }, (_, i) => i + 1).map((j) => (
              <option key={j} value={j}>Juz {j}</option>
            ))}
          </select>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto p-4 space-y-5">
          {error && <p role="alert" className="rounded-xl border border-gold-line bg-gold-soft p-3 text-sm text-ink">{error}</p>}
          {!query.trim() && (
            <div className="space-y-3">
              <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-muted">Try searching</p>
              <div className="flex flex-wrap gap-2">
                {QUICK_CHIPS.map((c) => (
                  <button
                    key={c.q}
                    type="button"
                    onClick={() => setQuery(c.q)}
                    className="text-xs font-medium px-3 py-1.5 rounded-full bg-wash text-ink-soft hover:bg-accent-soft hover:text-accent border border-line"
                  >
                    {c.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {query.trim() && !loading && !error && !hasResults && (
            <p className="py-10 text-center text-sm text-ink-muted">
              No matches for &ldquo;{query.trim()}&rdquo;
            </p>
          )}

          {results.surahs.length > 0 && (
            <div>
              <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-muted mb-2">
                <BookOpen className="w-3.5 h-3.5" /> Surahs
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {results.surahs.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => goTo(`/reader?surah=${s.id}`)}
                    className="flex items-center justify-between p-2.5 rounded-xl border border-line hover:border-accent/50 text-left"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="w-7 h-7 rounded-lg bg-wash text-xs font-semibold text-accent flex items-center justify-center">{s.id}</span>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-ink truncate">{s.nameTranslit}</p>
                        <p className="text-[11px] text-ink-muted truncate">{s.nameEnglish} · {s.totalVerses} ayahs</p>
                      </div>
                    </div>
                    <span className="arabic-display leading-none text-lg text-ink font-bold ml-2">{s.nameArabic}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {results.roots.length > 0 && (
            <div>
              <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-muted mb-2">
                <Sparkles className="w-3.5 h-3.5 text-gold" /> Quranic Roots
              </p>
              <div className="space-y-2">
                {results.roots.map((r) => (
                  <div key={r.rootArabic} className="p-3 rounded-xl border border-gold-line/70 bg-gold-soft/40 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => goTo(`/roots/detail/?root=${encodeURIComponent(r.rootArabic.replace(/\s+/g, ""))}`)}
                          className="arabic-display leading-none text-xl font-bold text-ink hover:text-accent"
                        >
                          {r.rootArabic}
                        </button>
                        <span className="text-xs font-mono text-ink-muted">({r.rootLatin})</span>
                        <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-surface text-gold border border-gold-line/60">
                          {r.rootFrequency}× · {r.localMatches} verses
                        </span>
                      </div>
                      <p className="text-xs text-ink-soft mt-1">{r.rootMeaning}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => goTo(`/roots/detail/?root=${encodeURIComponent(r.rootArabic.replace(/\s+/g, ""))}`)}
                      className="self-start text-[11px] font-semibold px-2.5 py-1 rounded-lg bg-surface border border-gold-line text-gold hover:bg-gold hover:text-white shrink-0"
                    >
                      All verses →
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {adhkarMatches.length > 0 && (
            <div>
              <p className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-muted mb-2">
                <span className="inline-flex items-center gap-1.5"><HandHeart className="w-3.5 h-3.5 text-gold" /> Hisnul Muslim</span>
                <span>{adhkarMatches.length} {adhkarMatches.length === 1 ? "dua" : "duas"}</span>
              </p>
              <div className="space-y-2">
                {adhkarMatches.slice(0, 4).map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => goTo(`/adhkar?q=${encodeURIComponent(query.trim())}`)}
                    className="w-full text-left p-3 rounded-xl border border-gold-line/70 bg-gold-soft/30 hover:border-gold space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-gold">{CATS.find((c) => c.id === d.cat)?.label ?? "Daily"}</span>
                      <span className="truncate text-ink-muted">{d.source}</span>
                    </div>
                    <p dir="rtl" className="arabic-uthmani text-lg text-ink line-clamp-1 !leading-loose">{d.ar}</p>
                    <p className="text-xs text-ink-soft leading-relaxed line-clamp-2">{d.en}</p>
                  </button>
                ))}
                {adhkarMatches.length > 4 && (
                  <button type="button" onClick={() => goTo(`/adhkar?q=${encodeURIComponent(query.trim())}`)} className="w-full py-2.5 rounded-xl border border-gold-line bg-surface text-xs font-semibold text-gold hover:bg-gold-soft">
                    See all {adhkarMatches.length} in Hisnul Muslim →
                  </button>
                )}
              </div>
            </div>
          )}

          {results.verses.length > 0 && (
            <div className="space-y-2">
              <p className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
                <span className="inline-flex items-center gap-1.5">
                  <Hash className="w-3.5 h-3.5" /> Verses
                </span>
                <span>Showing {results.verses.length} of {results.totalVerses}</span>
              </p>
              {results.verses.map((v) => (
                <button
                  key={v.verseKey}
                  type="button"
                  onClick={() => goTo(`/reader?surah=${v.surahId}&verse=${v.verseKey}`)}
                  className="w-full text-left p-3 rounded-xl border border-line hover:border-accent/50 hover:bg-wash/60 space-y-1.5"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-accent">{v.surahName} · {v.verseKey}</span>
                    <span className="text-ink-muted">Page {v.pageNumber}</span>
                  </div>
                  <p dir="rtl" className="arabic-uthmani text-lg text-ink line-clamp-2 !leading-loose">{v.textUthmani}</p>
                  <p className="text-xs text-ink-soft leading-relaxed">{highlightMatch(v.translationEn, query)}</p>
                </button>
              ))}
              {results.hasMore && (
                <button
                  type="button"
                  disabled={loadingMore}
                  onClick={() => void loadMore()}
                  className="w-full py-2.5 rounded-xl border border-line bg-wash text-xs font-semibold text-accent hover:bg-accent-soft"
                >
                  {loadingMore ? "Loading…" : `Load more (${results.totalVerses - results.verses.length} remaining)`}
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
