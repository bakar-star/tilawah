"use client";
import { useState, useSyncExternalStore, type CSSProperties } from "react";
import { Check, Heart, Languages, RotateCcw, Search, Share2, Sunrise, Sunset } from "lucide-react";
import { CATS, sessionNow, type Cat, type Session } from "@/lib/adhkar";
import { ALL_ITEMS, parseFavourites, searchItems, toggleFavourite, type Item } from "@/lib/adhkar-tools";
import { downloadVerseQuoteCard } from "@/lib/quote-card";
import { TasbihCounter } from "@/components/TasbihCounter";
import { useTilawah } from "@/components/TilawahProvider";

const FAV_KEY = "tilawah:adhkar:fav";
const dayKey = (s: string) => {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  return `tilawah:adhkar:${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}:${s}`;
};
const readCounts = (bucket: string): Record<string, number> => { try { return JSON.parse(localStorage.getItem(dayKey(bucket)) || "{}"); } catch { return {}; } };

export function AdhkarClient() {
  const { showToast } = useTilawah();
  const mounted = useSyncExternalStore(() => () => {}, () => true, () => false);
  const [view, setView] = useState<"adhkar" | "tasbih">("adhkar");
  const [picked, setPicked] = useState<Session | null>(null);
  const [cat, setCat] = useState<Cat | "fav">("daily");
  const [query, setQuery] = useState("");
  const [, bump] = useState(0);
  const session: Session = mounted ? picked ?? sessionNow() : "morning";
  const favs = mounted ? parseFavourites(localStorage.getItem(FAV_KEY)) : [];
  const searching = query.trim().length > 0;
  const mixed = searching || cat === "fav";
  const list: Item[] = searching ? searchItems(query) : cat === "fav" ? ALL_ITEMS.filter((d) => favs.includes(d.id)) : ALL_ITEMS.filter((d) => d.cat === cat);
  const bucketOf = (d: Item) => (d.cat === "daily" ? session : d.cat);
  const cache: Record<string, Record<string, number>> = {};
  const countOf = (d: Item) => { const b = bucketOf(d); if (mounted) cache[b] ??= readCounts(b); return cache[b]?.[d.id] ?? 0; };
  const showTr = mounted ? localStorage.getItem("tilawah:adhkar:tr") !== "0" : true;
  const evening = (d: Item) => session === "evening" && d.cat === "daily";

  const tap = (d: Item) => {
    const b = bucketOf(d);
    const counts = readCounts(b);
    if ((counts[d.id] ?? 0) >= d.count) return;
    try { localStorage.setItem(dayKey(b), JSON.stringify({ ...counts, [d.id]: (counts[d.id] ?? 0) + 1 })); } catch {}
    bump((n) => n + 1);
    try { navigator.vibrate?.(8); } catch {}
  };
  const resetSession = () => { try { localStorage.setItem(dayKey(cat === "daily" ? session : String(cat)), "{}"); } catch {} bump((n) => n + 1); };
  const toggleFav = (id: string) => { try { localStorage.setItem(FAV_KEY, JSON.stringify(toggleFavourite(favs, id))); } catch {} bump((n) => n + 1); };
  const share = async (d: Item) => {
    try {
      await downloadVerseQuoteCard({ verseKey: d.id, surahName: "Hisnul Muslim", arabicText: evening(d) && d.arEvening ? d.arEvening : d.ar, translationEn: d.en, heading: `HISNUL MUSLIM  ·  ${d.source.toUpperCase()}`, fileStem: `tilawah-dua-${d.id.replace(/[^a-z0-9-]/gi, "-")}` });
    } catch { showToast("Couldn’t make the image. Please try again.", "gold"); }
  };

  const finished = list.filter((d) => countOf(d) >= d.count).length;
  const allDone = list.length > 0 && finished === list.length;
  const emptyText = searching ? "No duas match that search." : cat === "fav" ? "Tap the heart on any dua to keep it here." : "";

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6 px-4 pb-8 pt-6 sm:px-6 sm:pt-10">
      <header className="flex items-end justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl font-medium tracking-tight sm:text-4xl">Hisnul Muslim</h1>
          <p className="mt-1 text-sm text-ink-muted">Daily remembrance, taken from the Fortress of the Muslim.</p>
        </div>
        <span className="arabic-display text-2xl leading-none text-gold" aria-hidden="true">حصن المسلم</span>
      </header>

      <div className="cat-chips" role="group" aria-label="Adhkar or tasbih">
        <button type="button" className="cat-chip" aria-pressed={view === "adhkar"} onClick={() => setView("adhkar")}>Adhkar</button>
        <button type="button" className="cat-chip" aria-pressed={view === "tasbih"} onClick={() => setView("tasbih")}>Tasbih</button>
      </div>

      {view === "tasbih" ? <TasbihCounter /> : (<>
        <label className="relative block">
          <span className="sr-only">Search duas</span>
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" aria-hidden="true" />
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search by Arabic, transliteration or meaning" className="min-h-11 w-full rounded-full border border-line bg-surface py-2 pl-10 pr-4 text-sm text-ink outline-none focus:border-accent" />
        </label>

        {!searching && <div className="cat-chips" role="group" aria-label="Choose by use">
          {CATS.map((c) => (
            <button key={c.id} type="button" className="cat-chip" aria-pressed={cat === c.id} onClick={() => setCat(c.id)}>{c.label}</button>
          ))}
          <button type="button" className="cat-chip" aria-pressed={cat === "fav"} onClick={() => setCat("fav")}>Favourites{favs.length ? ` (${favs.length})` : ""}</button>
        </div>}

        {cat === "daily" && !mixed && <div className="seg" data-s={session} role="group" aria-label="Time of day">
          <span className="seg__thumb" aria-hidden="true" />
          <button type="button" aria-pressed={session === "morning"} onClick={() => setPicked("morning")}><Sunrise className="h-4 w-4" aria-hidden="true" /> Morning</button>
          <button type="button" aria-pressed={session === "evening"} onClick={() => setPicked("evening")}><Sunset className="h-4 w-4" aria-hidden="true" /> Evening</button>
        </div>}

        <div className="flex items-center gap-3">
          <div className="adhkar-bar flex-1" role="progressbar" aria-valuemin={0} aria-valuemax={list.length} aria-valuenow={finished} aria-label="Adhkar completed">
            <span style={{ transform: `scaleX(${list.length ? finished / list.length : 0})` }} />
          </div>
          <span className="text-xs font-medium tabular-nums text-ink-muted">{finished}/{list.length}</span>
          <button type="button" className="top-icon-btn !h-9 !w-9" aria-pressed={showTr} onClick={() => { try { localStorage.setItem("tilawah:adhkar:tr", showTr ? "0" : "1"); } catch {} bump((n) => n + 1); }} aria-label="Show transliteration" title="Show transliteration"><Languages className="h-4 w-4" /></button>
          {!mixed && <button type="button" className="top-icon-btn !h-9 !w-9" onClick={resetSession} aria-label="Reset this session" title="Reset this session"><RotateCcw className="h-4 w-4" /></button>}
        </div>

        {!list.length && <p role="status" className="py-8 text-center text-sm text-ink-muted">{emptyText}</p>}

        <ol key={`${cat}-${searching}-${session}`} className="flex flex-col gap-3" aria-live="polite">
          {list.map((d, i) => {
            const n = countOf(d);
            const done = n >= d.count;
            const fav = favs.includes(d.id);
            return (
              <li key={d.id} className="dhikr p-5 sm:p-6" data-done={done ? 1 : 0} style={{ "--i": i } as CSSProperties}>
                <p dir="rtl" lang="ar" className="arabic-display text-[1.6rem] leading-[2.1] text-ink sm:text-[1.85rem]">{evening(d) && d.arEvening ? d.arEvening : d.ar}</p>
                {showTr && d.tr && <p lang="en" className="mt-3 text-[0.95rem] italic leading-relaxed text-ink-soft">{evening(d) && d.trEvening ? d.trEvening : d.tr}</p>}
                <p className="mt-3 max-w-prose text-sm leading-relaxed text-ink-soft">{d.en}</p>
                {d.audio && <audio className="mt-3 w-full" controls preload="none" src={d.audio} aria-label="Recitation" />}
                <div className="mt-4 flex items-center justify-between gap-3">
                  <span className="min-w-0 text-xs text-ink-muted">{d.source}</span>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <button type="button" className="top-icon-btn !h-11 !w-11" aria-pressed={fav} aria-label={fav ? "Remove from favourites" : "Add to favourites"} onClick={() => toggleFav(d.id)}><Heart className={`h-4 w-4 ${fav ? "fill-current text-accent" : ""}`} /></button>
                    <button type="button" className="top-icon-btn !h-11 !w-11" aria-label="Share as image" onClick={() => void share(d)}><Share2 className="h-4 w-4" /></button>
                    <button type="button" className="dhikr__btn" disabled={done} onClick={() => tap(d)} aria-label={done ? "Completed" : `Count one, ${d.count - n} remaining`}>
                      {done ? <><Check className="h-4 w-4" aria-hidden="true" /> Done</> : d.count === 1 ? "Mark as read" : `${n} / ${d.count}`}
                    </button>
                  </div>
                </div>
              </li>
            );
          })}
        </ol>

        {allDone && !mixed && <p role="status" className="motion-enter rounded-2xl bg-accent-soft px-5 py-4 text-center text-sm font-medium text-accent">{cat === "daily" ? `Your ${session} adhkar are complete.` : "All done for now. May Allah accept it."}</p>}
      </>)}
    </div>
  );
}
