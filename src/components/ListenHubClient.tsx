"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Check, Headphones, ListMusic, Play, Plus, Search, Trash2 } from "lucide-react";
import { getReciter, RECITERS, type SurahDTO } from "@/lib/types";
import { useTilawah } from "./TilawahProvider";
import { useGlobalAudio } from "./GlobalAudioProvider";

const CURATED_PLAYLISTS = [
  { name: "Nightly Protection", desc: "Al-Mulk & 3 Quls", ids: [67, 112, 113, 114] },
  { name: "Friday Sunnah", desc: "Al-Kahf, Ad-Dukhan & Al-Jumu'ah", ids: [18, 44, 62] },
  { name: "Heart & Comfort", desc: "Ar-Rahman, Ad-Duha & Ash-Sharh", ids: [55, 93, 94] },
  { name: "Short Salah Surahs", desc: "Surahs 102–114", ids: [102, 103, 104, 105, 106, 107, 108, 109, 110, 111, 112, 113, 114] },
];

export function ListenHubClient({ surahs }: { surahs: SurahDTO[] }) {
  const { preferences, showToast } = useTilawah();
  const audio = useGlobalAudio();
  const [filterKind, setFilterKind] = useState<"all" | "murattal" | "mujawwad" | "warsh">("all");
  const [query, setQuery] = useState("");
  const [reciterQuery, setReciterQuery] = useState("");
  const [showAllReciters, setShowAllReciters] = useState(false);
  const [customQueue, setCustomQueue] = useState<number[]>([1, 36, 67]);

  const activeReciter = getReciter(preferences.reciter);

  const visibleReciters = useMemo(() => {
    const term = reciterQuery.trim().toLowerCase();
    return RECITERS.filter((r) => {
      if (term && !`${r.name} ${r.shortName} ${r.arabicName}`.toLowerCase().includes(term)) return false;
      if (filterKind === "warsh") return r.qiraat === "warsh";
      if (filterKind === "mujawwad") return r.kind === "mujawwad";
      if (filterKind === "murattal") return r.qiraat === "hafs" && r.kind !== "mujawwad";
      return true;
    });
  }, [filterKind, reciterQuery]);
  const displayedReciters = showAllReciters || reciterQuery.trim() ? visibleReciters : [
    ...visibleReciters.filter((reciter) => reciter.id === activeReciter.id),
    ...visibleReciters.filter((reciter) => reciter.id !== activeReciter.id),
  ].slice(0, 6);

  const filteredSurahs = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return surahs;
    const qc = q.replace(/[\s\-_'"`’]/g, "");
    return surahs.filter(
      (s) =>
        String(s.id) === q ||
        s.nameTranslit.toLowerCase().includes(q) ||
        s.nameTranslit.toLowerCase().replace(/[\s\-_'"`’]/g, "").includes(qc) ||
        s.nameEnglish.toLowerCase().includes(q)
    );
  }, [query, surahs]);

  const playPlaylist = (ids: number[], name: string) => {
    if (ids.length === 0) return;
    audio.setPlaylist(ids);
    const first = surahs.find((s) => s.id === ids[0]);
    showToast(`Playing "${name}" (${ids.length} Surahs)`, "success");
    void audio.playFullSurah({
      surahId: ids[0],
      surahName: first?.nameTranslit,
      totalVerses: first?.totalVerses,
      seekToSec: 0,
    });
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-6 sm:pt-8 space-y-8">
      <div className="motion-enter flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl sm:text-4xl font-medium text-ink flex items-center gap-3">
            <Headphones className="h-5 w-5 text-ink-muted" strokeWidth={1.5} aria-hidden="true" />
            Listen &amp; Reciters
          </h1>
          <p className="text-sm text-ink-muted mt-1">
            Listen to full Surahs in Hafs, Mujawwad, and Warsh. Playback continues while you browse.
          </p>
        </div>
      </div>

      {/* Keep reciter selection compact so queues and Surahs stay easy to reach. */}
      <section aria-labelledby="reciters-heading" className="glass-surface rounded-2xl card-calm p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div><h2 id="reciters-heading" className="font-serif text-2xl font-medium text-ink">Choose a reciter</h2><p className="text-xs text-ink-muted mt-1">Selected: {activeReciter.name}{!activeReciter.supportsAyahAudio ? " · full Surah only" : ""}</p></div>
          <label className="relative block w-full sm:w-64"><span className="sr-only">Search reciters</span><Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-ink-muted" aria-hidden="true" /><input value={reciterQuery} onChange={(event) => setReciterQuery(event.target.value)} placeholder="Find a reciter" className="w-full min-h-11 rounded-xl border border-line bg-surface pl-10 pr-3 text-sm text-ink" /></label>
        </div>
        <div aria-label="Reciter styles" className="flex flex-wrap items-center gap-2">
          {([["all", `All (${RECITERS.length})`], ["murattal", "Hafs"], ["mujawwad", "Mujawwad"], ["warsh", "Warsh"]] as const).map(([key, label]) => (
            <button key={key} type="button" onClick={() => { setFilterKind(key); setShowAllReciters(false); }} aria-pressed={filterKind === key} className={`min-h-11 rounded-lg border px-4 text-sm font-medium ${filterKind === key ? "border-line-strong bg-wash text-ink" : "border-line bg-surface text-ink-soft hover:bg-wash"}`}>{label}</button>
          ))}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {displayedReciters.map((r) => {
          const selected = activeReciter.id === r.id;
          return (
            <div
              key={r.id}
              className={`rounded-xl border p-4 flex flex-col justify-between gap-4 transition-colors ${
                selected ? "border-line-strong bg-wash/60" : "border-line bg-surface hover:border-line-strong"
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <p className="text-sm font-semibold text-ink">{r.name}</p>
                    {r.qiraat === "warsh" && (
                      <span className="text-xs font-medium text-ink-muted">Warsh</span>
                    )}
                    {r.kind === "mujawwad" && (
                      <span className="text-xs font-medium text-ink-muted">Mujawwad</span>
                    )}
                  </div>
                  <p className="text-xs text-ink-muted mt-0.5">{r.style} · {r.origin}</p>
                </div>
                <span className="arabic-display text-base font-normal text-ink-soft shrink-0">{r.arabicName}</span>
              </div>
              <div className="flex items-center justify-between pt-2 border-t border-line/70">
                <span className="text-xs text-ink-muted">
                  {r.qdcId ? "Verse-synced playback" : r.supportsAyahAudio ? "Surah and ayah audio" : "Full Surah only · no ayah audio"}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    audio.changeReciter(r.id);
                    const targetSid = audio.surahId ?? 1;
                    const s = surahs.find((x) => x.id === targetSid);
                    void audio.playFullSurah({
                      surahId: targetSid,
                      surahName: s?.nameTranslit,
                      totalVerses: s?.totalVerses,
                      reciterId: r.id,
                    });
                  }}
                  className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-line px-3 text-sm font-medium text-ink transition-colors hover:bg-wash"
                >
                  {selected ? <Check className="w-3 h-3" /> : <Play className="w-3 h-3 ml-0.5" />}
                  {selected ? "Active" : "Play"}
                </button>
              </div>
            </div>
          );
        })}
        </div>
        {visibleReciters.length === 0 && <p className="text-sm text-ink-muted">No reciters match your search and filter.</p>}
        {!reciterQuery.trim() && visibleReciters.length > 6 && <button type="button" onClick={() => setShowAllReciters((value) => !value)} aria-expanded={showAllReciters} className="min-h-11 rounded-lg border border-line px-4 text-sm font-medium text-ink hover:bg-wash">{showAllReciters ? "Show fewer reciters" : `Show all ${visibleReciters.length} reciters`}</button>}
      </section>

      {/* Curated Playlists + Custom Queue */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 space-y-3">
          <h2 className="font-serif text-xl font-semibold text-ink flex items-center gap-2">
            <ListMusic className="w-5 h-5 text-gold" /> Curated Listening Queues
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {CURATED_PLAYLISTS.map((pl) => (
              <div key={pl.name} className="rounded-2xl card-calm p-4 flex flex-col justify-between gap-3">
                <div>
                  <h3 className="text-sm font-semibold text-ink">{pl.name}</h3>
                  <p className="text-xs text-ink-muted mt-0.5">{pl.desc} · {pl.ids.length} Surahs</p>
                </div>
                <button
                  type="button"
                  onClick={() => playPlaylist(pl.ids, pl.name)}
                  className="self-start inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-accent-soft text-accent hover:bg-accent hover:text-accent-ink text-xs font-semibold transition-colors"
                >
                  <Play className="w-3 h-3" /> Play Queue
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-5 rounded-3xl card-calm p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-lg font-semibold text-ink">Your Custom Queue</h2>
            <button
              type="button"
              disabled={customQueue.length === 0}
              onClick={() => playPlaylist(customQueue, "Custom Queue")}
              className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-accent text-accent-ink text-xs font-semibold disabled:opacity-40"
            >
              <Play className="w-3 h-3" /> Play ({customQueue.length})
            </button>
          </div>
          {customQueue.length === 0 ? (
            <p className="text-xs text-ink-muted py-4 text-center">Add Surahs from the list below to build a custom queue.</p>
          ) : (
            <div className="space-y-1.5 max-h-44 overflow-y-auto">
              {customQueue.map((id) => {
                const s = surahs.find((x) => x.id === id);
                return (
                  <div key={id} className="flex items-center justify-between px-3 py-1.5 rounded-xl bg-canvas border border-line text-xs">
                    <span className="font-medium text-ink">{id}. {s?.nameTranslit}</span>
                    <button
                      type="button"
                      onClick={() => setCustomQueue((q) => q.filter((x) => x !== id))}
                      aria-label={`Remove ${s?.nameTranslit ?? `Surah ${id}`} from queue`}
                      className="p-2 text-ink-muted hover:text-ink"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* All 114 Surahs Quick Audio Browser */}
      <section className="rounded-3xl card-calm p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-serif text-xl font-semibold text-ink">All 114 Surahs</h2>
          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label="Find a Surah"
              placeholder="Find Surah…"
              className="w-full pl-9 pr-3 py-2 rounded-full border border-line bg-canvas text-xs text-ink"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-[420px] overflow-y-auto pr-1">
          {filteredSurahs.map((s) => {
            const isPlayingThis = audio.surahId === s.id && audio.phase === "playing";
            return (
              <div key={s.id} className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl border border-line bg-canvas/60">
                <Link href={`/reader?surah=${s.id}`} className="flex items-center gap-2.5 min-w-0 flex-1">
                  <span className="text-[11px] font-mono text-accent w-6">{s.id}</span>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-ink truncate">{s.nameTranslit}</p>
                    <p className="text-[10px] text-ink-muted truncate">{s.totalVerses} ayahs</p>
                  </div>
                </Link>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      if (!customQueue.includes(s.id)) setCustomQueue((q) => [...q, s.id]);
                      showToast(`Queued ${s.nameTranslit}`);
                    }}
                    className="p-1.5 rounded-full text-ink-muted hover:text-ink hover:bg-wash"
                    title="Add to queue"
                    aria-label={`Add ${s.nameTranslit} to queue`}
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      void audio.playFullSurah({
                        surahId: s.id,
                        surahName: s.nameTranslit,
                        totalVerses: s.totalVerses,
                        seekToSec: 0,
                      })
                    }
                    aria-label={`Play ${s.nameTranslit}`}
                    className={`w-10 h-10 rounded-full flex items-center justify-center ${
                      isPlayingThis ? "bg-accent text-accent-ink" : "bg-surface border border-line text-accent hover:bg-accent hover:text-accent-ink"
                    }`}
                  >
                    <Play className="w-3 h-3 ml-0.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
