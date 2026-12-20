"use client";

import { useEffect, useMemo, useState } from "react";
import { isDue } from "@/lib/srs";
import { localDateKey } from "@/lib/local-date";
import { getLocalMistakes } from "@/lib/static-api";
import { Calendar, Check, Compass, GitCompare, Loader2, Repeat, X } from "lucide-react";
import {
  getUpcomingPrayer,
  type HifzRangeDTO,
  type KhatamPlanDTO,
  type MistakeMarkerDTO,
  type MutashabihatDTO,
  type PrayerKey,
  type SalahSlotDTO,
  type SurahDTO,
} from "@/lib/types";
import { useTilawah } from "./TilawahProvider";
import { SectionBackLink } from "./SectionBackLink";
import { PrePrayerGlanceModal } from "./PrePrayerGlanceModal";
import { SalahPlannerPanel } from "./hifz/SalahPlannerPanel";
import { HifzRangesPanel, type ConfidenceFilter } from "./hifz/HifzRangesPanel";
import { MutashabihatPanel } from "./hifz/MutashabihatPanel";
import { KhatamPlannerPanel } from "./hifz/KhatamPlannerPanel";
import type { EditableSalahSlot } from "./hifz/types";

type HubTab = "salah" | "ranges" | "mutashabihat" | "khatam";

