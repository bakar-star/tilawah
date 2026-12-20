"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Check, Clock, Edit3, Loader2, MapPin, Plus, RotateCcw, Sparkles } from "lucide-react";
import { PRAYERS, type PrayerKey, type SalahSlotDTO } from "@/lib/types";
import { useTilawah } from "@/components/TilawahProvider";
import type { EditableSalahSlot } from "./types";

export function SalahPlannerPanel({
  slots,
  upcoming,
  onSelectGlance,
  onToggleRecited,
  onResetAll,
  onEditSlot,
}: {
  slots: SalahSlotDTO[];
  upcoming: PrayerKey;
  onSelectGlance: (prayer: PrayerKey) => void;
  onToggleRecited: (slot: SalahSlotDTO) => void;
  onResetAll: () => void;
  onEditSlot: (slot: EditableSalahSlot) => void;
}) {
  const { preferences, updatePreferences, showToast } = useTilawah();
  const arClass = preferences.script === "indopak" ? "arabic-indopak" : "arabic-uthmani";
  const [cityInput, setCityInput] = useState(preferences.prayerCity || "");
  const [countryInput, setCountryInput] = useState(preferences.prayerCountry || "");
  const [timings, setTimings] = useState<Record<string, string> | null>(null);
  const [hijriDate, setHijriDate] = useState("");
  const [loadingTimes, setLoadingTimes] = useState(false);
  const [showOptionalPrayers, setShowOptionalPrayers] = useState(false);

  const fetchPrayerTimes = async (city: string, country: string) => {
    if (!city.trim() || !country.trim()) return;
    setLoadingTimes(true);
    try {
      const response = await fetch(`/api/prayer-times?city=${encodeURIComponent(city.trim())}&country=${encodeURIComponent(country.trim())}&method=${preferences.prayerMethod}`);
      if (response.ok) {
        const data = await response.json();
        setTimings(data.timings);
        setHijriDate(data.hijriDate || "");
        updatePreferences({ prayerCity: city.trim(), prayerCountry: country.trim() });
        showToast(`Prayer times updated for ${city.trim()}`, "success");
      } else {
        showToast("Could not find prayer times for that city");
      }
    } catch {
      showToast("Could not load prayer times. Please try again.", "gold");
    } finally {
      setLoadingTimes(false);
    }
  };

  useEffect(() => {
    if (preferences.prayerCity && preferences.prayerCountry && !timings) {
      const id = window.setTimeout(() => void fetchPrayerTimes(preferences.prayerCity, preferences.prayerCountry), 0);
      return () => window.clearTimeout(id);
    }
    // This mount-only lookup uses the stored location and prayer method.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const displayedPrayers = showOptionalPrayers ? PRAYERS : PRAYERS.filter((prayer) => !prayer.optional);

  return (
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
                    onClick={() => onSelectGlance(upcoming)}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-accent hover:bg-accent-hover text-accent-ink text-xs sm:text-sm font-semibold"
                  >
                    <Clock className="w-4 h-4" />
                    {PRAYERS.find((p) => p.key === upcoming)?.name} Glance
                  </button>
                  <button
                    type="button"
                    onClick={() => void onResetAll()}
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
                      onClick={() => onSelectGlance(p.key)}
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
                              onEditSlot({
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
                                  onEditSlot({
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
                              onClick={() => void onToggleRecited(slot)}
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

  );
}
