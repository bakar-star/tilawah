"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpRight,
  Bell,
  Bookmark,
  Check,
  Copy,
  Download,
  Edit3,
  ExternalLink,
  Globe,
  HardDrive,
  History,
  Layers,
  Loader2,
  Lock,
  Plus,
  RotateCw,
  Search,
  Smartphone,
  Sparkles,
  Trash2,
  Upload,
  Wifi,
  WifiOff,
  X,
} from "lucide-react";
import {
  JUZ_META,
  type BookmarkDTO,
  type OfflinePackDTO,
  type ReadingLogDTO,
  type SurahDTO,
  type ThreadDTO,
  type VocabItemDTO,
} from "@/lib/types";
import {
  downloadEntireQuranText,
  downloadSurahPack,
  getFullQuranBundleMeta,
  getStorageEstimate,
  listOfflineSurahPacks,
  removeSurahPack,
} from "@/lib/offline-store";
import { useTilawah } from "./TilawahProvider";

type LibTab = "threads" | "vocab" | "bookmarks" | "offline" | "backup";

export function LibraryClient({
  initialTab,
  initialThreads,
  initialVocab,
  initialBookmarks,
  initialLog,
  surahs,
}: {
  initialTab: LibTab;
  initialThreads: ThreadDTO[];
  initialVocab: VocabItemDTO[];
  initialBookmarks: BookmarkDTO[];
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
  const [copiedSlug, setCopiedSlug] = useState<string | null>(null);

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

  // True client-verified offline packs ONLY (Fix #6!)
  const [packs, setPacks] = useState<Map<number, OfflinePackDTO>>(new Map());
  const [includeAudio, setIncludeAudio] = useState(false);
  const [offlineFilter, setOfflineFilter] = useState("");
  const [offlineJuz, setOfflineJuz] = useState<number>(0);
  const [progressMap, setProgressMap] = useState<Record<number, { pct: number; stage: string }>>({});
  const [fullBundleMeta, setFullBundleMeta] = useState<{ sizeKb: number; verseCount: number; cachedAt: string } | null>(null);
  const [bundleProg, setBundleProg] = useState<{ pct: number; stage: string } | null>(null);
  const [storageInfo, setStorageInfo] = useState<{ usageMb: number; quotaMb: number } | null>(null);

  // Backup / Sync code
  const [syncInput, setSyncInput] = useState("");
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
    getFullQuranBundleMeta().then(setFullBundleMeta);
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

  const handleTogglePublic = async (t: ThreadDTO) => {
    const res = await fetch("/api/threads", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: t.id, isPublic: !t.isPublic }),
    });
    if (res.ok) {
      setThreads((await res.json()).threads);
      showToast(!t.isPublic ? "Share link enabled (read-only)" : "Thread is now private");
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

  const handleCopyShare = async (slug: string) => {
    const url = `${window.location.origin}/threads/share/${slug}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedSlug(slug);
      showToast("Read-only share link copied", "success");
      window.setTimeout(() => setCopiedSlug(null), 2000);
    } catch {
      showToast(url);
    }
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

  const handleDownloadFullText = async () => {
    setBundleProg({ pct: 10, stage: "Starting…" });
    try {
      const meta = await downloadEntireQuranText((pct, stage) => setBundleProg({ pct, stage }));
      setFullBundleMeta(meta);
      getStorageEstimate().then(setStorageInfo);
      showToast(`Entire Quran (${meta.verseCount} verses) saved offline!`, "success");
    } catch {
      showToast("Could not download Quran bundle");
    } finally {
      setBundleProg(null);
    }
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
      }
    } catch {
      showToast("Invalid backup JSON file");
    }
  };

  const handleApplySyncCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!syncInput.trim()) return;
    const res = await fetch("/api/backup", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ syncCode: syncInput.trim(), switchOnly: true }),
    });
    if (res.ok) {
      showToast("Switched workspace! Reloading…", "success");
      window.location.reload();
    } else {
      showToast("Invalid sync code");
    }
  };

  const totalKb = Array.from(packs.values()).reduce((s, p) => s + p.sizeKb, 0);
  const currentCard = filteredVocab.length > 0 ? filteredVocab[cardIdx % filteredVocab.length] : null;
  const reminders = preferences.remindersJson ?? { dailyWird: false, nightlyMulk: false, fridayKahf: false, time: "21:00" };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-6 sm:pt-8 space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl font-semibold text-ink">Library &amp; Continuity</h1>
          <p className="text-sm text-ink-muted mt-1">
            Threads, saved roots, bookmarks, offline downloads, backups, and gentle reminders.
          </p>
        </div>

        <div className="inline-flex items-center bg-wash p-1 rounded-full border border-line self-start md:self-auto overflow-x-auto max-w-full">
          {(
            [
              ["threads", `Threads (${threads.length})`, Layers],
              ["vocab", `Roots (${vocab.length})`, Sparkles],
              ["bookmarks", `Bookmarks (${bookmarks.length})`, Bookmark],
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
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap ${
                tab === key ? "bg-surface text-accent shadow-2xs border border-line" : "text-ink-soft hover:text-ink"
              }`}
            >
              <Icon className="w-3.5 h-3.5" /> {label}
            </button>
          ))}
        </div>
      </div>

      {/* === TAB 1: THREADS (with Edit + Reorder Up/Down — Fix #26!) === */}
      {tab === "threads" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-4 space-y-3">
            <button type="button" onClick={() => setNewThreadOpen(true)} className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-2xl bg-accent text-accent-ink text-xs font-semibold">
              <Plus className="w-4 h-4" /> New Study Thread
            </button>
            <div className="space-y-2">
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
                    <button type="button" onClick={() => void handleTogglePublic(activeThread)} className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full border border-line bg-canvas text-xs font-medium text-ink-soft">
                      {activeThread.isPublic ? <><Globe className="w-3.5 h-3.5 text-accent" /> Public</> : <><Lock className="w-3.5 h-3.5" /> Private</>}
                    </button>
                    {activeThread.isPublic && (
                      <>
                        <button type="button" onClick={() => void handleCopyShare(activeThread.shareSlug)} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-accent-soft text-accent text-xs font-semibold">
                          {copiedSlug === activeThread.shareSlug ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />} Share
                        </button>
                        <Link href={`/threads/share/${activeThread.shareSlug}`} className="p-1.5 rounded-full border border-line text-ink-muted hover:text-accent">
                          <ExternalLink className="w-3.5 h-3.5" />
                        </Link>
                      </>
                    )}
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
                      <Link href={`/roots/${encodeURIComponent(item.rootArabic.replace(/\s+/g, ""))}`} className="hover:text-accent">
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
            <div className="rounded-3xl card-calm p-12 text-center text-sm text-ink-muted">No matching bookmarks.</div>
          ) : (
            filteredBookmarks.map((b) => (
              <div key={b.id} className="rounded-2xl card-calm p-5 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link href={`/reader?surah=${b.verseKey.split(":")[0]}&verse=${b.verseKey}`} className="text-xs font-semibold text-accent hover:underline inline-flex items-center gap-1">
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

            {/* One-Tap Entire Quran Text Download (Feature #38!) */}
            <div className="rounded-2xl bg-gold-soft/50 border border-gold-line/70 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-ink">Download Entire Quran Text (All 114 Surahs)</p>
                <p className="text-xs text-ink-soft">
                  {fullBundleMeta
                    ? `Saved locally · ${fullBundleMeta.verseCount} verses (${(fullBundleMeta.sizeKb / 1024).toFixed(1)} MB)`
                    : "Uthmani, IndoPak, Warsh, Tajweed & Sahih translation (~5 MB total)."}
                </p>
              </div>
              <button
                type="button"
                disabled={Boolean(bundleProg)}
                onClick={() => void handleDownloadFullText()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-gold text-white text-xs font-semibold shrink-0 disabled:opacity-60"
              >
                {bundleProg ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : fullBundleMeta ? <Check className="w-3.5 h-3.5" /> : <Download className="w-3.5 h-3.5" />}
                {bundleProg ? bundleProg.stage : fullBundleMeta ? "Refresh bundle" : "Download all 114"}
              </button>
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
            <p className="text-xs text-ink-muted leading-relaxed">
              Your workspace is private to this browser with zero signup. Export a full JSON backup anytime, or paste your anonymous sync code on another device to access the same notes, threads, Hifz ranges, and Salah plan.
            </p>
            <div className="rounded-2xl bg-canvas border border-line p-3.5 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[10px] uppercase tracking-wider text-ink-muted font-semibold">Your Anonymous Sync Code</p>
                <p className="text-xs font-mono font-semibold text-ink truncate mt-0.5">{preferences.workspaceId}</p>
              </div>
              <button
                type="button"
                onClick={async () => {
                  await navigator.clipboard.writeText(preferences.workspaceId).catch(() => {});
                  showToast("Sync code copied", "success");
                }}
                className="px-3 py-1.5 rounded-full bg-accent-soft text-accent text-xs font-semibold shrink-0"
              >
                Copy
              </button>
            </div>
            <form onSubmit={handleApplySyncCode} className="flex gap-2">
              <input type="text" value={syncInput} onChange={(e) => setSyncInput(e.target.value)} placeholder="Paste sync code from another device…" className="flex-1 px-3 py-2 rounded-xl border border-line bg-canvas text-xs font-mono text-ink" />
              <button type="submit" className="px-4 py-2 rounded-xl bg-accent text-accent-ink text-xs font-semibold">Switch</button>
            </form>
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
              <p className="text-ink-muted">Optional soft nudges — no guilt, no broken streaks.</p>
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
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4" onClick={() => setNewThreadOpen(false)}>
          <form onSubmit={handleCreateThread} className="w-full max-w-md rounded-2xl border border-line bg-surface-elevated dock-shadow overflow-hidden" onClick={(e) => e.stopPropagation()}>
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
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4" onClick={() => setEditingThread(null)}>
          <form onSubmit={handleSaveThreadEdit} className="w-full max-w-md rounded-2xl border border-line bg-surface-elevated dock-shadow overflow-hidden" onClick={(e) => e.stopPropagation()}>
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
