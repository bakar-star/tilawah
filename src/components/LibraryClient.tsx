"use client";

import { EmptyState } from "./EmptyState";
import { formatRelativeTime } from "@/lib/arabic";
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpRight,
  Bell,
  Bookmark,
  Check,
  Download,
  Edit3,
  Pencil,
  HardDrive,
  History,
  Layers,
  Loader2,
  Plus,
  RotateCw,
  Search,
  Smartphone,
  Sparkles,
  StickyNote,
  Trash2,
  Upload,
  Wifi,
  WifiOff,
  X,
} from "lucide-react";
import {
  JUZ_META,
  type BookmarkDTO,
  type HydratedNoteDTO,
  type OfflinePackDTO,
  type ReadingLogDTO,
  type SurahDTO,
  type ThreadDTO,
  type VocabItemDTO,
} from "@/lib/types";
import {
  downloadSurahPack,
  getStorageEstimate,
  listOfflineSurahPacks,
  removeSurahPack,
} from "@/lib/offline-store";
import {
  downloadAppOffline,
  getAppOfflineStatus,
  offlineSupported,
  removeAppOffline,
  type OfflineProgress,
  type OfflineStatus,
} from "@/lib/offline-manager";
import { useTilawah } from "./TilawahProvider";
import { SectionBackLink } from "./SectionBackLink";

type LibTab = "threads" | "vocab" | "bookmarks" | "notes" | "offline" | "backup";

