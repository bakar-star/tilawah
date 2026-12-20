"use client";

import { useEffect, useMemo, useState, type Dispatch, type SetStateAction } from "react";
import Link from "next/link";
import { daysBetween } from "@/lib/srs";
import { localDateKey } from "@/lib/local-date";
import { ramadanPlan } from "@/lib/khatam-plan";
import type { KhatamPlanDTO } from "@/lib/types";
import { useTilawah } from "@/components/TilawahProvider";

interface KhatamDraft {
  title: string;
  targetDays: number;
  currentPage: number;
  perPrayerMode: boolean;
  startDate: string;
}

export function KhatamPlannerPanel({
  khatam,
  setKhatam,
}: {
  khatam: KhatamPlanDTO | null;
  setKhatam: Dispatch<SetStateAction<KhatamPlanDTO | null>>;
}) {
  const { showToast } = useTilawah();
  const [khatamDraft, setKhatamDraft] = useState<KhatamDraft>({
    title: khatam?.title ?? "30-Day Khatam",
    targetDays: khatam?.targetDays ?? 30,
    currentPage: khatam?.currentPage ?? 1,
    perPrayerMode: khatam?.perPrayerMode ?? true,
    startDate: "",
  });
  const [todayKey, setTodayKey] = useState("");

  useEffect(() => {
    const timer = window.setTimeout(() => setTodayKey(localDateKey()), 0);
    return () => window.clearTimeout(timer);
  }, []);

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

  const saveKhatam = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    try {
      const response = await fetch("/api/khatam", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(khatamDraft),
      });
      if (!response.ok) throw new Error("Save failed");
      const data = await response.json();
      setKhatam(data.plan as KhatamPlanDTO);
      showToast("Khatam plan updated calmly", "success");
    } catch {
      showToast("Could not save your Khatam plan. Please try again.", "gold");
    }
  };

  return (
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

  );
}