export function HifzHubClient({
  initialTab,
  surahs,
  initialSlots,
  initialRanges,
  mutashabihatList,
  initialKhatam,
}: {
  initialTab: HubTab;
  surahs: SurahDTO[];
  initialSlots: SalahSlotDTO[];
  initialRanges: HifzRangeDTO[];
  mutashabihatList: MutashabihatDTO[];
  initialKhatam: KhatamPlanDTO | null;
}) {
  const { preferences, updatePreferences, showToast } = useTilawah();
  const [tab, setTab] = useState<HubTab>(initialTab);
  const [slots, setSlots] = useState<SalahSlotDTO[]>(initialSlots);
  const [ranges, setRanges] = useState<HifzRangeDTO[]>(initialRanges);
  const [mistakes] = useState<MistakeMarkerDTO[]>(() => { try { return getLocalMistakes(); } catch { return []; } });
  const [mutList, setMutList] = useState<MutashabihatDTO[]>(mutashabihatList);
  const [khatam, setKhatam] = useState<KhatamPlanDTO | null>(initialKhatam);
  const [upcoming, setUpcoming] = useState<PrayerKey>("dhuhr");
  const [glancePrayer, setGlancePrayer] = useState<PrayerKey | null>(null);
  // Edit Salah slot
  const [editingSlot, setEditingSlot] = useState<EditableSalahSlot | null>(null);
  const [savingSlot, setSavingSlot] = useState(false);

  // New Hifz Range + Send to Salah modal
  const [rangeModalOpen, setRangeModalOpen] = useState(false);
  const [confFilter, setConfFilter] = useState<ConfidenceFilter>("all");
  const [newRange, setNewRange] = useState({
    title: "",
    surahId: 67,
    startVerseKey: "67:1",
    endVerseKey: "67:5",
    verseRepeat: 3,
    blockRepeat: 3,
    echoMultiplier: 1.5,
  });

  // Custom Mutashabihat modal
  const [customMutOpen, setCustomMutOpen] = useState(false);
  const [customMut, setCustomMut] = useState({
    sourceVerseKey: "",
    targetVerseKey: "",
    similarityLabel: "Personal Pair",
    contextNote: "",
    memoryCue: "",
  });

  useEffect(() => {
    const id = window.setTimeout(() => setUpcoming(getUpcomingPrayer(new Date())), 0);
    return () => window.clearTimeout(id);
  }, []);

  const slotVerseKeys = useMemo(() => {
    if (!editingSlot) return [];
    const total = surahs.find((s) => s.id === editingSlot.surahId)?.totalVerses ?? 1;
    return Array.from({ length: total }, (_, i) => `${editingSlot.surahId}:${i + 1}`);
  }, [editingSlot, surahs]);

  const rangeVerseKeys = useMemo(() => {
    const total = surahs.find((s) => s.id === newRange.surahId)?.totalVerses ?? 1;
    return Array.from({ length: total }, (_, i) => `${newRange.surahId}:${i + 1}`);
  }, [newRange.surahId, surahs]);

  // 114-Surah mastery heatmap lookup (Feature #35)
  const masteryBySurah = useMemo(() => {
    const m = new Map<number, "new" | "building" | "solid">();
    const rank = { new: 1, building: 2, solid: 3 };
    for (const r of ranges) {
      const cur = m.get(r.surahId);
      if (!cur || rank[r.confidence] > rank[cur]) m.set(r.surahId, r.confidence);
    }
    return m;
  }, [ranges]);

  const toggleRecited = async (slot: SalahSlotDTO) => {
    const next = !slot.recitedToday;
    setSlots((prev) => prev.map((s) => (s.id === slot.id ? { ...s, recitedToday: next } : s)));
    const res = await fetch("/api/salah", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: slot.id, recitedToday: next }),
    });
    if (res.ok) setSlots((await res.json()).slots);
  };

  const resetAllSalah = async () => {
    const res = await fetch("/api/salah", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ resetAll: true }),
    });
    if (res.ok) {
      setSlots((await res.json()).slots);
      showToast("Reset today's Salah checkmarks");
    }
  };

  const saveSlot = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingSlot) return;
    setSavingSlot(true);
    try {
      const s = surahs.find((x) => x.id === editingSlot.surahId);
      const sA = Number(editingSlot.startVerseKey.split(":")[1]);
      const eA = Number(editingSlot.endVerseKey.split(":")[1]);
      const lo = sA <= eA ? editingSlot.startVerseKey : editingSlot.endVerseKey;
      const hi = sA <= eA ? editingSlot.endVerseKey : editingSlot.startVerseKey;
      const autoLabel =
        editingSlot.label.trim() ||
        `${s?.nameTranslit ?? "Surah"} ${lo.split(":")[1]}–${hi.split(":")[1]}`;
      const res = await fetch("/api/salah", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prayer: editingSlot.prayer,
          rakah: editingSlot.rakah,
          surahId: editingSlot.surahId,
          startVerseKey: lo,
          endVerseKey: hi,
          label: autoLabel,
          transitionCue: editingSlot.transitionCue.trim(),
        }),
      });
      if (res.ok) {
        setSlots((await res.json()).slots);
        setEditingSlot(null);
        showToast("Salah rotation updated", "success");
      }
    } finally {
      setSavingSlot(false);
    }
  };

  const sendRangeToSalah = async (r: HifzRangeDTO, prayer: PrayerKey = upcoming, rakah = 1) => {
    const res = await fetch("/api/salah", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        prayer,
        rakah,
        surahId: r.surahId,
        startVerseKey: r.startVerseKey,
        endVerseKey: r.endVerseKey,
        label: r.title.slice(0, 40),
        transitionCue: `Sent from Hifz (${r.srsStage.toUpperCase()})`,
      }),
    });
    if (res.ok) {
      setSlots((await res.json()).slots);
      showToast(`Assigned "${r.title}" to ${prayer.toUpperCase()} Rak'ah ${rakah}`, "success");
    }
  };

  const createRange = async (e: React.FormEvent) => {
    e.preventDefault();
    const s = surahs.find((x) => x.id === newRange.surahId);
    const title =
      newRange.title.trim() ||
      `${s?.nameTranslit ?? "Surah"} ${newRange.startVerseKey.split(":")[1]}–${newRange.endVerseKey.split(":")[1]}`;
    const res = await fetch("/api/hifz-ranges", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...newRange, title }),
    });
    if (res.ok) {
      setRanges((await res.json()).ranges);
      setRangeModalOpen(false);
      setNewRange((cur) => ({ ...cur, title: "" }));
      showToast("Saved new Hifz range", "success");
    }
  };

  const reviewRange = async (id: number, quality: 1 | 3 | 5) => {
    const res = await fetch("/api/hifz-ranges", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, reviewQuality: quality }),
    });
    if (res.ok) {
      setRanges((await res.json()).ranges);
      showToast(
        quality === 1 ? "Scheduled tomorrow (Sabaq)" : quality === 3 ? "Good! Interval expanded" : "Solid! Moved ahead",
        "success"
      );
    }
  };

  const deleteRange = async (id: number) => {
    try {
      const res = await fetch(`/api/hifz-ranges?id=${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Delete failed");
      setRanges((await res.json()).ranges);
      showToast("Range removed");
    } catch { showToast("Could not remove range. Please try again.", "gold"); }
  };

  const createCustomMut = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/mutashabihat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(customMut),
    });
    const d = await res.json();
    if (!res.ok) {
      showToast(d.error ?? "Could not save pair");
      return;
    }
    setMutList(d.items);
    setCustomMutOpen(false);
    setCustomMut({ sourceVerseKey: "", targetVerseKey: "", similarityLabel: "Personal Pair", contextNote: "", memoryCue: "" });
    showToast("Saved custom Mutashabihat pair", "success");
  };

  const deleteCustomMut = async (id: number) => {
    const res = await fetch(`/api/mutashabihat?id=${id}`, { method: "DELETE" });
    if (res.ok) {
      setMutList((await res.json()).items);
      showToast("Custom pair removed");
    }
  };

  const filteredRanges = confFilter === "all" ? ranges : ranges.filter((r) => r.confidence === confFilter);
  const [todayKey, setTodayKey] = useState<string>("");
  useEffect(() => {
    const id = window.setTimeout(() => setTodayKey(localDateKey()), 0);
    return () => window.clearTimeout(id);
  }, []);

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-6 sm:pt-8 space-y-6">
      <SectionBackLink href="/memorise" label="Memorise" />
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="eyebrow">Memorize · Review · Pray</p>
          <h1 className="mt-1.5 font-serif text-3xl sm:text-4xl font-medium tracking-tight text-ink">Hifz &amp; Salah Hub</h1>
          <p className="text-sm text-ink-muted mt-1">
            Carry memorization straight into daily prayers, review with gentle SRS, and plan your Khatam.
          </p>
        </div>

        <div className="inline-flex items-center bg-wash p-1 rounded-full border border-line self-start md:self-auto overflow-x-auto max-w-full no-scrollbar scroll-fade-x">
          {(
            [
              ["salah", "Salah", Compass],
              ["ranges", `Hifz (${ranges.length})`, Repeat],
              ["mutashabihat", `Similar (${mutList.length})`, GitCompare],
              ["khatam", "Khatam", Calendar],
            ] as const
          ).map(([key, label, Icon]) => (
            <button
              key={key}
              type="button"
              onClick={() => {
                setTab(key);
                window.history.replaceState(null, "", `/hifz?tab=${key}`);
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

      {/* === TODAY'S SUMMARY STRIP === */}
      {(() => {
        const dueCount = todayKey ? ranges.filter((r) => isDue(r.nextReviewDate, todayKey)).length : 0;
        const core = slots.filter((x) => !["sunnah", "witr", "tahajjud"].includes(x.prayer));
        const done = core.filter((x) => x.recitedToday).length;
        const solid = ranges.filter((r) => r.confidence === "solid").length;
        const items = [
          { key: "ranges" as const, label: "Due for review", value: String(dueCount), sub: dueCount ? "Start with these today" : "All caught up", Icon: Repeat, gold: dueCount > 0 },
          { key: "salah" as const, label: "Salah recited", value: `${done}/${core.length}`, sub: "rak'ah slots today", Icon: Compass, gold: false },
          { key: "ranges" as const, label: "Solid ranges", value: `${solid}/${ranges.length}`, sub: "confidence: solid", Icon: Check, gold: false },
          { key: "khatam" as const, label: "Khatam", value: khatam ? `p.${khatam.currentPage}` : "—", sub: khatam ? `of 604 · ${khatam.title}` : "No plan yet", Icon: Calendar, gold: true },
        ];
        return (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3" aria-label="Today's memorization summary">
            {items.map(({ key, label, value, sub, Icon, gold }) => (
              <button
                key={label}
                type="button"
                onClick={() => { setTab(key); window.history.replaceState(null, "", `/hifz?tab=${key}`); }}
                className={`tile text-left ${gold ? "tile--gold" : ""}`}
              >
                <span className="flex items-center justify-between">
                  <span className="tile__icon !h-10 !w-10"><Icon className="w-[18px] h-[18px]" /></span>
                  <span className="font-serif text-2xl font-semibold tabular-nums text-ink">{value}</span>
                </span>
                <span>
                  <span className="block text-[13px] font-semibold text-ink">{label}</span>
                  <span className="block text-xs text-ink-muted mt-0.5 truncate">{sub}</span>
                </span>
              </button>
            ))}
          </div>
        );
      })()}

      {/* === TAB 1: SALAH PLANNER (Real Prayer Times + Sunnah/Witr/Tahajjud) === */}
      {tab === "salah" && (
        <SalahPlannerPanel
          slots={slots}
          upcoming={upcoming}
          onSelectGlance={setGlancePrayer}
          onToggleRecited={(slot) => void toggleRecited(slot)}
          onResetAll={() => void resetAllSalah()}
          onEditSlot={setEditingSlot}
        />
      )}

      {/* === TAB 2: HIFZ RANGES, SM-2 SRS & 114-SURAH HEATMAP === */}
      {tab === "ranges" && (
        <HifzRangesPanel
          ranges={ranges}
          mistakes={mistakes}
          surahs={surahs}
          masteryBySurah={masteryBySurah}
          confFilter={confFilter}
          filteredRanges={filteredRanges}
          upcoming={upcoming}
          onConfFilterChange={setConfFilter}
          onNewRange={() => setRangeModalOpen(true)}
          onDeleteRange={(id) => void deleteRange(id)}
          onReviewRange={(id, quality) => void reviewRange(id, quality)}
          onSendToSalah={(range) => void sendRangeToSalah(range)}
        />
      )}

      {/* === TAB 3: MUTASHABIHAT (32 Curated + Custom Pairs!) === */}
      {tab === "mutashabihat" && (
        <MutashabihatPanel
          items={mutList}
          script={preferences.script}
          onAddCustom={() => setCustomMutOpen(true)}
          onDeleteCustom={(id) => void deleteCustomMut(id)}
        />
      )}

      {/* === TAB 4: CALM KHATAM (COMPLETION) PLANNER === */}
      {tab === "khatam" && <KhatamPlannerPanel khatam={khatam} setKhatam={setKhatam} />}

      <PrePrayerGlanceModal
        prayer={glancePrayer}
        slots={slots}
        script={preferences.script}
        onSelectPrayer={setGlancePrayer}
        onToggleRecited={(s) => void toggleRecited(s)}
        onClose={() => setGlancePrayer(null)}
      />

      {/* Edit Salah Slot Modal */}
      {editingSlot && (
        <div className="responsive-modal-viewport fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs" onClick={() => setEditingSlot(null)}>
          <form onSubmit={saveSlot} className="responsive-modal-panel w-full max-w-md rounded-2xl border border-line bg-surface-elevated dock-shadow overflow-hidden" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between px-5 py-4 border-b border-line">
              <h3 className="font-serif text-lg font-semibold text-ink capitalize">{editingSlot.prayer} · Rak&apos;ah {editingSlot.rakah}</h3>
              <button type="button" onClick={() => setEditingSlot(null)} className="p-1.5 rounded-full hover:bg-wash text-ink-muted"><X className="w-4 h-4" /></button>
            </div>
            <div className="p-5 space-y-3.5">
              <select
                value={editingSlot.surahId}
                onChange={(e) => {
                  const sid = Number(e.target.value);
                  const s = surahs.find((x) => x.id === sid);
                  const total = s?.totalVerses ?? 1;
                  const end = Math.min(total, total <= 15 ? total : 5);
                  setEditingSlot({ ...editingSlot, surahId: sid, startVerseKey: `${sid}:1`, endVerseKey: `${sid}:${end}`, label: s ? `${s.nameTranslit} ${end === total ? "(Full)" : `1–${end}`}` : "" });
                }}
                className="w-full px-3 py-2 rounded-xl border border-line bg-canvas text-xs text-ink"
              >
                {surahs.map((s) => <option key={s.id} value={s.id}>{s.id}. {s.nameTranslit} ({s.nameEnglish})</option>)}
              </select>
              <div className="grid grid-cols-2 gap-2.5">
                <select value={editingSlot.startVerseKey} onChange={(e) => setEditingSlot({ ...editingSlot, startVerseKey: e.target.value })} className="px-3 py-2 rounded-xl border border-line bg-canvas text-xs text-ink">
                  {slotVerseKeys.map((k) => <option key={k} value={k}>{k}</option>)}
                </select>
                <select value={editingSlot.endVerseKey} onChange={(e) => setEditingSlot({ ...editingSlot, endVerseKey: e.target.value })} className="px-3 py-2 rounded-xl border border-line bg-canvas text-xs text-ink">
                  {slotVerseKeys.map((k) => <option key={k} value={k}>{k}</option>)}
                </select>
              </div>
              <input type="text" value={editingSlot.label} onChange={(e) => setEditingSlot({ ...editingSlot, label: e.target.value })} placeholder="Label" className="w-full px-3 py-2 rounded-xl border border-line bg-canvas text-sm text-ink" />
              <textarea rows={2} value={editingSlot.transitionCue} onChange={(e) => setEditingSlot({ ...editingSlot, transitionCue: e.target.value })} placeholder="Transition cue…" className="w-full px-3 py-2 rounded-xl border border-line bg-canvas text-xs text-ink resize-none" />
            </div>
            <div className="flex justify-end gap-2 px-5 py-3.5 bg-wash/50 border-t border-line">
              <button type="button" onClick={() => setEditingSlot(null)} className="px-3.5 py-2 rounded-xl text-xs font-medium text-ink-soft">Cancel</button>
              <button type="submit" disabled={savingSlot} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-accent text-accent-ink text-xs font-semibold">
                {savingSlot && <Loader2 className="w-3.5 h-3.5 animate-spin" />} Save Slot
              </button>
            </div>
          </form>
        </div>
      )}

      {/* New Hifz Range Modal */}
      {rangeModalOpen && (
        <div className="responsive-modal-viewport fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs" onClick={() => setRangeModalOpen(false)}>
          <form onSubmit={createRange} className="responsive-modal-panel w-full max-w-md rounded-2xl border border-line bg-surface-elevated dock-shadow overflow-hidden" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between px-5 py-4 border-b border-line">
              <h3 className="font-serif text-lg font-semibold text-ink">New Memorization Range</h3>
              <button type="button" onClick={() => setRangeModalOpen(false)} className="p-1.5 rounded-full hover:bg-wash text-ink-muted"><X className="w-4 h-4" /></button>
            </div>
            <div className="p-5 space-y-3.5">
              <input type="text" value={newRange.title} onChange={(e) => setNewRange({ ...newRange, title: e.target.value })} placeholder="Title (optional)" className="w-full px-3 py-2 rounded-xl border border-line bg-canvas text-sm text-ink" />
              <select value={newRange.surahId} onChange={(e) => { const sid = Number(e.target.value); const tot = surahs.find((x) => x.id === sid)?.totalVerses ?? 1; setNewRange({ ...newRange, surahId: sid, startVerseKey: `${sid}:1`, endVerseKey: `${sid}:${Math.min(tot, 5)}` }); }} className="w-full px-3 py-2 rounded-xl border border-line bg-canvas text-xs text-ink">
                {surahs.map((s) => <option key={s.id} value={s.id}>{s.id}. {s.nameTranslit}</option>)}
              </select>
              <div className="grid grid-cols-2 gap-2.5">
                <select value={newRange.startVerseKey} onChange={(e) => setNewRange({ ...newRange, startVerseKey: e.target.value })} className="px-3 py-2 rounded-xl border border-line bg-canvas text-xs text-ink">{rangeVerseKeys.map((k) => <option key={k} value={k}>{k}</option>)}</select>
                <select value={newRange.endVerseKey} onChange={(e) => setNewRange({ ...newRange, endVerseKey: e.target.value })} className="px-3 py-2 rounded-xl border border-line bg-canvas text-xs text-ink">{rangeVerseKeys.map((k) => <option key={k} value={k}>{k}</option>)}</select>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <select value={newRange.verseRepeat} onChange={(e) => setNewRange({ ...newRange, verseRepeat: Number(e.target.value) })} className="px-2 py-2 rounded-xl border border-line bg-canvas text-xs text-ink">{[1,2,3,4,5,6,7,8,9,10].map((n) => <option key={n} value={n}>{n}×/v</option>)}</select>
                <select value={newRange.blockRepeat} onChange={(e) => setNewRange({ ...newRange, blockRepeat: Number(e.target.value) })} className="px-2 py-2 rounded-xl border border-line bg-canvas text-xs text-ink">{[1,2,3,4,5,6,7,8,9,10].map((n) => <option key={n} value={n}>{n}× blk</option>)}</select>
                <select value={newRange.echoMultiplier} onChange={(e) => setNewRange({ ...newRange, echoMultiplier: Number(e.target.value) })} className="px-2 py-2 rounded-xl border border-line bg-canvas text-xs text-ink"><option value={0}>No echo</option><option value={1}>1×</option><option value={1.5}>1.5×</option></select>
              </div>
            </div>
            <div className="flex justify-end gap-2 px-5 py-3.5 bg-wash/50 border-t border-line">
              <button type="button" onClick={() => setRangeModalOpen(false)} className="px-3.5 py-2 rounded-xl text-xs font-medium text-ink-soft">Cancel</button>
              <button type="submit" className="px-4 py-2 rounded-xl bg-accent text-accent-ink text-xs font-semibold">Save Range</button>
            </div>
          </form>
        </div>
      )}

      {/* Custom Mutashabihat Modal */}
      {customMutOpen && (
        <div className="responsive-modal-viewport fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs" onClick={() => setCustomMutOpen(false)}>
          <form onSubmit={createCustomMut} className="responsive-modal-panel w-full max-w-md rounded-2xl border border-line bg-surface-elevated dock-shadow overflow-hidden" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between px-5 py-4 border-b border-line">
              <h3 className="font-serif text-lg font-semibold text-ink">Save Custom Similar Pair</h3>
              <button type="button" onClick={() => setCustomMutOpen(false)} className="p-1.5 rounded-full hover:bg-wash text-ink-muted"><X className="w-4 h-4" /></button>
            </div>
            <div className="p-5 space-y-3">
              <div className="grid grid-cols-2 gap-2.5">
                <input type="text" required value={customMut.sourceVerseKey} onChange={(e) => setCustomMut({ ...customMut, sourceVerseKey: e.target.value })} placeholder="Verse 1 (e.g. 2:58)" className="px-3 py-2 rounded-xl border border-line bg-canvas text-xs font-mono text-ink" />
                <input type="text" required value={customMut.targetVerseKey} onChange={(e) => setCustomMut({ ...customMut, targetVerseKey: e.target.value })} placeholder="Verse 2 (e.g. 7:161)" className="px-3 py-2 rounded-xl border border-line bg-canvas text-xs font-mono text-ink" />
              </div>
              <textarea rows={2} value={customMut.contextNote} onChange={(e) => setCustomMut({ ...customMut, contextNote: e.target.value })} placeholder="What trips you up?" className="w-full px-3 py-2 rounded-xl border border-line bg-canvas text-xs text-ink resize-none" />
              <input type="text" value={customMut.memoryCue} onChange={(e) => setCustomMut({ ...customMut, memoryCue: e.target.value })} placeholder="Personal memory cue…" className="w-full px-3 py-2 rounded-xl border border-line bg-canvas text-xs text-ink" />
            </div>
            <div className="flex justify-end gap-2 px-5 py-3.5 bg-wash/50 border-t border-line">
              <button type="button" onClick={() => setCustomMutOpen(false)} className="px-3.5 py-2 rounded-xl text-xs text-ink-soft">Cancel</button>
              <button type="submit" className="px-4 py-2 rounded-xl bg-accent text-accent-ink text-xs font-semibold">Save Pair</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
