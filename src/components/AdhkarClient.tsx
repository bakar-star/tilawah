"use client";
import { useState, useSyncExternalStore } from "react";
import { Heart, Languages, RotateCcw, Search, Sunrise, Sunset } from "lucide-react";
import { CATS, sessionNow, type Cat, type Session } from "@/lib/adhkar";
import { ALL_ITEMS, parseFavourites, readAdhkarCounts, searchItems, toggleFavourite, writeAdhkarCounts, type Item } from "@/lib/adhkar-tools";
import { downloadVerseQuoteCard } from "@/lib/quote-card";
import { DuaCarousel } from "@/components/DuaCarousel";
import { TasbihCounter } from "@/components/TasbihCounter";
import { useTilawah } from "@/components/TilawahProvider";
import { SectionBackLink } from "@/components/SectionBackLink";

const FAV_KEY = "tilawah:adhkar:fav";

export function AdhkarClient() {
  const { showToast } = useTilawah();
  const mounted = useSyncExternalStore(() => () => {}, () => true, () => false);
  const [view, setView] = useState<"adhkar" | "tasbih">("adhkar");
  const [picked, setPicked] = useState<Session | null>(null);
  const [cat, setCat] = useState<Cat | "fav">("daily");
  const [typedQuery, setQuery] = useState<string | null>(null);
  const [, bump] = useState(0);
  const requestedQuery = mounted ? new URLSearchParams(window.location.search).get("q") ?? "" : "";
  const query = typedQuery ?? requestedQuery;
  const requestedSession = mounted ? new URLSearchParams(window.location.search).get("session") : null;
  const session: Session = mounted
    ? picked ?? (requestedSession === "evening" || requestedSession === "morning" ? requestedSession : sessionNow())
    : "morning";
  const favs = mounted ? parseFavourites(localStorage.getItem(FAV_KEY)) : [];
  const searching = query.trim().length > 0;
  const mixed = searching || cat === "fav";
  const list: Item[] = searching ? searchItems(query) : cat === "fav" ? ALL_ITEMS.filter((d) => favs.includes(d.id)) : ALL_ITEMS.filter((d) => d.cat === cat);
  const bucketOf = (d: Item) => (d.cat === "daily" ? session : d.cat);
  const cache: Record<string, Record<string, number>> = {};
  const countOf = (d: Item) => { const b = bucketOf(d); if (mounted) cache[b] ??= readAdhkarCounts(b); return cache[b]?.[d.id] ?? 0; };
  const showTr = mounted ? localStorage.getItem("tilawah:adhkar:tr") !== "0" : true;
  const evening = (d: Item) => session === "evening" && d.cat === "daily";

  const tap = (d: Item): boolean => {
    const b = bucketOf(d);
    const counts = readAdhkarCounts(b);
    const now = counts[d.id] ?? 0;
    if (now >= d.count) return false;
    writeAdhkarCounts(b, { ...counts, [d.id]: now + 1 });
    bump((n) => n + 1);
    try { navigator.vibrate?.(8); } catch {}
    return now + 1 >= d.count;
  };
  const resetSession = () => { writeAdhkarCounts(cat === "daily" ? session : String(cat), {}); bump((n) => n + 1); };
  const toggleFav = (id: string) => { try { localStorage.setItem(FAV_KEY, JSON.stringify(toggleFavourite(favs, id))); } catch {} bump((n) => n + 1); };
  const share = async (d: Item) => {
    try {
      await downloadVerseQuoteCard({ verseKey: d.id, surahName: "Hisnul Muslim", arabicText: evening(d) && d.arEvening ? d.arEvening : d.ar, translationEn: d.en, heading: `HISNUL MUSLIM  ·  ${d.source.toUpperCase()}`, fileStem: `tilawah-dua-${d.id.replace(/[^a-z0-9-]/gi, "-")}` });
    } catch { showToast("Couldn’t make the image. Please try again.", "gold"); }
  };

  const finished = list.filter((d) => countOf(d) >= d.count).length;
  const allDone = list.length > 0 && finished === list.length;
  const emptyText = searching ? "No duas match that search." : cat === "fav" ? "Tap the heart on any dua to keep it here." : "";
  const pickCat = (next: Cat | "fav") => { setQuery(""); setCat(next); };
  const listLabel = searching ? "Search results" : cat === "fav" ? "Favourite duas" : CATS.find((c) => c.id === cat)?.label ?? "Duas";

  const categoryButtons = (className: string, activeClass?: string) => (
    <>
      <button type="button" className={className} aria-pressed={!searching && cat === "fav"} onClick={() => pickCat("fav")}>
        <Heart className={`h-3.5 w-3.5 ${favs.length ? "fill-current" : ""}`} aria-hidden="true" />
        <span>Saved</span>
        {favs.length > 0 && <span className={activeClass ?? "adhkar-count"}>{favs.length}</span>}
      </button>
      {CATS.map((c) => (
        <button key={c.id} type="button" className={className} aria-pressed={!searching && cat === c.id} onClick={() => pickCat(c.id)}>
          <span>{c.label}</span>
        </button>
      ))}
    </>
  );

  const sessionSwitch = cat === "daily" && !mixed && (
    <div className="seg" data-s={session} role="group" aria-label="Time of day">
      <span className="seg__thumb" aria-hidden="true" />
      <button type="button" aria-pressed={session === "morning"} onClick={() => setPicked("morning")}><Sunrise className="h-4 w-4" aria-hidden="true" /> Morning</button>
      <button type="button" aria-pressed={session === "evening"} onClick={() => setPicked("evening")}><Sunset className="h-4 w-4" aria-hidden="true" /> Evening</button>
    </div>
  );

  return (
    <div className="adhkar-page mx-auto flex w-full max-w-6xl flex-col gap-3 px-4 pb-6 pt-4 sm:gap-4 sm:px-6 sm:pt-6 lg:pt-8">
      <header className="adhkar-head">
        <div className="flex min-w-0 items-center gap-3">
          <SectionBackLink href="/daily" label="Daily" compact />
          <div className="min-w-0">
            <h1 className="truncate font-serif text-lg sm:text-3xl font-semibold tracking-tight whitespace-nowrap">Hisnul Muslim</h1>
            <p className="hidden text-sm text-ink-muted md:block">Daily remembrance from the Fortress of the Muslim</p>
          </div>
        </div>
        <div className="seg adhkar-view" data-s={view === "tasbih" ? "evening" : "morning"} role="group" aria-label="Adhkar or tasbih">
          <span className="seg__thumb" aria-hidden="true" />
          <button type="button" aria-pressed={view === "adhkar"} onClick={() => setView("adhkar")}>Adhkar</button>
          <button type="button" aria-pressed={view === "tasbih"} onClick={() => setView("tasbih")}>Tasbih</button>
        </div>
        <span lang="ar" dir="rtl" className="adhkar-head__ar arabic-display whitespace-nowrap text-2xl leading-none text-gold" aria-hidden="true">حصن المسلم</span>
      </header>

      {view === "tasbih" ? (
        <div className="mx-auto w-full max-w-2xl"><TasbihCounter /></div>
      ) : (
        <div className="adhkar-layout">
          <aside className="adhkar-side" aria-label="Find a dua">
            <label className="relative block">
              <span className="sr-only">Search duas</span>
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" aria-hidden="true" />
              <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search duas" className="min-h-11 w-full rounded-full border border-line bg-surface py-2 pl-10 pr-4 text-sm text-ink outline-none focus:border-accent" />
            </label>
            <div className="cat-chips adhkar-chips" role="group" aria-label="Choose by use">{categoryButtons("cat-chip inline-flex items-center gap-1.5")}</div>
            <nav className="adhkar-cats" aria-label="Categories">{categoryButtons("adhkar-cat", "adhkar-count")}</nav>
          </aside>

          <section className="adhkar-main" aria-label={listLabel}>
            <div className="adhkar-toolbar">
              {sessionSwitch || <p className="adhkar-toolbar__title">{listLabel}</p>}
              <div className="adhkar-toolbar__meta">
                <span className="text-xs font-medium tabular-nums text-ink-muted" aria-hidden="true">{finished}/{list.length}</span>
                <button type="button" className="top-icon-btn !h-10 !w-10" aria-pressed={showTr} onClick={() => { try { localStorage.setItem("tilawah:adhkar:tr", showTr ? "0" : "1"); } catch {} bump((n) => n + 1); }} aria-label="Show transliteration" title="Show transliteration"><Languages className="h-4 w-4" /></button>
                {!mixed && <button type="button" className="top-icon-btn !h-10 !w-10" onClick={resetSession} aria-label="Reset this session" title="Reset this session"><RotateCcw className="h-4 w-4" /></button>}
              </div>
            </div>
            <div className="adhkar-bar" role="progressbar" aria-valuemin={0} aria-valuemax={list.length} aria-valuenow={finished} aria-label="Adhkar completed">
              <span style={{ transform: `scaleX(${list.length ? finished / list.length : 0})` }} />
            </div>

            {!list.length && <p role="status" className="rounded-2xl border border-dashed border-line-strong px-4 py-14 text-center text-sm text-ink-muted">{emptyText}</p>}

            {list.length > 0 && (
              <DuaCarousel
                key={`${cat}-${query}-${session}`}
                items={list}
                countOf={countOf}
                onTap={tap}
                favs={favs}
                onToggleFav={toggleFav}
                onShare={(d) => void share(d)}
                showTr={showTr}
                arabicFor={(d) => (evening(d) && d.arEvening ? d.arEvening : d.ar)}
                trFor={(d) => (evening(d) && d.trEvening ? d.trEvening : d.tr)}
                label={listLabel}
              />
            )}

            {allDone && !mixed && <p role="status" className="motion-enter rounded-2xl bg-accent-soft px-5 py-3 text-center text-sm font-medium text-accent">{cat === "daily" ? `Your ${session} adhkar are complete.` : "All done for now. May Allah accept it."}</p>}
          </section>
        </div>
      )}
    </div>
  );
}
