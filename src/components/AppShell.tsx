"use client";

import { useEffect, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BookOpen,
  Bookmark,
  CheckCircle2,
  Compass,
  Eye,
  Headphones,
  Home,
  Moon,
  Search,
  Sparkles,
  Sun,
  Sunset,
  WifiOff,
  UserRound,
} from "lucide-react";
import { BrandMark } from "./BrandMark";
import { SearchModal } from "./SearchModal";
import { GlobalAudioDock } from "./GlobalAudioDock";
import { useTilawah } from "./TilawahProvider";
import { useGlobalAudio } from "./GlobalAudioProvider";
import { isWorkspaceReadOnly } from "@/lib/static-api";

const NAV_ITEMS = [
  { href: "/", label: "Home", icon: Home },
  { href: "/reader", label: "Reader", icon: BookOpen },
  { href: "/listen", label: "Listen", icon: Headphones },
  { href: "/hifz", label: "Hifz & Salah", shortLabel: "Hifz", icon: Compass },
  { href: "/library", label: "Library", icon: Bookmark },
];

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const {
    preferences,
    cycleTheme,
    focusMode,
    setFocusMode,
    setSearchOpen,
    isOnline,
    toasts,
  } = useTilawah();
  const audio = useGlobalAudio();

  // Global keyboard shortcuts (F for Focus mode, Space play/pause outside inputs — Fix #25)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inField =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.tagName === "BUTTON" ||
          target.tagName === "A" ||
          target.isContentEditable);
      if (inField || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === " " && (pathname.startsWith("/reader") || audio.hasActiveTrack)) {
        e.preventDefault();
        audio.togglePlay();
      } else if (e.key.toLowerCase() === "f" && pathname.startsWith("/reader")) {
        e.preventDefault();
        setFocusMode(!focusMode);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [audio, focusMode, pathname, setFocusMode]);

  const isSharePage = pathname.startsWith("/threads/share/");
  const isReader = pathname.startsWith("/reader");
  const showDock = !focusMode && !isSharePage && (isReader || audio.hasActiveTrack);

  const ThemeIcon =
    preferences.theme === "daylight"
      ? Sun
      : preferences.theme === "sepia"
      ? Sunset
      : Moon;

  const themeLabel =
    preferences.theme === "daylight"
      ? "Daylight"
      : preferences.theme === "sepia"
      ? "Warm Sepia"
      : "OLED Dark";

  return (
    <div className="min-h-screen flex flex-col bg-canvas text-ink">
      <a href="#main-content" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[100] focus:rounded-xl focus:bg-accent focus:px-4 focus:py-3 focus:text-accent-ink">Skip to content</a>
      {!focusMode && !isSharePage && (
        <header
          className={`app-header no-print ${isReader ? "md:sticky" : "sticky"} top-0 z-40 border-b border-line bg-canvas/95 backdrop-blur-md`}
        >
          <div className="max-w-6xl mx-auto px-3 sm:px-6 h-16 flex items-center justify-between gap-2">
            <div className="flex items-center justify-start min-w-0">
              <Link
                href="/"
                className="inline-flex items-center gap-2.5 shrink-0 group focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent"
              >
                <BrandMark className="w-9 h-9 transition-transform group-hover:scale-[1.03]" />
                <div className="flex items-baseline gap-1.5 md:hidden lg:flex">
                  <span className="font-serif text-[21px] font-semibold tracking-tight text-ink">
                    Tilawah
                  </span>
                  <span className="arabic-display !leading-none text-base text-gold font-normal">
                    تلاوة
                  </span>
                </div>
              </Link>
            </div>

            <nav
              aria-label="Primary navigation"
              className="app-desktop-nav hidden md:flex items-center gap-0.5 bg-wash/80 p-1 rounded-full border border-line"
            >
              {NAV_ITEMS.map((item) => {
                const active =
                  item.href === "/"
                    ? pathname === "/"
                    : pathname.startsWith(item.href);
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    className={`flex items-center gap-1.5 px-2 lg:px-3 py-2 rounded-full text-[12px] lg:text-[13px] font-medium whitespace-nowrap transition-colors ${
                      active
                        ? "bg-surface text-accent shadow-xs border border-line"
                        : "text-ink-soft hover:text-ink"
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span className="lg:hidden">{item.shortLabel ?? item.label}</span><span className="hidden lg:inline">{item.label}</span>
                  </Link>
                );
              })}
            </nav>

            <div className="flex items-center justify-end gap-2 shrink-0">
              {!isOnline && (
                <span
                  className="inline-flex items-center gap-1 text-[11px] font-medium px-2.5 py-1 rounded-full bg-gold-soft text-gold border border-gold-line/60"
                  title="Offline mode active"
                >
                  <WifiOff className="w-3 h-3" />
                  <span className="hidden sm:inline">Offline</span>
                </span>
              )}

              <button
                type="button"
                onClick={() => setSearchOpen(true)}
                className="inline-flex items-center justify-center gap-2 h-11 min-w-11 px-3 rounded-full border border-line bg-surface hover:bg-wash text-ink-soft text-xs font-medium transition-colors"
                aria-label="Search Quran"
              >
                <Search className="w-3.5 h-3.5 text-accent" />
                <span className="hidden lg:inline">Search</span>
                <kbd className="hidden lg:inline text-[10px] text-ink-muted bg-wash px-1.5 py-0.5 rounded border border-line font-sans">
                  ⌘K
                </kbd>
              </button>

              <Link href="/account" aria-label="Your profile" title="Your profile" className="inline-flex items-center justify-center h-11 w-11 rounded-full border border-line bg-surface hover:bg-wash text-ink-soft">
                <UserRound className="w-4 h-4" />
              </Link>

              <button
                type="button"
                onClick={cycleTheme}
                className="inline-flex items-center justify-center h-11 w-11 rounded-full border border-line bg-surface hover:bg-wash text-ink-soft hover:text-ink transition-colors"
                title={`Switch theme (current: ${themeLabel})`}
                aria-label={`Switch theme, current is ${themeLabel}`}
              >
                <ThemeIcon className="w-4 h-4" />
              </button>
            </div>
          </div>
          {isWorkspaceReadOnly() && <div role="status" className="border-t border-gold-line bg-gold-soft px-4 py-2 text-center text-xs text-ink">Offline read-only mode. Reconnect and reload to save changes. <button type="button" className="font-semibold text-accent underline" onClick={() => window.location.reload()}>Reload</button></div>}
        </header>
      )}

      {focusMode && (
        <button
          type="button"
          onClick={() => setFocusMode(false)}
          className="no-print fixed top-4 right-4 z-50 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-surface/90 backdrop-blur-md border border-line text-xs font-medium text-ink-muted hover:text-ink hover:border-accent/50 shadow-sm opacity-75 hover:opacity-100 transition-all"
        >
          <Eye className="w-3.5 h-3.5" />
          Exit Focus (F)
        </button>
      )}

      <main
        id="main-content"
        tabIndex={-1}
        className={`flex-1 ${
          !focusMode && !isSharePage
            ? showDock
              ? "pb-[calc(13rem+env(safe-area-inset-bottom))] md:pb-36"
              : "pb-[calc(6rem+env(safe-area-inset-bottom))] md:pb-12"
            : ""
        }`}
      >
        {children}
      </main>

      {!focusMode && !isReader && !isSharePage && (
        <footer className="no-print hidden md:block border-t border-line/80 py-6 mt-10">
          <div className="max-w-6xl mx-auto px-6 flex items-center justify-between text-xs text-ink-muted">
            <p>
              <span className="font-serif text-sm text-ink-soft font-medium">
                Tilawah
              </span>{" "}
              · 114 Surahs · 6,236 Verses · 1,651 Roots · Hafs &amp; Warsh
            </p>
            <p className="flex items-center gap-3">
              <Link href="/roots" className="hover:text-accent hover:underline">
                Roots Explorer
              </Link>
              <span aria-hidden="true">·</span>
              <Link href="/listen" className="hover:text-accent hover:underline">
                Reciters &amp; Playlists
              </Link>
              <span aria-hidden="true">·</span>
              <Link href="/library?tab=offline" className="hover:text-accent hover:underline">
                Offline downloads
              </Link>
            </p>
          </div>
        </footer>
      )}

      {/* Mobile Bottom Tab Bar */}
      {!focusMode && !isSharePage && (
        <nav
          aria-label="Mobile navigation"
          className="app-mobile-nav no-print md:hidden fixed bottom-0 inset-x-0 z-40 h-[calc(4rem+env(safe-area-inset-bottom))] border-t border-line bg-surface/98 pb-[env(safe-area-inset-bottom)] backdrop-blur-md"
        >
          <div className="grid grid-cols-5 h-full px-1">
            {NAV_ITEMS.map((item) => {
              const active =
                item.href === "/"
                  ? pathname === "/"
                  : pathname.startsWith(item.href);
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={`flex flex-col items-center justify-center gap-1 text-[10px] font-medium transition-colors ${
                    active ? "text-accent" : "text-ink-muted"
                  }`}
                >
                  <span className={`flex h-7 w-12 items-center justify-center rounded-full ${active ? "bg-accent-soft" : ""}`}><Icon className="w-5 h-5" strokeWidth={active ? 2.2 : 1.75} /></span>
                  <span>{item.shortLabel ?? item.label}</span>
                </Link>
              );
            })}
          </div>
        </nav>
      )}

      <GlobalAudioDock />
      <SearchModal />

      <div
        aria-live="polite"
        role="status"
        className={`no-print fixed inset-x-4 sm:inset-x-auto sm:right-4 z-50 flex flex-col items-center sm:items-end gap-2 pointer-events-none ${
          showDock ? "bottom-[calc(10.5rem+env(safe-area-inset-bottom))] md:bottom-28" : "bottom-[calc(5rem+env(safe-area-inset-bottom))] md:bottom-6"
        }`}
      >
        {toasts.map((t) => (
          <div
            key={t.id}
            className="motion-toast pointer-events-auto flex items-center gap-2 px-4 py-3 rounded-xl bg-surface-elevated border border-line dock-shadow text-sm font-medium text-ink max-w-sm"
          >
            {t.tone === "success" ? (
              <CheckCircle2 className="w-4 h-4 text-accent shrink-0" />
            ) : t.tone === "gold" ? (
              <Sparkles className="w-4 h-4 text-gold shrink-0" />
            ) : (
              <span className="w-2 h-2 rounded-full bg-accent shrink-0" />
            )}
            <span>{t.message}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
