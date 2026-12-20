"use client";

import { useEffect, useMemo, useState } from "react";
import { daysBetween, isDue } from "@/lib/srs";
import { localDateKey } from "@/lib/local-date";
import { ramadanPlan } from "@/lib/khatam-plan";
import { RevisionQueueCard } from "@/components/RevisionQueueCard";
import { getLocalMistakes } from "@/lib/static-api";
import Image from "next/image";
import Link from "next/link";
import {
  Calendar,
  Check,
  Clock,
  Compass,
  Edit3,
  Eye,
  EyeOff,
  GitCompare,
  Loader2,
  MapPin,
  Mic,
  Play,
  Plus,
  Repeat,
  RotateCcw,
  Search,
  Send,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import {
  getUpcomingPrayer,
  PRAYERS,
  type HifzRangeDTO,
  type KhatamPlanDTO,
  type MistakeMarkerDTO,
  type MutashabihatDTO,
  type PrayerKey,
  type SalahSlotDTO,
  type SurahDTO,
} from "@/lib/types";
import { useTilawah } from "./TilawahProvider";
import { PrePrayerGlanceModal } from "./PrePrayerGlanceModal";
import { MutashabihatDiffCard } from "./MutashabihatModal";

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
  const [showOptionalPrayers, setShowOptionalPrayers] = useState(false);

  // Real city prayer times (Feature #34)
  const [cityInput, setCityInput] = useState(preferences.prayerCity || "");
  const [countryInput, setCountryInput] = useState(preferences.prayerCountry || "");
  const [timings, setTimings] = useState<Record<string, string> | null>(null);
  const [hijriDate, setHijriDate] = useState("");
  const [loadingTimes, setLoadingTimes] = useState(false);

  // Edit Salah slot
  const [editingSlot, setEditingSlot] = useState<{
    prayer: PrayerKey;
    rakah: number;
    surahId: number;
    startVerseKey: string;
    endVerseKey: string;
    label: string;
    transitionCue: string;
  } | null>(null);
  const [savingSlot, setSavingSlot] = useState(false);

  // New Hifz Range + Send to Salah modal
  const [rangeModalOpen, setRangeModalOpen] = useState(false);
  const [confFilter, setConfFilter] = useState<"all" | "new" | "building" | "solid">("all");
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
  const [mutFilter, setMutFilter] = useState("All");
  const [mutQuery, setMutQuery] = useState("");
  const [quizMode, setQuizMode] = useState(false);
  const [revealedQuizIds, setRevealedQuizIds] = useState<Set<number>>(new Set());

  // Khatam form
  const [khatamDraft, setKhatamDraft] = useState({
    title: initialKhatam?.title ?? "30-Day Khatam",
    targetDays: initialKhatam?.targetDays ?? 30,
    currentPage: initialKhatam?.currentPage ?? 1,
    perPrayerMode: initialKhatam?.perPrayerMode ?? true,
    startDate: "",
  });

  useEffect(() => {
    const id = window.setTimeout(() => setUpcoming(getUpcomingPrayer(new Date())), 0);
    return () => window.clearTimeout(id);
  }, []);

  const fetchPrayerTimes = async (city: string, country: string) => {
    if (!city.trim() || !country.trim()) return;
    setLoadingTimes(true);
    try {
      const res = await fetch(
        `/api/prayer-times?city=${encodeURIComponent(city.trim())}&country=${encodeURIComponent(country.trim())}&method=${preferences.prayerMethod}`
      );
      if (res.ok) {
        const d = await res.json();
        setTimings(d.timings);
        setHijriDate(d.hijriDate || "");
        updatePreferences({ prayerCity: city.trim(), prayerCountry: country.trim() });
        showToast(`Prayer times updated for ${city.trim()}`, "success");
      } else {
        showToast("Could not find prayer times for that city");
      }
    } finally {
      setLoadingTimes(false);
    }
  };

  useEffect(() => {
    if (preferences.prayerCity && preferences.prayerCountry && !timings) {
      const id = window.setTimeout(() => {
        void fetchPrayerTimes(preferences.prayerCity, preferences.prayerCountry);
      }, 0);
      return () => window.clearTimeout(id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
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

  const saveKhatam = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/khatam", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(khatamDraft),
    });
    if (res.ok) {
      const d = await res.json();
      setKhatam(d.plan);
      showToast("Khatam plan updated calmly", "success");
    }
  };

  const mutLabels = useMemo(
    () => ["All", ...Array.from(new Set(mutList.map((m) => m.similarityLabel)))],
    [mutList]
  );

  const filteredMut = useMemo(() => {
    const q = mutQuery.trim().toLowerCase();
    return mutList.filter((m) => {
      if (mutFilter !== "All" && m.similarityLabel !== mutFilter) return false;
      if (!q) return true;
      return (
        m.sourceVerseKey.includes(q) ||
        m.targetVerseKey.includes(q) ||
        (m.sourceVerse?.surahName.toLowerCase().includes(q) ?? false) ||
        (m.targetVerse?.surahName.toLowerCase().includes(q) ?? false) ||
        m.contextNote.toLowerCase().includes(q) ||
        m.memoryCue.toLowerCase().includes(q)
      );
    });
  }, [mutList, mutFilter, mutQuery]);

  const filteredRanges = confFilter === "all" ? ranges : ranges.filter((r) => r.confidence === confFilter);
  const arClass = preferences.script === "indopak" ? "arabic-indopak" : "arabic-uthmani";

  const [todayKey, setTodayKey] = useState<string>("");
  useEffect(() => {
    const id = window.setTimeout(() => setTodayKey(localDateKey()), 0);
    return () => window.clearTimeout(id);
  }, []);

  // Khatam calm recalculation math
  const khatamStats = useMemo(() => {
    if (!khatam) return null;
    const elapsedDays = Math.max(0, daysBetween(khatam.startDate, todayKey || khatam.startDate));
    const remainingDays = Math.max(1, khatam.targetDays - elapsedDays);
    const remainingPages = Math.max(0, 604 - khatam.currentPage + 1);
    const pagesPerDay = Math.ceil(remainingPages / remainingDays);
    const pagesPerPrayer = Math.max(1, Math.ceil(pagesPerDay / 5));
    const pct = Math.min(100, Math.round(((khatam.currentPage - 1) / 604) * 100));
    return { elapsedDays, remainingDays, remainingPages, pagesPerDay, pagesPerPrayer, pct };
  }, [khatam, todayKey]);

  const displayedPrayers = showOptionalPrayers ? PRAYERS : PRAYERS.filter((p) => !p.optional);

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-6 sm:pt-8 space-y-6">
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
        <div className="space-y-5">
          <div className="relative overflow-hidden rounded-3xl border border-line bg-surface card-calm p-6 sm:p-7">
            <Image
              src="/images/salah-dawn.jpg"
              alt="Soft dawn light through geometric mashrabiya lattice beside a folded emerald prayer mat"
              fill
              sizes="(max-width: 1024px) 100vw, 1100px"
              className="object-cover object-center opacity-30 pointer-events-none"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-surface via-surface/92 to-surface/60 pointer-events-none" />
            <div className="relative space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1 max-w-xl">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-gold">
                    <Clock className="w-3.5 h-3.5" /> Pre-Prayer 60-Second Glance
                  </span>
                  <h2 className="font-serif text-2xl font-semibold text-ink">
                    Review opening cues before standing to pray
                  </h2>
                  {hijriDate && <p className="text-xs font-medium text-accent">{hijriDate}</p>}
                </div>
                <div className="flex flex-wrap gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setGlancePrayer(upcoming)}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-accent hover:bg-accent-hover text-accent-ink text-xs sm:text-sm font-semibold"
                  >
                    <Clock className="w-4 h-4" />
                    {PRAYERS.find((p) => p.key === upcoming)?.name} Glance
                  </button>
                  <button
                    type="button"
                    onClick={() => void resetAllSalah()}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-full bg-surface/90 border border-line text-xs font-medium text-ink-soft"
                  >
                    <RotateCcw className="w-3.5 h-3.5" /> Reset day
                  </button>
                </div>
              </div>

              {/* Optional City Prayer Times Lookup */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void fetchPrayerTimes(cityInput, countryInput);
                }}
                className="flex flex-wrap items-center gap-2 pt-2 border-t border-line/60 text-xs"
              >
                <MapPin className="w-3.5 h-3.5 text-accent shrink-0" />
                <input
                  type="text"
                  value={cityInput}
                  onChange={(e) => setCityInput(e.target.value)}
                  placeholder="City" aria-label="City, for example Lagos or London"
                  className="px-3 py-2 rounded-full border border-line bg-surface/90 text-sm text-ink w-full sm:w-44 min-w-0 flex-1 sm:flex-none"
                />
                <input
                  type="text"
                  value={countryInput}
                  onChange={(e) => setCountryInput(e.target.value)}
                  placeholder="Country" aria-label="Country, for example Nigeria"
                  className="px-3 py-2 rounded-full border border-line bg-surface/90 text-sm text-ink w-full sm:w-40 min-w-0 flex-1 sm:flex-none"
                />
                <button
                  type="submit"
                  disabled={loadingTimes}
                  className="px-3.5 py-1.5 rounded-full bg-accent-soft text-accent font-semibold hover:bg-accent hover:text-accent-ink"
                >
                  {loadingTimes ? "Loading…" : "Get times"}
                </button>
                <label className="ml-auto inline-flex items-center gap-1.5 text-ink-soft cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showOptionalPrayers}
                    onChange={(e) => setShowOptionalPrayers(e.target.checked)}
                    className="accent-[var(--accent-primary)]"
                  />
                  Show Sunnah, Witr &amp; Tahajjud
                </label>
              </form>
            </div>
          </div>

          <div className="fade-seq space-y-4">
            {displayedPrayers.map((p) => {
              const pSlots = [1, 2].map((r) => slots.find((s) => s.prayer === p.key && s.rakah === r));
              const isNext = p.key === upcoming;
              const liveTime = timings?.[p.key];
              return (
                <div key={p.key} className={`salah-${p.key} rounded-3xl card-calm p-5 space-y-4 ${isNext ? "ring-1 ring-accent/40" : ""}`}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-baseline gap-2">
                      <h3 className="salah-chip font-serif text-xl font-semibold">{p.name}</h3>
                      <span className="arabic-display leading-none text-lg text-gold font-bold">{p.arabic}</span>
                      {liveTime && (
                        <span className="text-xs font-mono font-semibold text-accent bg-accent-soft px-2 py-0.5 rounded-full">
                          {liveTime}
                        </span>
                      )}
                      <span className="text-xs text-ink-muted">· {p.recitationStyle}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setGlancePrayer(p.key)}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-full bg-gold-soft/75 text-gold border border-gold-line/70 hover:bg-gold hover:text-white"
                    >
                      <Clock className="w-3.5 h-3.5" /> 60s Glance
                    </button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                    {pSlots.map((slot, idx) => {
                      const rakah = idx + 1;
                      if (!slot) {
                        return (
                          <button
                            key={`${p.key}-${rakah}`}
                            type="button"
                            onClick={() =>
                              setEditingSlot({
                                prayer: p.key,
                                rakah,
                                surahId: p.key === "witr" ? (rakah === 1 ? 87 : 109) : 112,
                                startVerseKey: p.key === "witr" ? (rakah === 1 ? "87:1" : "109:1") : "112:1",
                                endVerseKey: p.key === "witr" ? (rakah === 1 ? "87:19" : "109:6") : "112:4",
                                label: p.key === "witr" ? (rakah === 1 ? "Al-A'la (Full)" : "Al-Kafirun (Full)") : "Al-Ikhlas (Full)",
                                transitionCue: "",
                              })
                            }
                            className="rounded-2xl border border-dashed border-line-strong bg-canvas/40 p-5 text-xs text-ink-muted hover:text-accent hover:border-accent flex items-center justify-center gap-1.5"
                          >
                            <Plus className="w-3.5 h-3.5" /> Assign Rak&apos;ah {rakah}
                          </button>
                        );
                      }
                      return (
                        <div key={`${p.key}-${rakah}`} className="rounded-2xl border border-line bg-canvas/60 p-4 flex flex-col justify-between gap-3">
                          <div className="space-y-2">
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0 space-y-1">
                                <div className="flex items-center gap-2">
                                  <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full bg-wash border border-line text-ink-soft">
                                    Rak&apos;ah {rakah}
                                  </span>
                                  <span className="text-[11px] font-mono text-ink-muted">
                                    {slot.startVerseKey}–{slot.endVerseKey}
                                  </span>
                                </div>
                                <p className="text-sm font-semibold text-ink truncate">{slot.label}</p>
                              </div>
                              <button
                                type="button"
                                onClick={() =>
                                  setEditingSlot({
                                    prayer: p.key,
                                    rakah,
                                    surahId: slot.surahId,
                                    startVerseKey: slot.startVerseKey,
                                    endVerseKey: slot.endVerseKey,
                                    label: slot.label,
                                    transitionCue: slot.transitionCue,
                                  })
                                }
                                className="p-1.5 rounded-lg text-ink-muted hover:text-accent hover:bg-wash"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                            {slot.openingArabic && (
                              <p dir="rtl" className={`${arClass} text-lg text-ink text-right line-clamp-1`}>
                                {slot.openingArabic}
                              </p>
                            )}
                            {slot.transitionCue && (
                              <p className="text-xs text-ink-muted leading-relaxed flex items-start gap-1.5">
                                <Sparkles className="w-3 h-3 text-gold shrink-0 mt-0.5" />
                                <span>{slot.transitionCue}</span>
                              </p>
                            )}
                          </div>
                          <div className="flex items-center justify-between pt-2 border-t border-line/70">
                            <Link href={`/reader?surah=${slot.surahId}&verse=${slot.startVerseKey}`} className="text-xs font-medium text-accent hover:underline">
                              Practice in Reader →
                            </Link>
                            <button
                              type="button"
                              onClick={() => void toggleRecited(slot)}
                              className={`inline-flex items-center gap-1 text-xs font-medium px-2.5 py-1 rounded-full border ${
                                slot.recitedToday ? "bg-accent text-accent-ink border-accent" : "bg-surface text-ink-soft border-line"
                              }`}
                            >
                              <Check className="w-3 h-3" /> {slot.recitedToday ? "Recited" : "Mark done"}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* === TAB 2: HIFZ RANGES, SM-2 SRS & 114-SURAH HEATMAP === */}
      {tab === "ranges" && (
        <div className="space-y-5">
          <RevisionQueueCard ranges={ranges} mistakes={mistakes} onReview={(id, q) => void reviewRange(id, q)} />
          {/* 114-Surah Mastery Heatmap */}
          <div className="rounded-3xl card-calm p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-serif text-lg font-semibold text-ink">114-Surah Mastery Map</h2>
              <div className="flex items-center gap-3 text-[11px] text-ink-muted">
                <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-xs bg-wash border border-line" /> Untouched</span>
                <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-xs bg-gold/60" /> Sabaq</span>
                <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-xs bg-accent/55" /> Sabqi</span>
                <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-xs bg-accent" /> Manzil</span>
              </div>
            </div>
            <div className="grid grid-cols-12 sm:grid-cols-[repeat(19,minmax(0,1fr))] gap-1">
              {surahs.map((s) => {
                const status = masteryBySurah.get(s.id);
                const bg =
                  status === "solid"
                    ? "bg-accent text-accent-ink"
                    : status === "building"
                    ? "bg-accent/45 text-ink"
                    : status === "new"
                    ? "bg-gold/55 text-ink"
                    : "bg-wash text-ink-muted";
                return (
                  <Link
                    key={s.id}
                    href={`/reader?surah=${s.id}`}
                    title={`${s.id}. ${s.nameTranslit}${status ? ` (${status})` : ""}`}
                    className={`h-8 sm:h-9 w-full rounded-[5px] flex items-center justify-center text-[10px] font-mono transition-colors hover:ring-1 hover:ring-accent ${bg}`}
                  >
                    {s.id}
                  </Link>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {(["all", "new", "building", "solid"] as const).map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setConfFilter(c)}
                  className={`px-3 py-1.5 rounded-full text-xs font-medium capitalize border ${
                    confFilter === c ? "bg-accent text-accent-ink border-accent" : "bg-surface text-ink-soft border-line"
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setRangeModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-accent text-accent-ink text-xs font-semibold"
            >
              <Plus className="w-3.5 h-3.5" /> New Hifz Range
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredRanges.map((r) => (
              <div key={r.id} className="rounded-2xl card-calm p-5 flex flex-col justify-between gap-4">
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] font-mono font-semibold text-accent">
                          {r.surahName} · {r.startVerseKey}–{r.endVerseKey}
                        </span>
                        <span className="text-[10px] uppercase font-bold px-1.5 py-0.5 rounded bg-gold-soft text-gold">
                          {r.srsStage}
                        </span>
                      </div>
                      <h3 className="font-serif text-lg font-semibold text-ink mt-0.5">{r.title}</h3>
                    </div>
                    <button type="button" onClick={() => void deleteRange(r.id)} className="p-1.5 rounded-lg text-ink-muted hover:text-ink">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="flex flex-wrap gap-2 text-xs">
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-wash text-ink-soft">
                      <Repeat className="w-3 h-3 text-accent" /> {r.verseRepeat}×/v · {r.blockRepeat}× block
                    </span>
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-gold-soft/70 text-gold">
                      <Mic className="w-3 h-3" /> Echo {r.echoMultiplier}×
                    </span>
                    <span className="px-2.5 py-1 rounded-lg bg-canvas border border-line text-ink-muted">
                      Next: {r.nextReviewDate}
                    </span>
                  </div>
                </div>

                {/* SRS Review Buttons + Send to Salah + Launch Looper */}
                <div className="space-y-2.5 pt-3 border-t border-line">
                  <div className="flex items-center justify-between gap-1.5 text-[11px]">
                    <span className="text-ink-muted font-medium">Review rating:</span>
                    <div className="flex gap-1">
                      <button type="button" onClick={() => void reviewRange(r.id, 1)} className="px-2.5 py-1 rounded-lg bg-rose-500/10 text-rose-700 dark:text-rose-400 font-semibold">
                        Again
                      </button>
                      <button type="button" onClick={() => void reviewRange(r.id, 3)} className="px-2.5 py-1 rounded-lg bg-gold-soft text-gold font-semibold">
                        Good
                      </button>
                      <button type="button" onClick={() => void reviewRange(r.id, 5)} className="px-2.5 py-1 rounded-lg bg-accent-soft text-accent font-semibold">
                        Easy
                      </button>
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => void sendRangeToSalah(r)}
                      className="inline-flex items-center gap-1 text-xs font-medium px-2.5 py-1.5 rounded-xl border border-gold-line bg-gold-soft/50 text-gold hover:bg-gold hover:text-white transition-colors"
                    >
                      <Send className="w-3 h-3" /> Send to {PRAYERS.find((p) => p.key === upcoming)?.name}
                    </button>
                    <Link
                      href={`/reader?surah=${r.surahId}&mode=study&verse=${r.startVerseKey}&from=${r.startVerseKey}&to=${r.endVerseKey}&vrep=${r.verseRepeat}&brep=${r.blockRepeat}&echo=${r.echoMultiplier}`}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold px-3.5 py-1.5 rounded-xl bg-accent text-accent-ink hover:bg-accent-hover"
                    >
                      <Play className="w-3 h-3" /> Launch Looper
                    </Link>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* === TAB 3: MUTASHABIHAT (32 Curated + Custom Pairs!) === */}
      {tab === "mutashabihat" && (
        <div className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-ink-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={mutQuery}
                onChange={(e) => setMutQuery(e.target.value)}
                placeholder="Filter by verse or Surah…"
                className="w-full pl-9 pr-3 py-2 rounded-full border border-line bg-surface text-xs sm:text-sm text-ink"
              />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setCustomMutOpen(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-accent text-accent-ink text-xs font-semibold"
              >
                <Plus className="w-3.5 h-3.5" /> Add Custom Pair
              </button>
              <button
                type="button"
                onClick={() => {
                  setQuizMode((q) => !q);
                  setRevealedQuizIds(new Set());
                }}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-semibold border ${
                  quizMode ? "bg-gold-soft text-gold border-gold-line" : "bg-surface text-ink-soft border-line"
                }`}
              >
                {quizMode ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                {quizMode ? "Quiz On" : "Quiz Me"}
              </button>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {mutLabels.map((lbl) => (
              <button
                key={lbl}
                type="button"
                onClick={() => setMutFilter(lbl)}
                className={`px-3 py-1.5 rounded-full text-xs font-medium border ${
                  mutFilter === lbl ? "bg-accent text-accent-ink border-accent" : "bg-surface text-ink-soft border-line"
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>

          <div className="space-y-4">
            {filteredMut.map((item) => (
              <MutashabihatDiffCard
                key={item.id}
                item={item}
                script={preferences.script}
                quizMasked={quizMode && !revealedQuizIds.has(item.id)}
                onRevealQuiz={() => setRevealedQuizIds((prev) => new Set(prev).add(item.id))}
                onDeleteCustom={(id) => void deleteCustomMut(id)}
              />
            ))}
          </div>
        </div>
      )}

      {/* === TAB 4: CALM KHATAM (COMPLETION) PLANNER === */}
      {tab === "khatam" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 rounded-3xl card-calm p-6 space-y-5">
            <div>
              <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-gold">Calm Completion Planner</span>
              <h2 className="font-serif text-2xl font-semibold text-ink mt-1">
                {khatam ? khatam.title : "Start a gentle Khatam plan"}
              </h2>
              <p className="text-xs text-ink-muted mt-1">
                If you miss a day, there is zero guilt — your daily page target recalculates calmly.
              </p>
            </div>

            {khatam && khatamStats && (
              <div className="space-y-4">
                <div className="grid grid-cols-3 gap-3">
                  <div className="rounded-2xl bg-canvas border border-line p-4">
                    <p className="text-[10px] uppercase tracking-wider text-ink-muted font-semibold">Progress</p>
                    <p className="font-serif text-2xl font-semibold text-accent mt-1">{khatamStats.pct}%</p>
                    <p className="text-[11px] text-ink-muted">Page {khatam.currentPage}/604</p>
                  </div>
                  <div className="rounded-2xl bg-canvas border border-line p-4">
                    <p className="text-[10px] uppercase tracking-wider text-ink-muted font-semibold">Daily target</p>
                    <p className="font-serif text-2xl font-semibold text-gold mt-1">{khatamStats.pagesPerDay} pg</p>
                    <p className="text-[11px] text-ink-muted">{khatamStats.pagesPerPrayer} per prayer</p>
                  </div>
                  <div className="rounded-2xl bg-canvas border border-line p-4">
                    <p className="text-[10px] uppercase tracking-wider text-ink-muted font-semibold">Days left</p>
                    <p className="font-serif text-2xl font-semibold text-ink mt-1">{khatamStats.remainingDays}</p>
                    <p className="text-[11px] text-ink-muted">{khatamStats.remainingPages} pages left</p>
                  </div>
                </div>
                <div className="h-2.5 rounded-full bg-wash overflow-hidden">
                  <div className="h-full bg-accent rounded-full transition-all" style={{ width: `${khatamStats.pct}%` }} />
                </div>
                <div className="flex flex-wrap gap-2">
                  <Link
                    href={`/reader?mode=mushaf&page=${khatam.currentPage}`}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-accent text-accent-ink text-xs font-semibold"
                  >
                    Read Page {khatam.currentPage} →
                  </Link>
                  <button
                    type="button"
                    onClick={async () => {
                      const nextPg = Math.min(604, khatam.currentPage + khatamStats.pagesPerPrayer);
                      try {
                        const res = await fetch("/api/khatam", {
                          method: "PUT",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({ ...khatam, currentPage: nextPg }),
                        });
                        if (!res.ok) throw new Error("Save failed");
                        setKhatam((await res.json()).plan);
                        setKhatamDraft((d) => ({ ...d, currentPage: nextPg }));
                        showToast(`Logged up to Page ${nextPg}`, "success");
                      } catch { showToast("Could not save your Khatam progress. Please try again.", "gold"); }
                    }}
                    className="px-4 py-2 rounded-full border border-line bg-surface text-xs font-semibold text-ink"
                  >
                    + {khatamStats.pagesPerPrayer} pages (one prayer)
                  </button>
                </div>
              </div>
            )}
          </div>

          <form onSubmit={saveKhatam} className="lg:col-span-5 rounded-3xl card-calm p-6 space-y-4">
            <h3 className="font-serif text-lg font-semibold text-ink">Configure Target</h3>
            <div>
              <label className="block text-xs font-semibold text-ink-soft mb-1">Plan title</label>
              <input
                type="text"
                value={khatamDraft.title}
                onChange={(e) => setKhatamDraft({ ...khatamDraft, title: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-line bg-canvas text-sm text-ink"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-ink-soft mb-1">Target days</label>
                <input
                  type="number"
                  min={3}
                  max={365}
                  value={khatamDraft.targetDays}
                  onChange={(e) => setKhatamDraft({ ...khatamDraft, targetDays: Number(e.target.value) })}
                  className="w-full px-3 py-2 rounded-xl border border-line bg-canvas text-sm text-ink"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-ink-soft mb-1">Current page</label>
                <input
                  type="number"
                  min={1}
                  max={604}
                  value={khatamDraft.currentPage}
                  onChange={(e) => setKhatamDraft({ ...khatamDraft, currentPage: Number(e.target.value) })}
                  className="w-full px-3 py-2 rounded-xl border border-line bg-canvas text-sm text-ink"
                />
              </div>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {[15, 30, 60, 120].map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setKhatamDraft({ ...khatamDraft, targetDays: d, title: `${d}-Day Khatam` })}
                  className="px-2.5 py-1 rounded-full bg-wash text-xs text-ink-soft hover:text-accent border border-line"
                >
                  {d} days
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => {
                const r = ramadanPlan();
                setKhatamDraft((d) => ({ ...d, title: r.title, targetDays: Math.max(3, r.targetDays), currentPage: r.inRamadan ? d.currentPage : 1, startDate: r.startDate }));
                showToast(r.inRamadan ? `Ramadan plan filled in: ${r.targetDays} days left` : `Ramadan starts in about ${r.daysUntil} days. Plan filled in.`);
              }}
              className="w-full min-h-11 rounded-xl border border-line bg-wash text-xs font-semibold text-accent"
            >
              Ramadan mode: finish in one Ramadan
            </button>
            <button type="submit" className="w-full py-2.5 rounded-xl bg-accent text-accent-ink text-xs font-semibold">
              Save Khatam Plan
            </button>
          </form>
        </div>
      )}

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
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4" onClick={() => setEditingSlot(null)}>
          <form onSubmit={saveSlot} className="w-full max-w-md rounded-2xl border border-line bg-surface-elevated dock-shadow overflow-hidden" onClick={(e) => e.stopPropagation()}>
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
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4" onClick={() => setRangeModalOpen(false)}>
          <form onSubmit={createRange} className="w-full max-w-md rounded-2xl border border-line bg-surface-elevated dock-shadow overflow-hidden" onClick={(e) => e.stopPropagation()}>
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
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4" onClick={() => setCustomMutOpen(false)}>
          <form onSubmit={createCustomMut} className="w-full max-w-md rounded-2xl border border-line bg-surface-elevated dock-shadow overflow-hidden" onClick={(e) => e.stopPropagation()}>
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
