"use client";
import { Sunrise } from "lucide-react";
import { MONTHS_EN, hijri } from "@/lib/hijri";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  BookMarked,
  BookOpen,
  Check,
  Clock,
  Compass,
  Download,
  GitCompare,
  Headphones,
  Heart,
  Home as HomeIcon,
  Layers,
  Library as LibraryIcon,
  Play,
  Plus,
  RotateCcw,
  Search,
  Shield,
  Sparkles,
  Sprout,
  Sun,
  Trash2,
  Wind,
  X,
} from "lucide-react";
import {
  getReciter,
  getUpcomingPrayer,
  JUZ_META,
  PRAYERS,
  RECITERS,
  type MoodPathwayDTO,
  type MutashabihatDTO,
  type PrayerKey,
  type SalahSlotDTO,
  type SurahDTO,
  type WirdDTO,
} from "@/lib/types";
import { formatRelativeTime } from "@/lib/arabic";
import { listOfflineSurahPacks } from "@/lib/offline-store";
import { useTilawah } from "./TilawahProvider";
import { GlassCard } from "./GlassCard";
import { PrePrayerGlanceModal } from "./PrePrayerGlanceModal";
import { MoodPathwayDrawer } from "./MoodPathwayDrawer";
import { MutashabihatModal } from "./MutashabihatModal";

const MOOD_ICONS: Record<string, typeof Wind> = {
  wind: Wind,
  compass: Compass,
  sun: Sun,
  heart: Heart,
  home: HomeIcon,
  shield: Shield,
};

const POPULAR_SURAH_IDS = new Set([1, 2, 12, 18, 19, 36, 55, 56, 67, 73, 78, 87, 93, 94, 112, 113, 114]);

interface LastReadPreview {
  verseKey: string;
  surahId: number;
  surahName: string;
  surahArabic: string;
  surahEnglish: string;
  pageNumber: number;
  juz: number;
  textUthmani: string;
  textIndopak: string;
  translationEn: string;
  lastReadAt: string;
}