export function LibraryClient({
  initialTab,
  initialThreads,
  initialVocab,
  initialBookmarks,
  initialNotes,
  initialLog,
  surahs,
}: {
  initialTab: LibTab;
  initialThreads: ThreadDTO[];
  initialVocab: VocabItemDTO[];
  initialBookmarks: BookmarkDTO[];
  initialNotes: HydratedNoteDTO[];
  initialLog: ReadingLogDTO[];
  surahs: SurahDTO[];
}) {
  const {
    preferences,
    updatePreferences,
    isOnline,
    swReady,
    canInstallPwa,
    installPwa,
    showToast,
  } = useTilawah();

  const [tab, setTab] = useState<LibTab>(initialTab);
  const [threads, setThreads] = useState<ThreadDTO[]>(initialThreads);
  const [activeThreadId, setActiveThreadId] = useState<number | null>(
    initialThreads[0]?.id ?? null
  );
  const [newThreadOpen, setNewThreadOpen] = useState(false);
  const [newThread, setNewThread] = useState({ title: "", description: "", tag: "Reflection" });
  const [editingThread, setEditingThread] = useState<{ id: number; title: string; description: string; tag: string } | null>(null);
  const [addVerseKey, setAddVerseKey] = useState("");
  const [addVerseNote, setAddVerseNote] = useState("");
  const [editingNoteId, setEditingNoteId] = useState<number | null>(null);
  const [editingNoteText, setEditingNoteText] = useState("");

  // Vocab state
  const [vocab, setVocab] = useState<VocabItemDTO[]>(initialVocab);
  const [masteryFilter, setMasteryFilter] = useState<"all" | "learning" | "reviewing" | "mastered">("all");
  const [flashcardMode, setFlashcardMode] = useState(false);
  const [cardIdx, setCardIdx] = useState(0);
  const [cardFlipped, setCardFlipped] = useState(false);

  // Bookmarks search & label editing (Fix #26)
  const [bookmarks, setBookmarks] = useState<BookmarkDTO[]>(initialBookmarks);
  const [bmQuery, setBmQuery] = useState("");
  const [editingBmKey, setEditingBmKey] = useState<string | null>(null);
  const [editingBmLabel, setEditingBmLabel] = useState("");

  // Notes
  const [notes, setNotes] = useState<HydratedNoteDTO[]>(initialNotes);
  const [noteQuery, setNoteQuery] = useState("");
  const [editingNoteKey, setEditingNoteKey] = useState<string | null>(null);
  const [editingNoteDraft, setEditingNoteDraft] = useState("");

  // True client-verified offline packs ONLY (Fix #6!)
  const [packs, setPacks] = useState<Map<number, OfflinePackDTO>>(new Map());
  const [includeAudio, setIncludeAudio] = useState(false);
  const [offlineFilter, setOfflineFilter] = useState("");
  const [offlineJuz, setOfflineJuz] = useState<number>(0);
  const [progressMap, setProgressMap] = useState<Record<number, { pct: number; stage: string }>>({});
  const [appOffline, setAppOffline] = useState<OfflineStatus | null>(null);
  const [appProg, setAppProg] = useState<OfflineProgress | null>(null);
  const appAbort = useRef<AbortController | null>(null);
  const [storageInfo, setStorageInfo] = useState<{ usageMb: number; quotaMb: number } | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    listOfflineSurahPacks().then((stored) => {
      const m = new Map<number, OfflinePackDTO>();
      for (const p of stored) {
        m.set(p.surahId, {
          surahId: p.surahId,
          includeAudio: p.includeAudio,
          sizeKb: p.sizeKb,
          downloadedAt: p.downloadedAt,
        });
      }
      setPacks(m);
    });
    getAppOfflineStatus().then(setAppOffline);
    getStorageEstimate().then(setStorageInfo);
  }, []);

  const arClass = preferences.script === "indopak" ? "arabic-indopak" : "arabic-uthmani";
  const activeThread = threads.find((t) => t.id === activeThreadId) ?? threads[0] ?? null;

  // === Thread actions ===
  const handleCreateThread = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newThread.title.trim()) return;
    const res = await fetch("/api/threads", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(newThread),
    });
    if (res.ok) {
      const d = await res.json();
      setThreads(d.threads);
      setActiveThreadId(d.id);
      setNewThreadOpen(false);
      setNewThread({ title: "", description: "", tag: "Reflection" });
      showToast("Thread created", "success");
    }
  };

  const handleSaveThreadEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingThread) return;
    const res = await fetch("/api/threads", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(editingThread),
    });
    if (res.ok) {
      setThreads((await res.json()).threads);
      setEditingThread(null);
      showToast("Thread updated", "success");
    }
  };

  const handleDeleteThread = async (id: number) => {
    const res = await fetch(`/api/threads?id=${id}`, { method: "DELETE" });
    if (res.ok) {
      const d = await res.json();
      setThreads(d.threads);
      setActiveThreadId(d.threads[0]?.id ?? null);
      showToast("Thread deleted");
    }
  };

  const handleMoveItem = async (itemId: number, move: "up" | "down") => {
    const res = await fetch("/api/threads/items", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: itemId, move }),
    });
    if (res.ok) setThreads((await res.json()).threads);
  };

  const handleAddVerseToThread = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeThread || !addVerseKey.trim()) return;
    const res = await fetch("/api/threads/items", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ threadId: activeThread.id, verseKey: addVerseKey.trim(), note: addVerseNote.trim() }),
    });
    const data = await res.json();
    if (!res.ok) {
      showToast(data.error ?? "Could not add verse");
      return;
    }
    setThreads(data.threads);
    setAddVerseKey("");
    setAddVerseNote("");
    showToast("Verse linked", "success");
  };

  const handleSaveNote = async (itemId: number) => {
    const res = await fetch("/api/threads/items", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: itemId, note: editingNoteText }),
    });
    if (res.ok) {
      setThreads((await res.json()).threads);
      setEditingNoteId(null);
      showToast("Note updated", "success");
    }
  };

  const handleRemoveThreadItem = async (itemId: number) => {
    const res = await fetch(`/api/threads/items?id=${itemId}`, { method: "DELETE" });
    if (res.ok) setThreads((await res.json()).threads);
  };

  // === Bookmarks ===
  const filteredBookmarks = useMemo(() => {
    const q = bmQuery.trim().toLowerCase();
    if (!q) return bookmarks;
    return bookmarks.filter(
      (b) =>
        b.verseKey.includes(q) ||
        b.label.toLowerCase().includes(q) ||
        (b.verse?.surahName.toLowerCase().includes(q) ?? false) ||
        (b.verse?.translationEn.toLowerCase().includes(q) ?? false)
    );
  }, [bmQuery, bookmarks]);

  const saveBookmarkLabel = async (verseKey: string) => {
    const res = await fetch("/api/bookmarks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ verseKey, label: editingBmLabel, toggle: false }),
    });
    if (res.ok) {
      setBookmarks((await res.json()).bookmarks);
      setEditingBmKey(null);
      showToast("Bookmark label saved", "success");
    }
  };

  const readerHref = (verseKey: string, pageNumber?: number) => {
    const sid = verseKey.split(":")[0];
    return preferences.readingMode === "mushaf" && pageNumber
      ? `/reader?mode=mushaf&surah=${sid}&page=${pageNumber}`
      : `/reader?surah=${sid}&verse=${verseKey}`;
  };
  const noteFor = (verseKey: string) => notes.find((n) => n.verseKey === verseKey)?.note ?? "";

  const filteredNotes = useMemo(() => {
    const q = noteQuery.trim().toLowerCase();
    if (!q) return notes;
    return notes.filter(
      (n) =>
        n.verseKey.includes(q) ||
        n.note.toLowerCase().includes(q) ||
        (n.verse?.surahName.toLowerCase().includes(q) ?? false) ||
        (n.verse?.translationEn.toLowerCase().includes(q) ?? false)
    );
  }, [noteQuery, notes]);

  const saveNote = async (verseKey: string, text: string) => {
    const res = await fetch("/api/notes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ verseKey, note: text }),
    });
    if (!res.ok) { showToast("Couldn't save your note. Try again.", "gold"); return; }
    const trimmed = text.trim();
    setNotes((prev) => {
      if (!trimmed) return prev.filter((n) => n.verseKey !== verseKey);
      return prev.map((n) => (n.verseKey === verseKey ? { ...n, note: trimmed, updatedAt: new Date().toISOString() } : n));
    });
    setEditingNoteKey(null);
    showToast(trimmed ? "Note saved" : "Note removed", "success");
  };

  const removeBookmark = async (verseKey: string) => {
    setBookmarks((prev) => prev.filter((b) => b.verseKey !== verseKey));
    await fetch(`/api/bookmarks?verseKey=${encodeURIComponent(verseKey)}`, { method: "DELETE" });
    showToast(`Removed bookmark ${verseKey}`);
  };

  // === Vocab ===
  const filteredVocab = useMemo(
    () => (masteryFilter === "all" ? vocab : vocab.filter((v) => v.mastery === masteryFilter)),
    [vocab, masteryFilter]
  );
  const totalOccurrences = useMemo(() => vocab.reduce((sum, v) => sum + (v.rootFrequency || 0), 0), [vocab]);
  const updateVocab = async (id: number, mastery: VocabItemDTO["mastery"], incrementReview = false) => {
    const res = await fetch("/api/vocab", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, mastery, incrementReview }),
    });
    if (res.ok) setVocab((await res.json()).items);
  };
  const deleteVocab = async (id: number) => {
    setVocab((prev) => prev.filter((v) => v.id !== id));
    await fetch(`/api/vocab?id=${id}`, { method: "DELETE" });
  };

  // === Offline ===
  const handleDownloadPack = async (surahId: number) => {
    setProgressMap((p) => ({ ...p, [surahId]: { pct: 5, stage: "Starting…" } }));
    try {
      const pack = await downloadSurahPack(surahId, {
        includeAudio,
        includeVerseAudio: includeAudio,
        reciter: preferences.reciter,
        onProgress: (pct, stage) => setProgressMap((p) => ({ ...p, [surahId]: { pct, stage } })),
      });
      setPacks((prev) => {
        const next = new Map(prev);
        next.set(surahId, { surahId, includeAudio: pack.includeAudio, sizeKb: pack.sizeKb, downloadedAt: pack.downloadedAt });
        return next;
      });
      getStorageEstimate().then(setStorageInfo);
      showToast(`${pack.surah.nameTranslit} ready offline`, "success");
    } catch {
      showToast("Download failed");
    } finally {
      setProgressMap((p) => {
        const next = { ...p };
        delete next[surahId];
        return next;
      });
    }
  };

  const handleDownloadApp = async () => {
    const controller = new AbortController();
    appAbort.current = controller;
    setAppProg({ pct: 1, stage: "Starting", filesDone: 0, filesTotal: 1, mb: 0 });
    try {
      const status = await downloadAppOffline({ onProgress: setAppProg, signal: controller.signal });
      setAppOffline(status);
      getStorageEstimate().then(setStorageInfo);
      showToast("Tilawah is ready to use offline", "success");
    } catch (error) {
      if ((error as Error).name === "AbortError") showToast("Paused. Tap Resume to continue where you stopped.");
      else showToast("Download stopped. Check your connection and tap Resume.", "gold");
      setAppOffline(await getAppOfflineStatus());
    } finally {
      appAbort.current = null;
      setAppProg(null);
    }
  };

  const handleRemoveApp = async () => {
    await removeAppOffline();
    setAppOffline(await getAppOfflineStatus());
    getStorageEstimate().then(setStorageInfo);
    showToast("Offline copy removed");
  };

  const handleRemovePack = async (surahId: number) => {
    await removeSurahPack(surahId);
    setPacks((prev) => {
      const next = new Map(prev);
      next.delete(surahId);
      return next;
    });
    getStorageEstimate().then(setStorageInfo);
  };

  // Fix #7: Filter offline packs by OVERLAPPING page ranges so Juz 2 includes Al-Baqarah!
  const filteredOfflineSurahs = useMemo(() => {
    const jMeta = offlineJuz > 0 ? JUZ_META.find((j) => j.juz === offlineJuz) : null;
    const q = offlineFilter.trim().toLowerCase();
    return surahs.filter((s) => {
      if (jMeta && !(s.pageStart <= jMeta.endPage && s.pageEnd >= jMeta.startPage)) return false;
      if (!q) return true;
      const qc = q.replace(/[\s\-_'"`’]/g, "");
      return (
        String(s.id) === q ||
        s.nameTranslit.toLowerCase().includes(q) ||
        s.nameTranslit.toLowerCase().replace(/[\s\-_'"`’]/g, "").includes(qc) ||
        s.nameEnglish.toLowerCase().includes(q) ||
        s.nameArabic.includes(q)
      );
    });
  }, [offlineFilter, offlineJuz, surahs]);

  // === Backup & Export ===
  const handleExportJson = async () => {
    const res = await fetch("/api/backup");
    if (!res.ok) return;
    const text = await res.text();
    const blob = new Blob([text], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `tilawah-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast("Backup JSON downloaded", "success");
  };

  const handleImportJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      const res = await fetch("/api/backup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed),
      });
      if (res.ok) {
        showToast("Backup imported! Refreshing…", "success");
        window.location.reload();
      } else showToast("Couldn't import backup. Check your connection and try again.", "gold");
    } catch {
      showToast("Invalid backup JSON file");
    }
  };

  const totalKb = Array.from(packs.values()).reduce((s, p) => s + p.sizeKb, 0);
  const currentCard = filteredVocab.length > 0 ? filteredVocab[cardIdx % filteredVocab.length] : null;
  const reminders = preferences.remindersJson ?? { dailyWird: false, nightlyMulk: false, fridayKahf: false, time: "21:00" };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-6 sm:pt-8 space-y-6">
      <SectionBackLink href="/read" label="Read" />
      <div className="flex flex-col gap-4">
        <div>
          <p className="eyebrow">Your collection</p>
          <h1 className="mt-1.5 font-serif text-3xl sm:text-4xl font-medium tracking-tight text-ink">Library &amp; Continuity</h1>
          <p className="text-sm text-ink-muted mt-1">
            Threads, saved roots, bookmarks, offline downloads, backups, and gentle reminders.
          </p>
        </div>

        <div className="inline-flex items-center bg-wash p-1 rounded-full border border-line self-start overflow-x-auto max-w-full no-scrollbar scroll-fade-x">
          {(
            [
              ["threads", `Threads (${threads.length})`, Layers],
              ["vocab", `Roots (${vocab.length})`, Sparkles],
              ["bookmarks", `Bookmarks (${bookmarks.length})`, Bookmark],
              ["notes", `Notes (${notes.length})`, StickyNote],
              ["offline", `Offline (${packs.size})`, Download],
              ["backup", "Sync & Log", History],
            ] as const
          ).map(([key, label, Icon]) => (
            <button
              key={key}
              type="button"
              onClick={() => {
                setTab(key);
                window.history.replaceState(null, "", `/library?tab=${key}`);
              }}
              aria-pressed={tab === key}
              className={`inline-flex min-h-11 items-center gap-1.5 px-3 py-2 rounded-full text-xs font-semibold whitespace-nowrap ${
                tab === key ? "bg-surface text-accent shadow-2xs border border-line" : "text-ink-soft hover:text-ink"
              }`}
            >
              <Icon className="w-3.5 h-3.5" /> {label}
            </button>
          ))}
        </div>
      </div>

      <div className="hidden md:grid grid-cols-2 lg:grid-cols-4 gap-3" aria-label="Library summary">
        {([
          ["threads", "Threads", threads.length, "study collections", Layers, false],
          ["vocab", "Roots", vocab.length, "saved to learn", Sparkles, true],
          ["bookmarks", "Bookmarks", bookmarks.length, "saved verses", Bookmark, false],
          ["offline", "Offline", packs.size, "surah packs", Download, true],
        ] as const).map(([key, label, count, sub, Icon, gold]) => (
          <button
            key={key}
            type="button"
            onClick={() => { setTab(key); window.history.replaceState(null, "", `/library?tab=${key}`); }}
            className={`tile text-left ${gold ? "tile--gold" : ""} ${tab === key ? "!border-accent" : ""}`}
          >
            <span className="flex items-center justify-between">
              <span className="tile__icon !h-10 !w-10"><Icon className="w-[18px] h-[18px]" /></span>
              <span className="font-serif text-2xl font-semibold tabular-nums text-ink">{count}</span>
            </span>
            <span>
              <span className="block text-[13px] font-semibold text-ink">{label}</span>
              <span className="block text-xs text-ink-muted mt-0.5">{sub}</span>
            </span>
          </button>
        ))}
      </div>

      {/* === TAB 1: THREADS (with Edit + Reorder Up/Down — Fix #26!) === */}
      {tab === "threads" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-4 space-y-3">
            <button type="button" onClick={() => setNewThreadOpen(true)} className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-2xl bg-accent text-accent-ink text-xs font-semibold">
              <Plus className="w-4 h-4" /> New Study Thread
            </button>
            <div className="space-y-2">
              {threads.length === 0 && (
                <EmptyState art="threads" icon={Layers} title="No study threads yet" description="Threads group verses around a theme you’re studying, like patience or gratitude." />
              )}
              {threads.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setActiveThreadId(t.id)}
                  className={`w-full text-left rounded-2xl border p-4 space-y-1.5 ${
                    activeThread?.id === t.id ? "border-accent bg-accent-soft/45" : "border-line bg-surface hover:bg-wash/60"
                  }`}
                >
                  <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider">
                    <span className="text-gold">{t.tag}</span>
                    <span className="text-ink-muted normal-case tracking-normal">{t.items.length} verses</span>
                  </div>
                  <h3 className="font-serif text-base font-semibold text-ink">{t.title}</h3>
                  {t.description && <p className="text-xs text-ink-muted line-clamp-2">{t.description}</p>}
                </button>
              ))}
            </div>
          </div>

          <div className="lg:col-span-8">
            {activeThread ? (
              <div className="rounded-3xl card-calm p-5 sm:p-6 space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-line">
                  <div className="space-y-1 max-w-xl">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-gold">{activeThread.tag}</span>
                    <h2 className="font-serif text-2xl font-semibold text-ink">{activeThread.title}</h2>
                    {activeThread.description && <p className="text-xs sm:text-sm text-ink-muted">{activeThread.description}</p>}
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        setEditingThread({ id: activeThread.id, title: activeThread.title, description: activeThread.description, tag: activeThread.tag })
                      }
                      className="p-1.5 rounded-full border border-line text-ink-muted hover:text-accent"
                      title="Edit thread details"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <span className="text-xs text-ink-muted">Private · sharing unavailable</span>
                    <button type="button" onClick={() => void handleDeleteThread(activeThread.id)} className="p-1.5 rounded-full border border-line text-ink-muted hover:text-ink">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="space-y-4">
                  {activeThread.items.map((item, idx) => (
                    <div key={item.id} className="rounded-2xl border border-line bg-canvas/60 p-4 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="w-6 h-6 rounded-full bg-accent-soft text-accent text-[11px] font-bold flex items-center justify-center">{idx + 1}</span>
                          <Link href={`/reader?surah=${item.verseKey.split(":")[0]}&verse=${item.verseKey}`} className="text-xs font-semibold text-accent hover:underline inline-flex items-center gap-1">
                            {item.verse?.surahName} · {item.verseKey} <ArrowUpRight className="w-3 h-3" />
                          </Link>
                        </div>
                        <div className="flex items-center gap-0.5">
                          <button type="button" disabled={idx === 0} onClick={() => void handleMoveItem(item.id, "up")} className="p-1 text-ink-muted hover:text-accent disabled:opacity-30" title="Move up"><ArrowUp className="w-3.5 h-3.5" /></button>
                          <button type="button" disabled={idx === activeThread.items.length - 1} onClick={() => void handleMoveItem(item.id, "down")} className="p-1 text-ink-muted hover:text-accent disabled:opacity-30" title="Move down"><ArrowDown className="w-3.5 h-3.5" /></button>
                          <button type="button" onClick={() => void handleRemoveThreadItem(item.id)} className="p-1 text-ink-muted hover:text-ink"><X className="w-3.5 h-3.5" /></button>
                        </div>
                      </div>
                      {item.verse && (
                        <>
                          <p dir="rtl" className={`${arClass} text-xl sm:text-2xl text-ink text-right`}>
                            {preferences.script === "indopak" ? item.verse.textIndopak : item.verse.textUthmani}
                          </p>
                          <p className="font-serif text-sm text-ink-soft leading-relaxed">{item.verse.translationEn}</p>
                        </>
                      )}
                      {editingNoteId === item.id ? (
                        <div className="space-y-2">
                          <textarea rows={2} value={editingNoteText} onChange={(e) => setEditingNoteText(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-accent bg-surface text-xs text-ink" />
                          <div className="flex justify-end gap-2">
                            <button type="button" onClick={() => setEditingNoteId(null)} className="text-xs text-ink-muted">Cancel</button>
                            <button type="button" onClick={() => void handleSaveNote(item.id)} className="text-xs font-semibold px-3 py-1 rounded-lg bg-accent text-accent-ink">Save</button>
                          </div>
                        </div>
                      ) : (
                        <button type="button" onClick={() => { setEditingNoteId(item.id); setEditingNoteText(item.note); }} className="w-full text-left rounded-xl bg-surface border border-line/80 px-3 py-2 text-xs text-ink-soft hover:border-accent/40">
                          {item.note ? <span><strong className="text-gold">Note: </strong>{item.note}</span> : <span className="text-ink-muted italic">+ Add a reflection note…</span>}
                        </button>
                      )}
                    </div>
                  ))}
                </div>

                <form onSubmit={handleAddVerseToThread} className="rounded-2xl border border-dashed border-line-strong bg-wash/40 p-4 space-y-2.5">
                  <p className="text-xs font-semibold text-ink">Link another verse</p>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input type="text" required value={addVerseKey} onChange={(e) => setAddVerseKey(e.target.value)} placeholder="e.g. 13:28" className="sm:w-36 px-3 py-2 rounded-xl border border-line bg-surface text-xs font-mono text-ink" />
                    <input type="text" value={addVerseNote} onChange={(e) => setAddVerseNote(e.target.value)} placeholder="Note (optional)…" className="flex-1 px-3 py-2 rounded-xl border border-line bg-surface text-xs text-ink" />
                    <button type="submit" className="px-4 py-2 rounded-xl bg-accent text-accent-ink text-xs font-semibold">Add</button>
                  </div>
                </form>
              </div>
            ) : (
              <div className="rounded-3xl card-calm p-12 text-center text-sm text-ink-muted">Create your first study thread.</div>
            )}
          </div>
        </div>
      )}

      {/* === TAB 2: ROOTS & VOCAB === */}
      {tab === "vocab" && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="grid grid-cols-3 gap-3 flex-1 min-w-[260px]">
              <div className="rounded-2xl card-calm p-3.5"><p className="text-[10px] uppercase text-ink-muted font-semibold">Saved</p><p className="font-serif text-2xl font-semibold text-ink">{vocab.length}</p></div>
              <div className="rounded-2xl card-calm p-3.5"><p className="text-[10px] uppercase text-ink-muted font-semibold">Mastered</p><p className="font-serif text-2xl font-semibold text-accent">{vocab.filter((v) => v.mastery === "mastered").length}</p></div>
              <div className="rounded-2xl card-calm p-3.5"><p className="text-[10px] uppercase text-ink-muted font-semibold">Occurrences</p><p className="font-serif text-2xl font-semibold text-gold tabular-nums">{totalOccurrences.toLocaleString()}×</p></div>
            </div>
            <Link href="/roots" className="px-4 py-2.5 rounded-full bg-gold-soft text-gold border border-gold-line text-xs font-semibold hover:bg-gold hover:text-white transition-colors">
              Browse all 1,651 roots →
            </Link>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5">
              {(["all", "learning", "reviewing", "mastered"] as const).map((m) => (
                <button key={m} type="button" onClick={() => { setMasteryFilter(m); setCardIdx(0); setCardFlipped(false); }} className={`px-3 py-1.5 rounded-full text-xs font-medium capitalize border ${masteryFilter === m ? "bg-accent text-accent-ink border-accent" : "bg-surface text-ink-soft border-line"}`}>
                  {m}
                </button>
              ))}
            </div>
            {filteredVocab.length > 0 && (
              <button type="button" onClick={() => { setFlashcardMode((f) => !f); setCardFlipped(false); }} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold bg-accent text-accent-ink">
                <RotateCw className="w-3.5 h-3.5" /> {flashcardMode ? "Grid view" : "Flashcards"}
              </button>
            )}
          </div>

          {flashcardMode && currentCard ? (
            <div className="max-w-lg mx-auto space-y-4">
              <button type="button" onClick={() => setCardFlipped((f) => !f)} className="w-full min-h-[260px] rounded-3xl card-calm p-8 flex flex-col items-center justify-center text-center gap-4">
                <span className="text-[11px] uppercase text-ink-muted">Card {(cardIdx % filteredVocab.length) + 1} / {filteredVocab.length}</span>
                {!cardFlipped ? (
                  <>
                    <span className="arabic-display text-5xl font-bold text-ink">{currentCard.rootArabic}</span>
                    <span className="text-xs font-mono text-ink-muted">{currentCard.rootLatin}</span>
                    <span className="arabic-uthmani text-2xl text-accent">{currentCard.sampleWordUthmani}</span>
                  </>
                ) : (
                  <>
                    <p className="font-serif text-2xl font-semibold text-ink">{currentCard.rootMeaning}</p>
                    <span className="text-xs font-semibold px-3 py-1 rounded-full bg-gold-soft text-gold">{currentCard.rootFrequency}× in Quran</span>
                    <p className="text-xs text-ink-soft">{currentCard.sampleTranslit} — {currentCard.sampleMeaningEn}</p>
                  </>
                )}
              </button>
              <div className="grid grid-cols-3 gap-2">
                {([["learning", "Again"], ["reviewing", "Reviewing"], ["mastered", "Mastered"]] as const).map(([lvl, lbl]) => (
                  <button key={lvl} type="button" onClick={async () => { await updateVocab(currentCard.id, lvl, true); setCardFlipped(false); setCardIdx((i) => i + 1); }} className={`py-2.5 rounded-xl text-xs font-semibold border ${lvl === "mastered" ? "bg-accent text-accent-ink border-accent" : "bg-surface text-ink-soft border-line"}`}>
                    {lbl}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {filteredVocab.map((item) => (
                <div key={item.id} className="rounded-2xl card-calm p-4 flex flex-col justify-between gap-3">
                  <div className="space-y-2">
                    <div className="flex items-start justify-between">
                      <Link href={`/roots/detail/?root=${encodeURIComponent(item.rootArabic.replace(/\s+/g, ""))}`} className="hover:text-accent">
                        <span className="arabic-display text-2xl font-bold text-ink">{item.rootArabic}</span>
                        <span className="ml-2 text-[11px] font-mono text-ink-muted">{item.rootLatin}</span>
                      </Link>
                      <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-gold-soft text-gold tabular-nums">{item.rootFrequency}×</span>
                    </div>
                    <p className="text-sm font-medium text-ink">{item.rootMeaning}</p>
                  </div>
                  <div className="flex items-center justify-between pt-2 border-t border-line/70">
                    <select value={item.mastery} onChange={(e) => void updateVocab(item.id, e.target.value as VocabItemDTO["mastery"])} className="text-[11px] font-semibold px-2 py-1 rounded-lg bg-wash border border-line text-ink">
                      <option value="learning">Learning</option>
                      <option value="reviewing">Reviewing</option>
                      <option value="mastered">Mastered</option>
                    </select>
                    <button type="button" onClick={() => void deleteVocab(item.id)} className="p-1 text-ink-muted hover:text-ink"><Trash2 className="w-3.5 h-3.5" /></button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* === TAB 3: BOOKMARKS (Search + Editable Labels — Fix #26!) === */}
      {tab === "bookmarks" && (
        <div className="space-y-4">
          <div className="relative max-w-md">
            <Search className="w-4 h-4 text-ink-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input type="text" value={bmQuery} onChange={(e) => setBmQuery(e.target.value)} placeholder="Search bookmarks by key, label, or word…" className="w-full pl-9 pr-3 py-2 rounded-full border border-line bg-surface text-xs text-ink" />
          </div>
          {filteredBookmarks.length === 0 ? (
            bookmarks.length === 0 ? (
              <EmptyState art="bookmark" icon={Bookmark} title="No bookmarks yet" description="Tap the bookmark icon on any verse in the Reader and it will be saved here." actionHref="/reader?surah=1" actionLabel="Open the Reader" />
            ) : (
              <EmptyState art="search" icon={Search} title="No matching bookmarks" description="Try a different word, verse key or label." />
            )
          ) : (
            filteredBookmarks.map((b) => (
              <div key={b.id} className="rounded-2xl card-calm p-5 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link href={readerHref(b.verseKey, b.verse?.pageNumber)} className="text-xs font-semibold text-accent hover:underline inline-flex items-center gap-1">
                      {b.verse?.surahName} · {b.verseKey} <ArrowUpRight className="w-3 h-3" />
                    </Link>
                    {editingBmKey === b.verseKey ? (
                      <form onSubmit={(e) => { e.preventDefault(); void saveBookmarkLabel(b.verseKey); }} className="inline-flex items-center gap-1">
                        <input type="text" value={editingBmLabel} onChange={(e) => setEditingBmLabel(e.target.value)} className="px-2 py-0.5 rounded-md border border-accent bg-canvas text-[11px] text-ink" />
                        <button type="submit" className="text-[11px] font-semibold text-accent">Save</button>
                      </form>
                    ) : (
                      <button type="button" onClick={() => { setEditingBmKey(b.verseKey); setEditingBmLabel(b.label); }} className="text-[11px] px-2 py-0.5 rounded-full bg-wash text-ink-muted hover:text-accent">
                        {b.label || "+ add label"}
                      </button>
                    )}
                  </div>
                  <button type="button" onClick={() => void removeBookmark(b.verseKey)} className="p-1.5 rounded-lg text-ink-muted hover:text-ink"><Trash2 className="w-4 h-4" /></button>
                </div>
                {b.verse && (
                  <>
                    <p dir="rtl" className={`${arClass} text-2xl text-ink text-right`}>{b.verse.textUthmani}</p>
                    <p className="font-serif text-sm text-ink-soft leading-relaxed">{b.verse.translationEn}</p>
                  </>
                )}
                {noteFor(b.verseKey) && (
                  <p className="rounded-xl bg-gold-soft/70 px-3 py-2 text-xs text-ink"><span className="font-semibold text-gold">Your note · </span>{noteFor(b.verseKey)}</p>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {tab === "notes" && (
        <div className="space-y-4">
          <div className="relative max-w-md">
            <Search className="w-4 h-4 text-ink-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input type="text" value={noteQuery} onChange={(e) => setNoteQuery(e.target.value)} placeholder="Search your notes…" aria-label="Search notes" className="w-full pl-9 pr-3 py-2 rounded-full border border-line bg-surface text-xs text-ink" />
          </div>
          {filteredNotes.length === 0 ? (
            notes.length === 0 ? (
              <EmptyState art="bookmark" icon={StickyNote} title="No notes yet" description="Open a verse in the Reader and tap the note icon to write a private reflection. It will appear here." actionHref="/reader?surah=1" actionLabel="Open the Reader" />
            ) : (
              <EmptyState art="search" icon={Search} title="No matching notes" description="Try a different word or verse key." />
            )
          ) : (
            filteredNotes.map((n) => (
              <div key={n.id} className="rounded-2xl card-calm p-5 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Link href={readerHref(n.verseKey, n.verse?.pageNumber)} className="text-xs font-semibold text-accent hover:underline inline-flex items-center gap-1">
                    {n.verse?.surahName ?? "Verse"} · {n.verseKey} <ArrowUpRight className="w-3 h-3" />
                  </Link>
                  <span className="text-[11px] text-ink-muted">{formatRelativeTime(n.updatedAt)}</span>
                </div>
                {n.verse && <p dir="rtl" className={`${arClass} text-xl text-ink text-right line-clamp-2`}>{n.verse.textUthmani}</p>}
                {editingNoteKey === n.verseKey ? (
                  <form onSubmit={(e) => { e.preventDefault(); void saveNote(n.verseKey, editingNoteDraft); }} className="space-y-2">
                    <textarea value={editingNoteDraft} onChange={(e) => setEditingNoteDraft(e.target.value)} rows={3} autoFocus aria-label={`Note for ${n.verseKey}`} className="w-full rounded-xl border border-accent bg-canvas p-3 text-sm text-ink" />
                    <div className="flex gap-2">
                      <button type="submit" className="rounded-full bg-accent px-4 py-1.5 text-xs font-semibold text-accent-ink">Save</button>
                      <button type="button" onClick={() => setEditingNoteKey(null)} className="rounded-full border border-line px-4 py-1.5 text-xs font-semibold text-ink-soft">Cancel</button>
                    </div>
                  </form>
                ) : (
                  <div className="flex items-start justify-between gap-3">
                    <p className="whitespace-pre-wrap text-sm leading-relaxed text-ink-soft">{n.note}</p>
                    <div className="flex shrink-0 gap-1">
                      <button type="button" onClick={() => { setEditingNoteKey(n.verseKey); setEditingNoteDraft(n.note); }} className="rounded-lg p-1.5 text-ink-muted hover:text-accent" aria-label="Edit note"><Pencil className="w-4 h-4" /></button>
                      <button type="button" onClick={() => void saveNote(n.verseKey, "")} className="rounded-lg p-1.5 text-ink-muted hover:text-ink" aria-label="Delete note"><Trash2 className="w-4 h-4" /></button>
                    </div>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {/* === TAB 4: OFFLINE PACKS (Full Quran Text + Storage Meter + Fixed Juz Filter!) === */}
      {tab === "offline" && (
        <div className="space-y-5">
          <div className="rounded-3xl card-calm p-5 sm:p-6 space-y-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
                  <span className="inline-flex items-center gap-1 text-accent bg-accent-soft px-2.5 py-0.5 rounded-full">
                    {isOnline ? <Wifi className="w-3 h-3" /> : <WifiOff className="w-3 h-3" />}
                    {isOnline ? "Online" : "Offline Mode"}
                  </span>
                  <span className="inline-flex items-center gap-1 text-ink-soft bg-wash px-2.5 py-0.5 rounded-full">
                    <HardDrive className="w-3 h-3" />
                    {packs.size} packs ({totalKb >= 1024 ? `${(totalKb / 1024).toFixed(1)} MB` : `${totalKb} KB`})
                  </span>
                  {storageInfo && (
                    <span className="text-[11px] text-ink-muted font-normal">
                      Device storage used: {storageInfo.usageMb} MB / {storageInfo.quotaMb} MB
                    </span>
                  )}
                  {swReady && <span className="text-[11px] text-accent">· SW ready</span>}
                </div>
                <p className="text-xs sm:text-sm text-ink-soft">
                  Audio downloads cache full-Surah MP3s and Hifz per-verse MP3s with HTTP Range support so playback seeks smoothly offline.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3 shrink-0">
                <label className="inline-flex items-center gap-2 text-xs font-medium text-ink cursor-pointer">
                  <input type="checkbox" checked={includeAudio} onChange={(e) => setIncludeAudio(e.target.checked)} className="accent-[var(--accent-primary)]" />
                  Include audio MP3s
                </label>
                {canInstallPwa && (
                  <button type="button" onClick={installPwa} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-accent text-accent-ink text-xs font-semibold">
                    <Smartphone className="w-3.5 h-3.5" /> Install App
                  </button>
                )}
              </div>
            </div>

            {/* Whole app offline: pages, Mushaf, Quran text, search and roots */}
            <div className="rounded-2xl border border-gold-line/70 bg-gold-soft/50 p-4 space-y-3" aria-live="polite">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-ink">
                    {appOffline?.ready ? "Tilawah works offline" : "Use Tilawah without internet"}
                  </p>
                  <p className="text-xs text-ink-soft">
                    {!offlineSupported()
                      ? "This browser cannot save the app for offline use."
                      : appProg
                        ? `${appProg.stage} · ${appProg.mb} MB so far`
                        : appOffline?.ready
                          ? `The reader, Mushaf, all 114 surahs, search and roots are saved on this device (${appOffline.mb} MB).`
                          : appOffline && appOffline.filesCached > 0
                            ? `Partly saved: ${appOffline.filesCached} of ${appOffline.filesTotal} Quran files.`
                            : "Saves the app, the Mushaf, all 114 surahs, search and roots. About 25 MB of storage. Audio is downloaded per surah below."}
                  </p>
                </div>
                {offlineSupported() && (
                  <div className="flex shrink-0 items-center gap-2">
                    {appProg ? (
                      <button type="button" onClick={() => appAbort.current?.abort()} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-line bg-surface text-xs font-semibold text-ink">
                        Pause
                      </button>
                    ) : appOffline?.ready ? (
                      <>
                        <button type="button" onClick={() => void handleDownloadApp()} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-line bg-surface text-xs font-semibold text-ink">Update</button>
                        <button type="button" onClick={() => void handleRemoveApp()} className="px-3 py-2 text-xs font-semibold text-ink-muted hover:text-ink">Remove</button>
                      </>
                    ) : (
                      <button type="button" onClick={() => void handleDownloadApp()} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-gold text-white text-xs font-semibold">
                        <Download className="w-3.5 h-3.5" />
                        {appOffline && appOffline.filesCached > 0 ? "Resume" : "Save for offline"}
                      </button>
                    )}
                  </div>
                )}
              </div>
              {appProg && (
                <div className="space-y-1.5">
                  <div className="h-2 overflow-hidden rounded-full bg-surface" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={appProg.pct} aria-label="Offline download progress">
                    <div className="h-full rounded-full bg-gold transition-[width] duration-300" style={{ width: `${appProg.pct}%` }} />
                  </div>
                  <div className="flex justify-between text-[11px] text-ink-soft">
                    <span>{appProg.stage === "Saving the Quran" ? `${appProg.filesDone} of ${appProg.filesTotal} files` : appProg.stage}</span>
                    <span>{appProg.pct}%</span>
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-sm">
              <Search className="w-4 h-4 text-ink-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input type="text" value={offlineFilter} onChange={(e) => setOfflineFilter(e.target.value)} placeholder="Filter 114 Surahs…" className="w-full pl-9 pr-3 py-2 rounded-full border border-line bg-surface text-xs text-ink" />
            </div>
            <select
              aria-label="Filter by Juz"
              value={offlineJuz}
              onChange={(e) => setOfflineJuz(Number(e.target.value))}
              className="px-3 py-2 rounded-full border border-line bg-surface text-xs text-ink"
            >
              <option value={0}>All 30 Juz ({surahs.length} Surahs)</option>
              {JUZ_META.map((j) => (
                <option key={j.juz} value={j.juz}>Juz {j.juz} (p.{j.startPage}–{j.endPage})</option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {filteredOfflineSurahs.map((s) => {
              const pack = packs.get(s.id);
              const prog = progressMap[s.id];
              return (
                <div key={s.id} className="rounded-2xl border border-line bg-surface p-4 flex flex-col justify-between gap-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="w-8 h-8 rounded-lg bg-wash text-xs font-mono font-semibold text-accent flex items-center justify-center shrink-0">{s.id}</span>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-ink truncate">{s.nameTranslit}</p>
                        <p className="text-[11px] text-ink-muted">p.{s.pageStart}–{s.pageEnd} · {s.totalVerses} ayahs</p>
                      </div>
                    </div>
                    <span className="arabic-display leading-none text-lg font-bold text-ink shrink-0">{s.nameArabic}</span>
                  </div>
                  {prog ? (
                    <div className="space-y-1">
                      <div className="flex justify-between text-[11px] text-accent"><span>{prog.stage}</span><span>{prog.pct}%</span></div>
                      <div className="h-1.5 rounded-full bg-wash overflow-hidden"><div className="h-full bg-accent" style={{ width: `${prog.pct}%` }} /></div>
                    </div>
                  ) : pack ? (
                    <div className="flex items-center justify-between text-xs">
                      <span className="inline-flex items-center gap-1 text-accent font-medium"><Check className="w-3.5 h-3.5" /> Saved ({pack.sizeKb} KB{pack.includeAudio ? " + audio" : ""})</span>
                      <button type="button" onClick={() => void handleRemovePack(s.id)} className="text-[11px] text-ink-muted hover:text-ink">Remove</button>
                    </div>
                  ) : (
                    <button type="button" onClick={() => void handleDownloadPack(s.id)} className="w-full py-1.5 rounded-xl border border-line bg-canvas hover:bg-accent-soft hover:text-accent text-xs font-medium text-ink-soft inline-flex items-center justify-center gap-1.5">
                      <Download className="w-3.5 h-3.5" /> Download pack
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* === TAB 5: BACKUP, SYNC CODE, READING LOG & REMINDERS (Features #42 & #43) === */}
      {tab === "backup" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="rounded-3xl card-calm p-6 space-y-4">
            <h2 className="font-serif text-xl font-semibold text-ink">Backup &amp; Cross-Device Sync</h2>
            <p className="text-xs text-ink-muted leading-relaxed">Sign in with the same Firebase account on each device to load your workspace. Guest data stays on this device and is not automatically imported.</p>
            <Link href="/account" className="text-xs font-semibold text-accent underline">Manage account</Link>
            <div className="flex flex-wrap gap-2 pt-2 border-t border-line">
              <button type="button" onClick={() => void handleExportJson()} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-accent text-accent-ink text-xs font-semibold">
                <Download className="w-3.5 h-3.5" /> Export JSON Backup
              </button>
              <button type="button" onClick={() => fileInputRef.current?.click()} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-line bg-surface text-xs font-semibold text-ink">
                <Upload className="w-3.5 h-3.5" /> Import JSON
              </button>
              <input ref={fileInputRef} type="file" accept="application/json" onChange={handleImportJson} className="hidden" />
            </div>
          </div>

          <div className="space-y-6">
            {/* Gentle Reminders */}
            <div className="rounded-3xl card-calm p-6 space-y-3 text-xs">
              <h2 className="font-serif text-xl font-semibold text-ink flex items-center gap-2">
                <Bell className="w-4 h-4 text-gold" /> Gentle Reminders
              </h2>
              <p className="text-ink-muted">Optional soft nudges, with no guilt. They appear on Home at your chosen time while Tilawah is open, and as a device notification if you allow it. Missing a day just starts a fresh streak.</p>
              {(
                [
                  ["dailyWird", "Daily mindful reading wird"],
                  ["nightlyMulk", "Surah Al-Mulk before sleep"],
                  ["fridayKahf", "Surah Al-Kahf on Fridays"],
                ] as const
              ).map(([key, label]) => (
                <label key={key} className="flex items-center justify-between py-1.5 cursor-pointer">
                  <span className="font-medium text-ink">{label}</span>
                  <input
                    type="checkbox"
                    checked={reminders[key]}
                    onChange={(e) => {
                      updatePreferences({ remindersJson: { ...reminders, [key]: e.target.checked } });
                      if (e.target.checked && typeof Notification !== "undefined" && Notification.permission === "default") {
                        Notification.requestPermission().catch(() => {});
                      }
                    }}
                    className="accent-[var(--accent-primary)]"
                  />
                </label>
              ))}
              <div className="flex items-center justify-between pt-2 border-t border-line">
                <span className="text-ink-soft">Preferred reminder time</span>
                <input
                  type="time"
                  value={reminders.time}
                  onChange={(e) => updatePreferences({ remindersJson: { ...reminders, time: e.target.value } })}
                  className="px-2.5 py-1 rounded-lg border border-line bg-canvas text-xs text-ink"
                />
              </div>
            </div>

            {/* Calm Weekly Reading History */}
            <div className="rounded-3xl card-calm p-6 space-y-3">
              <h2 className="font-serif text-xl font-semibold text-ink">Recent Reading Log</h2>
              {initialLog.length === 0 ? (
                <p className="text-xs text-ink-muted">Your reading moments will appear here gently as you read.</p>
              ) : (
                <div className="space-y-1.5 text-xs">
                  {initialLog.map((entry) => (
                    <div key={entry.date} className="flex items-center justify-between px-3 py-2 rounded-xl bg-canvas border border-line">
                      <span className="font-mono text-ink-soft">{entry.date}</span>
                      <span className="text-ink-muted">{entry.versesRead} verses · {entry.pagesRead} pages</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* New / Edit Thread Modals */}
      {newThreadOpen && (
        <div className="responsive-modal-viewport fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs" onClick={() => setNewThreadOpen(false)}>
          <form onSubmit={handleCreateThread} className="responsive-modal-panel w-full max-w-md rounded-2xl border border-line bg-surface-elevated dock-shadow overflow-hidden" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between px-5 py-4 border-b border-line"><h3 className="font-serif text-lg font-semibold text-ink">New Study Thread</h3><button type="button" onClick={() => setNewThreadOpen(false)} className="p-1 text-ink-muted"><X className="w-4 h-4" /></button></div>
            <div className="p-5 space-y-3">
              <input type="text" required value={newThread.title} onChange={(e) => setNewThread({ ...newThread, title: e.target.value })} placeholder="Title" className="w-full px-3 py-2 rounded-xl border border-line bg-canvas text-sm text-ink" />
              <select value={newThread.tag} onChange={(e) => setNewThread({ ...newThread, tag: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-line bg-canvas text-xs text-ink"><option>Reflection</option><option>Khutbah</option><option>Dua</option><option>Hifz</option><option>Study</option></select>
              <textarea rows={3} value={newThread.description} onChange={(e) => setNewThread({ ...newThread, description: e.target.value })} placeholder="Description…" className="w-full px-3 py-2 rounded-xl border border-line bg-canvas text-xs text-ink resize-none" />
            </div>
            <div className="flex justify-end gap-2 px-5 py-3.5 bg-wash/50 border-t border-line"><button type="button" onClick={() => setNewThreadOpen(false)} className="px-3 py-1.5 text-xs">Cancel</button><button type="submit" className="px-4 py-1.5 rounded-xl bg-accent text-accent-ink text-xs font-semibold">Create</button></div>
          </form>
        </div>
      )}

      {editingThread && (
        <div className="responsive-modal-viewport fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs" onClick={() => setEditingThread(null)}>
          <form onSubmit={handleSaveThreadEdit} className="responsive-modal-panel w-full max-w-md rounded-2xl border border-line bg-surface-elevated dock-shadow overflow-hidden" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between px-5 py-4 border-b border-line"><h3 className="font-serif text-lg font-semibold text-ink">Edit Thread</h3><button type="button" onClick={() => setEditingThread(null)} className="p-1 text-ink-muted"><X className="w-4 h-4" /></button></div>
            <div className="p-5 space-y-3">
              <input type="text" required value={editingThread.title} onChange={(e) => setEditingThread({ ...editingThread, title: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-line bg-canvas text-sm text-ink" />
              <select value={editingThread.tag} onChange={(e) => setEditingThread({ ...editingThread, tag: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-line bg-canvas text-xs text-ink"><option>Reflection</option><option>Khutbah</option><option>Dua</option><option>Hifz</option><option>Study</option></select>
              <textarea rows={3} value={editingThread.description} onChange={(e) => setEditingThread({ ...editingThread, description: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-line bg-canvas text-xs text-ink resize-none" />
            </div>
            <div className="flex justify-end gap-2 px-5 py-3.5 bg-wash/50 border-t border-line"><button type="button" onClick={() => setEditingThread(null)} className="px-3 py-1.5 text-xs">Cancel</button><button type="submit" className="px-4 py-1.5 rounded-xl bg-accent text-accent-ink text-xs font-semibold">Save</button></div>
          </form>
        </div>
      )}
    </div>
  );
}