export function HomeClient({
  lastRead,
  initialSlots,
  initialWirds,
  moods,
  surahs,
  featuredMutashabihat,
  stats,
}: {
  lastRead: LastReadPreview | null;
  initialSlots: SalahSlotDTO[];
  initialWirds: WirdDTO[];
  moods: MoodPathwayDTO[];
  surahs: SurahDTO[];
  featuredMutashabihat: MutashabihatDTO | null;
  stats: {
    vocabCount: number;
    threadCount: number;
    offlineCount: number;
    mutashabihatCount: number;
  };
}) {
  const router = useRouter();
  const { preferences, updatePreferences, showToast } = useTilawah();
  const [slots, setSlots] = useState<SalahSlotDTO[]>(initialSlots);
  const [wirds, setWirds] = useState<WirdDTO[]>(initialWirds);
  const [upcoming, setUpcoming] = useState<PrayerKey>("dhuhr");
  const [greeting, setGreeting] = useState({ line: "As-salamu alaykum", date: "" });
  const [glancePrayer, setGlancePrayer] = useState<PrayerKey | null>(null);
  const [activeMood, setActiveMood] = useState<MoodPathwayDTO | null>(null);
  const [mutModal, setMutModal] = useState<MutashabihatDTO[] | null>(null);
  const [wirdModalOpen, setWirdModalOpen] = useState(false);
  const [realOfflineCount, setRealOfflineCount] = useState<number>(0);

  useEffect(() => {
    listOfflineSurahPacks().then((p) => setRealOfflineCount(p.length));
  }, []);

  // Full Quran Directory controls
  const [dirTab, setDirTab] = useState<"surahs" | "juz" | "reciters">("surahs");
  const [surahFilter, setSurahFilter] = useState("");
  const [surahScope, setSurahScope] = useState<"all" | "popular" | "Makkah" | "Madinah">(
    "all"
  );
  const [expandAllSurahs, setExpandAllSurahs] = useState(false);

  const [newWird, setNewWird] = useState({
    title: "",
    schedule: "daily" as "daily" | "nightly" | "friday",
    targetCount: 10,
    unit: "verses",
    linkedSurahId: 67,
  });

  useEffect(() => {
    const id = window.setTimeout(() => {
      const now = new Date();
      setUpcoming(getUpcomingPrayer(now));
      const h = now.getHours();
      setGreeting({
        line: h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening",
        date: now.toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" }),
      });
    }, 0);
    return () => window.clearTimeout(id);
  }, []);

  const arClass =
    preferences.script === "indopak" ? "arabic-indopak" : "arabic-uthmani";
  const activeReciter = getReciter(preferences.reciter);

  const filteredSurahs = useMemo(() => {
    const q = surahFilter.trim().toLowerCase();
    return surahs.filter((s) => {
      if (surahScope === "popular" && !POPULAR_SURAH_IDS.has(s.id)) return false;
      if (
        (surahScope === "Makkah" || surahScope === "Madinah") &&
        s.revelationPlace !== surahScope
      ) {
        return false;
      }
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
  }, [surahs, surahFilter, surahScope]);

  const toggleSlotRecited = async (slot: SalahSlotDTO) => {
    try {
      const res = await fetch("/api/salah", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: slot.id, recitedToday: !slot.recitedToday }),
      });
      if (!res.ok) throw new Error("Save failed");
      setSlots((await res.json()).slots);
    } catch { showToast("Could not update Salah. Please try again.", "gold"); }
  };

  const updateWirdCount = async (wird: WirdDTO, nextCount: number) => {
    const clamped = Math.max(0, Math.min(wird.targetCount, nextCount));
    try {
      const res = await fetch("/api/wirds", {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: wird.id, currentCount: clamped }),
      });
      if (!res.ok) throw new Error("Save failed");
      setWirds((await res.json()).wirds);
      if (clamped === wird.targetCount && wird.currentCount < wird.targetCount) showToast(`Alhamdulillah — "${wird.title}" complete`, "success");
    } catch { showToast("Could not update wird. Please try again.", "gold"); }
  };

  const createWird = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newWird.title.trim()) return;
    try {
      const res = await fetch("/api/wirds", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: newWird.title.trim(),
          schedule: newWird.schedule,
          targetCount: Number(newWird.targetCount) || 10,
          unit: newWird.unit,
          linkedSurahId: Number(newWird.linkedSurahId) || null,
          linkedVerseKey: newWird.linkedSurahId ? `${newWird.linkedSurahId}:1` : null,
        }),
      });
      if (!res.ok) throw new Error("Save failed");
      {
        const data = await res.json();
        setWirds(data.wirds);
        setWirdModalOpen(false);
        setNewWird({
          title: "",
          schedule: "daily",
          targetCount: 10,
          unit: "verses",
          linkedSurahId: 67,
        });
        showToast("Gentle wird added", "success");
      }
    } catch {
      showToast("Could not save wird");
    }
  };

  const deleteWird = async (id: number) => {
    try {
      const res = await fetch(`/api/wirds?id=${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Delete failed");
      setWirds((await res.json()).wirds);
      showToast("Wird removed");
    } catch { showToast("Could not remove wird. Please try again.", "gold"); }
  };

  const listenWithReciter = (reciterId: string, reciterName: string) => {
    updatePreferences({ reciter: reciterId });
    showToast(`Playing with ${reciterName}`, "success");
    const targetSurah = lastRead?.surahId ?? 1;
    router.push(`/reader?surah=${targetSurah}&autoplay=1`);
  };

  const coreSlots = slots.filter((s) => !["sunnah", "witr", "tahajjud"].includes(s.prayer));
  const recitedCount = coreSlots.filter((s) => s.recitedToday).length;
  const upcomingMeta = PRAYERS.find((p) => p.key === upcoming) ?? PRAYERS[0];

  return (
    <div className="glass-home home-v2">
      {/* === 1. GREETING === */}
      <header className="motion-enter flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow" suppressHydrationWarning>{greeting.date || "Today"} · {(() => { const h = hijri(new Date()); return `${h.d} ${MONTHS_EN[h.m - 1]} ${h.y} AH`; })()}</p>
          <h1 className="mt-2 font-serif text-[2.1rem] sm:text-5xl font-medium leading-[1.05] tracking-tight text-ink" suppressHydrationWarning>
            {greeting.line}
            <span className="block text-ink-muted italic font-normal text-[1.35rem] sm:text-3xl mt-1.5">Make space for the Quran today.</span>
          </h1>
        </div>
        <button
          type="button"
          onClick={() => setGlancePrayer(upcoming)}
          className="inline-flex items-center gap-2.5 rounded-full border border-gold-line/70 bg-gold-soft px-4 py-2.5 text-sm font-semibold text-gold hover:brightness-95 transition"
        >
          <Clock className="w-4 h-4" />
          <span>Next: {upcomingMeta.name}</span>
          <span className="arabic-display leading-none text-base">{upcomingMeta.arabic}</span>
          <span className="hidden sm:inline text-[11px] font-medium text-ink-muted">60s glance</span>
        </button>
      </header>

      {/* === 2. CONTINUE + TODAY RING === */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5">
        <section aria-label="Continue reading" className="continue-card motion-enter lg:col-span-8 p-6 sm:p-9 flex flex-col justify-between gap-7 min-h-[300px]">
          <Image
            src="/images/hero-sanctuary.jpg"
            alt=""
            aria-hidden="true"
            fill
            priority
            sizes="(max-width: 1024px) 100vw, 640px"
            className="continue-card__art object-cover object-right"
          />
          <div className="space-y-4">
            <p className="eyebrow !text-[#dfc185] inline-flex items-center gap-2">
              <BookMarked className="w-3.5 h-3.5" /> {lastRead ? "Pick up where you left off" : "Begin your journey"}
              {lastRead && <span suppressHydrationWarning className="normal-case tracking-normal font-medium text-[#d9d2bd]">· {formatRelativeTime(lastRead.lastReadAt)}</span>}
            </p>
            {lastRead ? (
              <>
                <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                  <h2 className="font-serif text-3xl sm:text-4xl font-medium tracking-tight">{lastRead.surahName}</h2>
                  <span className="arabic-display text-2xl text-[#e6c27a] leading-none">{lastRead.surahArabic}</span>
                </div>
                <p className="cc-sub text-xs sm:text-[13px] font-medium">
                  Ayah {lastRead.verseKey} · Juz {lastRead.juz} · Page {lastRead.pageNumber}
                </p>
                <div className="cc-verse px-4 py-3.5 max-w-2xl space-y-1.5">
                  <p dir="rtl" className={`${arClass} text-xl sm:text-2xl text-right line-clamp-2 !leading-[2.1] text-[#fff8e8]`}>
                    {preferences.script === "indopak" ? lastRead.textIndopak : lastRead.textUthmani}
                  </p>
                  <p className="cc-sub text-xs sm:text-[13px] line-clamp-2 leading-relaxed">{lastRead.translationEn}</p>
                </div>
              </>
            ) : (
              <>
                <h2 className="font-serif text-3xl sm:text-4xl font-medium tracking-tight">Start with Al-Fatihah</h2>
                <p className="cc-sub text-sm max-w-lg leading-relaxed">Read, listen, and build a meaningful daily practice — all in one peaceful place.</p>
              </>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <Link href={lastRead ? `/reader?surah=${lastRead.surahId}&verse=${lastRead.verseKey}&resume=1` : "/reader?surah=1"} className="btn-gold">
              <BookOpen className="w-4 h-4" /> Continue {lastRead ? lastRead.verseKey : "reading"} <ArrowRight className="w-4 h-4" />
            </Link>
            <Link href={lastRead ? `/reader?surah=${lastRead.surahId}&autoplay=1` : "/reader?surah=1&autoplay=1"} className="btn-ghost-light">
              <Headphones className="w-4 h-4" /> Listen · {activeReciter.shortName}
            </Link>
            <Link href={lastRead ? `/reader?surah=${lastRead.surahId}&mode=mushaf&page=${lastRead.pageNumber}` : "/reader?surah=1&mode=mushaf&page=1"} className="btn-ghost-light">
              15-Line Mushaf
            </Link>
          </div>
        </section>

        <section aria-label="Today's progress" className="today-card motion-enter lg:col-span-4 p-6 flex flex-col gap-5">
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-xl font-semibold text-ink">Today</h2>
            <a href="#today" className="text-xs font-semibold text-accent hover:underline inline-flex items-center gap-1">Details <ArrowRight className="w-3.5 h-3.5" /></a>
          </div>
          {(() => {
            const C = 2 * Math.PI * 34;
            const salahPct = coreSlots.length ? recitedCount / coreSlots.length : 0;
            const wirdDone = wirds.filter((w) => w.currentCount >= w.targetCount).length;
            const wirdPct = wirds.length ? wirdDone / wirds.length : 0;
            return (
              <div className="grid grid-cols-2 gap-3">
                {[
                  { label: "Salah recited", value: `${recitedCount}/${coreSlots.length}`, pct: salahPct, gold: false },
                  { label: "Wirds done", value: `${wirdDone}/${wirds.length}`, pct: wirdPct, gold: true },
                ].map((r) => (
                  <div key={r.label} className="flex flex-col items-center gap-2 rounded-2xl bg-wash/70 border border-line p-3.5">
                    <div className="relative h-20 w-20">
                      <svg viewBox="0 0 80 80" className="h-full w-full -rotate-90" aria-hidden="true">
                        <circle cx="40" cy="40" r="34" fill="none" strokeWidth="7" className="ring-track" />
                        <circle cx="40" cy="40" r="34" fill="none" strokeWidth="7" className={`ring-fill ${r.gold ? "ring-fill--gold" : ""}`} strokeDasharray={C} strokeDashoffset={C * (1 - r.pct)} />
                      </svg>
                      <span className="absolute inset-0 grid place-items-center text-sm font-bold tabular-nums text-ink">{r.value}</span>
                    </div>
                    <span className="text-[11px] font-medium text-ink-muted text-center">{r.label}</span>
                  </div>
                ))}
              </div>
            );
          })()}
          <button
            type="button"
            onClick={() => setGlancePrayer(upcoming)}
            className="mt-auto flex items-center justify-between gap-3 rounded-2xl border border-gold-line/70 bg-gold-soft px-4 py-3 text-left hover:brightness-95 transition"
          >
            <span>
              <span className="block text-[11px] font-semibold uppercase tracking-wider text-ink-muted">Next prayer</span>
              <span className="block text-sm font-semibold text-gold">{upcomingMeta.name} · {upcomingMeta.window}</span>
            </span>
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-gold"><Clock className="w-3.5 h-3.5" /> 60s glance</span>
          </button>
          <p className="text-xs leading-relaxed text-ink-muted">
            No streak pressure — just a gentle picture of today. Tap <a href="#today" className="font-semibold text-accent">Details</a> to check things off.
          </p>
        </section>
      </div>

      {/* === 2b. QUICK TILES === */}
      <nav aria-label="Quick access" className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
        {[
          { href: "/reader?surah=1", label: "Reader", sub: "Read & study", Icon: BookOpen, gold: false },
          { href: "/listen", label: "Listen", sub: `${RECITERS.length} reciters`, Icon: Headphones, gold: false },
          { href: "/hifz", label: "Hifz & Salah", sub: "Memorize & plan", Icon: Compass, gold: true },
          { href: "/roots", label: "Roots", sub: `${stats.vocabCount} saved`, Icon: Sprout, gold: true },
          { href: "/library", label: "Library", sub: `${stats.threadCount} threads`, Icon: LibraryIcon, gold: false },
          { href: "/adhkar", label: "Hisnul Muslim", sub: new Date().getHours() < 15 ? "Morning adhkar" : "Evening adhkar", Icon: Sunrise, gold: true },
        ].map(({ href, label, sub, Icon, gold }) => (
          <Link key={label} href={href} className={`tile ${gold ? "tile--gold" : ""}`}>
            <span className="tile__icon"><Icon className="w-5 h-5" /></span>
            <span>
              <span className="block text-[15px] font-semibold text-ink">{label}</span>
              <span className="block text-xs text-ink-muted mt-0.5">{sub}</span>
            </span>
            <ArrowRight className="tile__arrow w-4 h-4" aria-hidden="true" />
          </Link>
        ))}
      </nav>

      <div className="flex flex-wrap items-center gap-2" aria-label="On this page">
        <span className="eyebrow mr-1">Jump to</span>
        {[["#today", "Today’s practice"], ["#browse", "Browse the Quran"], ["#discover", "Discover"]].map(([href, label]) => (
          <a key={href} href={href} className="pill-link">{label}</a>
        ))}
      </div>

      {/* === 3. DAILY BRIDGE: SALAH PLAN + GENTLE WIRDS === */}
      <section id="today" aria-label="Today's practice" className="scroll-mt-24 grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6 items-start">
        {/* Today's Salah Recitation Plan — crisp aligned columns */}
        <div className="lg:col-span-7 rounded-3xl card-calm p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-serif text-xl font-semibold text-ink">
                Today&apos;s Salah Recitation
              </h2>
              <p className="text-xs text-ink-muted mt-0.5">
                {recitedCount} of {coreSlots.length} rak&apos;ah slots recited · tap to
                check off or review cues
              </p>
            </div>
            <Link
              href="/hifz?tab=salah"
              className="text-xs font-semibold text-accent hover:underline inline-flex items-center gap-1"
            >
              Manage <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="space-y-2.5">
            {PRAYERS.filter((p) => !p.optional).map((p) => {
              const pSlots = slots
                .filter((s) => s.prayer === p.key)
                .sort((a, b) => a.rakah - b.rakah);
              const isNext = p.key === upcoming;
              return (
                <div
                  key={p.key}
                  className={`rounded-2xl border p-3.5 grid grid-cols-1 sm:grid-cols-[118px_1fr_auto] items-center gap-3 transition-colors ${
                    isNext
                      ? "border-accent/45 bg-accent-soft/30"
                      : "border-line bg-canvas/55"
                  }`}
                >
                  {/* Column 1: Prayer Name */}
                  <div className="flex sm:flex-col items-center sm:items-start justify-between gap-1">
                    <div className="flex items-center gap-1.5">
                      <span className="text-sm font-semibold text-ink">
                        {p.name}
                      </span>
                      <span className="arabic-display leading-none text-sm text-ink-muted">
                        {p.arabic}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-[11px] text-ink-muted">{p.window}</span>
                      {isNext && (
                        <span className="text-[9px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded bg-accent text-accent-ink">
                          Next
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Column 2: Straight 2-column R1 & R2 buttons */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {pSlots.map((slot) => (
                      <button
                        key={slot.id}
                        type="button"
                        onClick={() => toggleSlotRecited(slot)}
                        title={`Toggle recited: ${slot.label} (${slot.startVerseKey}–${slot.endVerseKey})`}
                        className={`w-full inline-flex items-center gap-1.5 px-2.5 py-2 rounded-xl text-xs border text-left transition-colors min-w-0 ${
                          slot.recitedToday
                            ? "bg-accent text-accent-ink border-accent"
                            : "bg-surface text-ink-soft border-line hover:border-accent/50 hover:text-ink"
                        }`}
                      >
                        <span
                          className={`w-3.5 h-3.5 rounded-full flex items-center justify-center border shrink-0 ${
                            slot.recitedToday
                              ? "border-accent-ink/70 bg-accent-ink/20"
                              : "border-line-strong"
                          }`}
                        >
                          {slot.recitedToday && <Check className="w-2.5 h-2.5" />}
                        </span>
                        <span className="text-[10px] opacity-75 font-mono shrink-0">
                          R{slot.rakah}
                        </span>
                        <span className="font-medium truncate">{slot.label}</span>
                      </button>
                    ))}
                  </div>

                  {/* Column 3: Glance button */}
                  <button
                    type="button"
                    onClick={() => setGlancePrayer(p.key)}
                    className="inline-flex items-center justify-center gap-1 text-[11px] font-semibold px-3 py-2 rounded-full bg-surface border border-line hover:border-gold-line hover:text-gold text-ink-soft transition-colors shrink-0"
                  >
                    <Clock className="w-3 h-3" />
                    Glance
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        {/* Zero-Pressure Daily Wirds */}
        <div className="lg:col-span-5 rounded-3xl card-calm p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-serif text-xl font-semibold text-ink">
                Gentle Wirds
              </h2>
              <p className="text-xs text-ink-muted mt-0.5">
                Optional targets · zero streak pressure
              </p>
            </div>
            <button
              type="button"
              onClick={() => setWirdModalOpen(true)}
              className="inline-flex items-center gap-1 text-xs font-semibold px-3 py-1.5 rounded-full bg-wash hover:bg-accent-soft text-ink-soft hover:text-accent border border-line transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              Add
            </button>
          </div>

          <div className="space-y-3">
            {wirds.map((w) => {
              const pct = Math.min(
                100,
                Math.round((w.currentCount / Math.max(1, w.targetCount)) * 100)
              );
              const done = w.currentCount >= w.targetCount;
              const badge =
                w.schedule === "friday"
                  ? "Fridays"
                  : w.schedule === "nightly"
                  ? "Nightly"
                  : "Daily";
              return (
                <div
                  key={w.id}
                  className="rounded-2xl border border-line bg-canvas/55 p-3.5 space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full bg-wash text-ink-muted border border-line">
                          {badge}
                        </span>
                        {done && (
                          <span className="text-[10px] font-semibold text-accent inline-flex items-center gap-0.5">
                            <Check className="w-3 h-3" /> Complete
                          </span>
                        )}
                      </div>
                      {w.linkedSurahId ? (
                        <Link
                          href={`/reader?surah=${w.linkedSurahId}`}
                          className="block text-sm font-semibold text-ink hover:text-accent mt-1 truncate"
                        >
                          {w.title}
                        </Link>
                      ) : (
                        <p className="text-sm font-semibold text-ink mt-1 truncate">
                          {w.title}
                        </p>
                      )}
                    </div>
                    <div className="flex items-baseline gap-1 shrink-0">
                      <span className="text-xs font-semibold tabular-nums text-ink-soft">
                        {w.currentCount}/{w.targetCount}
                      </span>
                      <span className="text-[11px] text-ink-muted">{w.unit}</span>
                    </div>
                  </div>

                  <div className="h-1.5 rounded-full bg-wash overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        done ? "bg-accent" : "bg-gold"
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      {!done ? (
                        <>
                          <button
                            type="button"
                            onClick={() => updateWirdCount(w, w.currentCount + 1)}
                            className="text-[11px] font-medium px-2.5 py-1 rounded-lg bg-surface border border-line hover:border-accent hover:text-accent transition-colors"
                          >
                            +1
                          </button>
                          {w.targetCount >= 10 && (
                            <button
                              type="button"
                              onClick={() => updateWirdCount(w, w.currentCount + 5)}
                              className="text-[11px] font-medium px-2.5 py-1 rounded-lg bg-surface border border-line hover:border-accent hover:text-accent transition-colors"
                            >
                              +5
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => updateWirdCount(w, w.targetCount)}
                            className="text-[11px] font-medium px-2.5 py-1 rounded-lg bg-accent-soft text-accent hover:bg-accent hover:text-accent-ink transition-colors"
                          >
                            Done
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() => updateWirdCount(w, 0)}
                          className="inline-flex items-center gap-1 text-[11px] font-medium text-ink-muted hover:text-ink"
                        >
                          <RotateCcw className="w-3 h-3" /> Reset for next cycle
                        </button>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => deleteWird(w.id)}
                      className="p-1 rounded-md text-ink-muted/60 hover:text-ink-muted hover:bg-wash"
                      aria-label={`Remove ${w.title}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* === 2. FULL QURAN DIRECTORY (ALL 114 SURAHS, 30 JUZ, 12 RECITERS) === */}
      <section id="browse" className="scroll-mt-24 rounded-3xl card-calm p-5 sm:p-6 space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h2 className="font-serif text-2xl font-semibold text-ink">
              The Noble Quran
            </h2>
            <p className="text-xs sm:text-sm text-ink-muted mt-0.5">
              Browse all {surahs.length} complete Surahs, 30 Juz, or listen with{" "}
              {RECITERS.length} reciters
            </p>
          </div>

          <div className="flex w-full sm:w-auto items-center bg-wash p-1 rounded-2xl sm:rounded-full border border-line self-start md:self-auto">
            {(
              [
                ["surahs", `Surahs (${surahs.length})`, BookOpen],
                ["juz", "Juz (30)", Layers],
                ["reciters", `Reciters (${RECITERS.length})`, Headphones],
              ] as const
            ).map(([key, label, Icon]) => (
              <button
                key={key}
                type="button"
                onClick={() => setDirTab(key)}
                aria-pressed={dirTab === key}
                className={`flex flex-1 sm:flex-none justify-center items-center gap-1 px-1.5 sm:px-3 py-2 rounded-xl sm:rounded-full text-[11px] sm:text-xs font-semibold whitespace-nowrap transition-colors ${
                  dirTab === key
                    ? "bg-surface text-accent shadow-2xs border border-line"
                    : "text-ink-soft hover:text-ink"
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {label}
              </button>
            ))}
          </div>
        </div>

        {dirTab === "surahs" && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="relative flex-1 max-w-sm">
                <Search className="w-4 h-4 text-ink-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={surahFilter}
                  onChange={(e) => setSurahFilter(e.target.value)}
                  aria-label="Find a Surah by name or number"
                  placeholder="Find Surah by name or # (e.g. Yasin, 36)…"
                  className="w-full pl-9 pr-3 py-2 rounded-full border border-line bg-canvas text-xs sm:text-sm text-ink focus:outline-none focus:border-accent"
                />
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    ["all", "All 114"],
                    ["popular", "Popular"],
                    ["Makkah", "Makkan"],
                    ["Madinah", "Madinan"],
                  ] as const
                ).map(([scope, label]) => (
                  <button
                    key={scope}
                    type="button"
                    onClick={() => setSurahScope(scope)}
                    aria-pressed={surahScope === scope}
                    className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${
                      surahScope === scope
                        ? "bg-accent text-accent-ink border-accent"
                        : "bg-canvas text-ink-soft border-line hover:bg-wash"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {(expandAllSurahs ? filteredSurahs : filteredSurahs.slice(0, 9)).map((s) => (
                <div
                  key={s.id}
                  className="group rounded-2xl border border-line bg-canvas/60 hover:border-accent/50 hover:bg-accent-soft/25 p-3 flex items-center justify-between gap-2 transition-colors"
                >
                  <Link
                    href={`/reader?surah=${s.id}`}
                    className="flex items-center gap-3 min-w-0 flex-1"
                  >
                    <span className="w-9 h-9 rounded-xl bg-surface border border-line group-hover:border-accent/40 group-hover:text-accent text-xs font-mono font-semibold text-ink-soft flex items-center justify-center shrink-0 transition-colors">
                      {s.id}
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-ink group-hover:text-accent truncate transition-colors">
                        {s.nameTranslit}
                      </p>
                      <p className="text-[11px] text-ink-muted truncate">
                        {s.nameEnglish} · {s.totalVerses} ayahs
                      </p>
                    </div>
                  </Link>

                  <div className="flex items-center gap-2 shrink-0">
                    <span className="arabic-display leading-none text-lg text-ink font-bold">
                      {s.nameArabic}
                    </span>
                    <Link
                      href={`/reader?surah=${s.id}&autoplay=1`}
                      title={`Listen to full Surah ${s.nameTranslit}`}
                      aria-label={`Play Surah ${s.nameTranslit}`}
                      className="w-10 h-10 rounded-full bg-surface border border-line hover:bg-accent hover:text-accent-ink hover:border-accent text-ink-muted flex items-center justify-center transition-colors"
                    >
                      <Play className="w-3 h-3 ml-0.5" />
                    </Link>
                  </div>
                </div>
              ))}
            </div>

            {filteredSurahs.length > 9 && (
              <div className="flex items-center justify-between pt-1 text-xs text-ink-muted">
                <span>
                  Showing {expandAllSurahs ? filteredSurahs.length : 9} of {filteredSurahs.length} Surahs
                </span>
                <button
                  type="button"
                  onClick={() => setExpandAllSurahs((e) => !e)}
                  aria-expanded={expandAllSurahs}
                  className="font-semibold text-accent hover:underline"
                >
                  {expandAllSurahs ? "Show fewer" : "Show all"}
                </button>
              </div>
            )}
          </div>
        )}

        {dirTab === "juz" && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-[460px] overflow-y-auto pr-1">
            {JUZ_META.map((j) => (
              <Link
                key={j.juz}
                href={`/reader?surah=${j.startSurah}&verse=${j.startKey}`}
                className="group rounded-2xl border border-line bg-canvas/60 hover:border-accent/50 hover:bg-accent-soft/25 p-3.5 flex items-center justify-between gap-2 transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-9 h-9 rounded-xl bg-accent-soft text-accent text-xs font-mono font-bold flex items-center justify-center shrink-0">
                    {j.juz}
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-ink group-hover:text-accent truncate">
                      Juz {j.juz} · {j.name}
                    </p>
                    <p className="text-[11px] text-ink-muted">
                      Starts {j.startKey} · Madani p.{j.startPage}
                    </p>
                  </div>
                </div>
                <span className="arabic-display leading-none text-lg text-gold font-bold shrink-0">
                  {j.arabic}
                </span>
              </Link>
            ))}
          </div>
        )}

        {dirTab === "reciters" && (
          <div className="space-y-4"><div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {RECITERS.slice(0, 6).map((r) => {
              const selected = activeReciter.id === r.id;
              return (
                <div
                  key={r.id}
                  className={`rounded-2xl border p-4 flex flex-col justify-between gap-3 transition-colors ${
                    selected
                      ? "border-accent bg-accent-soft/35"
                      : "border-line bg-canvas/60 hover:border-accent/45"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-ink truncate">
                        {r.name}
                      </p>
                      <p className="text-[11px] text-ink-muted mt-0.5">
                        {r.style} · {r.origin}
                      </p>
                    </div>
                    <span className="arabic-display leading-tight text-base text-gold font-bold text-right shrink-0">
                      {r.arabicName}
                    </span>
                  </div>
                  <div className="flex items-center justify-between pt-2 border-t border-line/70">
                    <span className="text-[10px] font-medium text-ink-muted">
                      {r.qdcId ? "Full Surah · Verse synced" : "Full Surah · Continuous"}
                    </span>
                    <button
                      type="button"
                      onClick={() => listenWithReciter(r.id, r.name)}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1 rounded-full bg-accent hover:bg-accent-hover text-accent-ink transition-colors"
                    >
                      <Play className="w-3 h-3 ml-0.5" />
                      {selected ? "Listen" : "Select & Play"}
                    </button>
                  </div>
                </div>
              );
            })}
          </div><Link href="/listen" className="inline-flex min-h-11 items-center gap-2 rounded-full border border-line px-4 text-sm font-semibold text-accent hover:bg-wash">Browse all {RECITERS.length} reciters <ArrowRight className="h-4 w-4" /></Link></div>
        )}
      </section>

      {/* === 4. LIFE & MOOD PATHWAYS === */}
      <section id="discover" className="scroll-mt-24 space-y-4">
        <div>
          <h2 className="font-serif text-2xl font-semibold text-ink">
            Life &amp; Mood Pathways
          </h2>
          <p className="text-xs sm:text-sm text-ink-muted mt-0.5">
            Curated quick-jumps for whatever your heart is carrying today
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 items-stretch">
          {moods.map((m) => {
            const Icon = MOOD_ICONS[m.icon] ?? Sparkles;
            return (
              <button
                key={m.slug}
                type="button"
                onClick={() => setActiveMood(m)}
                className="motion-lift group h-full text-left rounded-2xl card-calm p-5 hover:border-accent/50 transition-all flex flex-col justify-between gap-3.5"
              >
                <div className="flex items-start justify-between gap-3">
                  <span className="w-10 h-10 rounded-xl bg-accent-soft text-accent flex items-center justify-center group-hover:bg-accent group-hover:text-accent-ink transition-colors shrink-0">
                    <Icon className="w-5 h-5" strokeWidth={1.75} />
                  </span>
                  <span className="arabic-display leading-none text-xl text-gold font-bold">
                    {m.arabicLabel}
                  </span>
                </div>
                <div className="space-y-1">
                  <h3 className="text-[15px] font-semibold text-ink group-hover:text-accent transition-colors">
                    {m.title}
                  </h3>
                  <p className="text-xs text-ink-muted leading-relaxed">
                    {m.subtitle}
                  </p>
                </div>
                <div className="flex items-center justify-between text-[11px] font-medium text-ink-muted pt-2.5 border-t border-line/70">
                  <span>{m.verseKeys.length} curated verses</span>
                  <span className="text-accent inline-flex items-center gap-0.5 group-hover:translate-x-0.5 transition-transform">
                    Open <ArrowRight className="w-3 h-3" />
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* === 5. COMPANION STRIP === */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4 items-stretch">
        <div className="rounded-2xl card-calm p-5 flex flex-col justify-between gap-3">
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-gold">
                <GitCompare className="w-4 h-4" />
                Mutashabihat Guard
              </span>
              <span className="text-[11px] text-ink-muted">
                {stats.mutashabihatCount} pairs
              </span>
            </div>
            <p className="text-xs text-ink-soft leading-relaxed">
              Spot exact word and ending differences before they trip you up in
              Salah — like <strong className="text-ink">67:1 ↔ 25:1</strong> or{" "}
              <strong className="text-ink">3:133 ↔ 57:21</strong>.
            </p>
          </div>
          <div className="flex items-center gap-3 pt-1">
            {featuredMutashabihat && (
              <button
                type="button"
                onClick={() => setMutModal([featuredMutashabihat])}
                className="text-xs font-semibold text-accent hover:underline"
              >
                Peek 67:1 vs 25:1
              </button>
            )}
            <Link
              href="/hifz?tab=mutashabihat"
              className="text-xs font-medium text-ink-muted hover:text-ink ml-auto"
            >
              All pairs →
            </Link>
          </div>
        </div>

        <Link
          href="/library?tab=vocab"
          className="rounded-2xl card-calm p-5 flex flex-col justify-between gap-3 hover:border-accent/50 transition-colors"
        >
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-accent">
                <Sparkles className="w-4 h-4" />
                Root &amp; Frequency Deck
              </span>
              <span className="text-[11px] text-ink-muted">
                {stats.vocabCount} saved roots
              </span>
            </div>
            <p className="text-xs text-ink-soft leading-relaxed">
              Tap any Arabic word in the Reader to hear it, inspect its meaning
              and 3-letter root, and review flashcards.
            </p>
          </div>
          <span className="text-xs font-semibold text-accent pt-1">
            Explore 1,651 roots &amp; {stats.threadCount} threads →
          </span>
        </Link>

        <Link
          href="/library?tab=offline"
          className="rounded-2xl card-calm p-5 flex flex-col justify-between gap-3 hover:border-accent/50 transition-colors"
        >
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-accent">
                <Download className="w-4 h-4" />
                Offline Surah Packs
              </span>
            <span className="text-[11px] text-ink-muted">
              {realOfflineCount} saved locally
            </span>
            </div>
            <p className="text-xs text-ink-soft leading-relaxed">
              Save any of the 114 Surahs and full-Surah MP3 recitations to browser
              storage for smooth reading during commutes or flights.
            </p>
          </div>
          <span className="text-xs font-semibold text-accent pt-1">
            Manage offline storage →
          </span>
        </Link>
      </section>

      {/* Modals & Drawers */}
      <PrePrayerGlanceModal
        prayer={glancePrayer}
        slots={slots}
        script={preferences.script}
        onSelectPrayer={setGlancePrayer}
        onToggleRecited={toggleSlotRecited}
        onClose={() => setGlancePrayer(null)}
      />

      <MoodPathwayDrawer
        mood={activeMood}
        script={preferences.script}
        onClose={() => setActiveMood(null)}
      />

      <MutashabihatModal
        items={mutModal}
        script={preferences.script}
        onClose={() => setMutModal(null)}
      />

      {/* Add Wird Modal */}
      {wirdModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setWirdModalOpen(false)}
        >
          <form
            onSubmit={createWird}
            className="w-full max-w-md rounded-2xl border border-line bg-surface-elevated dock-shadow overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-line">
              <h3 className="font-serif text-lg font-semibold text-ink">
                New Gentle Wird
              </h3>
              <button
                type="button"
                onClick={() => setWirdModalOpen(false)}
                className="p-1.5 rounded-full hover:bg-wash text-ink-muted"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-ink-soft mb-1">
                  Title
                </label>
                <input
                  type="text"
                  required
                  value={newWird.title}
                  onChange={(e) =>
                    setNewWird({ ...newWird, title: e.target.value })
                  }
                  placeholder="e.g., Morning Surah Yasin"
                  className="w-full px-3 py-2 rounded-xl border border-line bg-canvas text-sm text-ink focus:outline-none focus:border-accent"
                />
              </div>
              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-xs font-semibold text-ink-soft mb-1">
                    Rhythm
                  </label>
                  <select
                    value={newWird.schedule}
                    onChange={(e) =>
                      setNewWird({
                        ...newWird,
                        schedule: e.target.value as "daily" | "nightly" | "friday",
                      })
                    }
                    className="w-full px-2.5 py-2 rounded-xl border border-line bg-canvas text-xs text-ink"
                  >
                    <option value="daily">Daily</option>
                    <option value="nightly">Nightly</option>
                    <option value="friday">Fridays</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-ink-soft mb-1">
                    Target
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={300}
                    value={newWird.targetCount}
                    onChange={(e) =>
                      setNewWird({
                        ...newWird,
                        targetCount: Number(e.target.value),
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-line bg-canvas text-xs text-ink"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-ink-soft mb-1">
                    Unit
                  </label>
                  <select
                    value={newWird.unit}
                    onChange={(e) =>
                      setNewWird({ ...newWird, unit: e.target.value })
                    }
                    className="w-full px-2.5 py-2 rounded-xl border border-line bg-canvas text-xs text-ink"
                  >
                    <option value="verses">verses</option>
                    <option value="pages">pages</option>
                    <option value="surahs">surahs</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-ink-soft mb-1">
                  Quick-jump Surah (all 114)
                </label>
                <select
                  value={newWird.linkedSurahId}
                  onChange={(e) =>
                    setNewWird({
                      ...newWird,
                      linkedSurahId: Number(e.target.value),
                    })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-line bg-canvas text-xs text-ink"
                >
                  {surahs.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.id}. {s.nameTranslit} ({s.nameEnglish})
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="flex justify-end gap-2 px-5 py-3.5 bg-wash/50 border-t border-line">
              <button
                type="button"
                onClick={() => setWirdModalOpen(false)}
                className="px-3.5 py-2 rounded-xl text-xs font-medium text-ink-soft hover:bg-wash"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-accent hover:bg-accent-hover text-accent-ink text-xs font-semibold"
              >
                Save Wird
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
