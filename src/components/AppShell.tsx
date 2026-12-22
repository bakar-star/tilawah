"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BookOpen,
  CheckCircle2,
  CircleHelp,
  Compass,
  Eye,
  Home,
  MoreHorizontal,
  Moon,
  Search,
  Sparkles,
  Sun,
  Sunset,
  WifiOff,
  Users,
  UserRound,
  Sunrise,
} from "lucide-react";
import { BrandMark } from "./BrandMark";
import { SearchModal } from "./SearchModal";
import { CommandPalette } from "./CommandPalette";
import { AutoTheme } from "./AutoTheme";
import { FocusTimer } from "./FocusTimer";
import { GlobalAudioDock } from "./GlobalAudioDock";
import { WelcomeTour } from "./WelcomeTour";
import { InstallPrompt } from "./InstallPrompt";
import { useTilawah } from "./TilawahProvider";
import { useI18n } from "@/lib/i18n";
import { useGlobalAudio } from "./GlobalAudioProvider";
import { isWorkspaceReadOnly } from "@/lib/static-api";

const NAV_ITEMS = [
  { key: "home", href: "/", hint: "Today at a glance", icon: Home, matches: ["/"] },
  { key: "read", href: "/read", hint: "Reader, listening & library", icon: BookOpen, matches: ["/read", "/reader", "/listen", "/library", "/roots"] },
  { key: "memorise", href: "/memorise", hint: "Hifz, practice & khatam", icon: Compass, matches: ["/memorise", "/hifz", "/practice", "/recite"] },
  { key: "daily", href: "/daily", hint: "Hisnul Muslim & calendar", icon: Sunrise, matches: ["/daily", "/adhkar", "/calendar"] },
  { key: "community", href: "/circles", hint: "Circles & shared goals", icon: Users, matches: ["/circles"] },
  { key: "profile", href: "/account", hint: "Your space & preferences", icon: UserRound, matches: ["/account"] },
];
const MOBILE_NAV_ITEMS = NAV_ITEMS.filter((item) => !["community", "profile"].includes(item.key));
const MORE_NAV_ITEMS = NAV_ITEMS.filter((item) => ["community", "profile"].includes(item.key));

function isNavItemActive(pathname: string, item: (typeof NAV_ITEMS)[number]) {
  return item.matches.some((route) => pathname === route || pathname.startsWith(`${route}/`));
}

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
  const { t } = useI18n();
  const [mobileMorePath, setMobileMorePath] = useState<string | null>(null);
  const mobileMoreOpen = mobileMorePath === pathname;

  useEffect(() => {
    if (!mobileMoreOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMobileMorePath(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mobileMoreOpen]);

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
      : preferences.theme === "sepia" || preferences.theme === "paper"
      ? Sunset
      : Moon;

  const themeLabel =
    preferences.theme === "daylight"
      ? "Daylight"
      : preferences.theme === "paper"
      ? "Soft Paper"
      : preferences.theme === "sepia"
      ? "Warm Sepia"
      : preferences.theme === "emerald"
      ? "Deep Emerald"
      : preferences.theme === "navy"
      ? "Midnight Navy"
      : "OLED Dark";
  const moreIsActive = MORE_NAV_ITEMS.some((item) => isNavItemActive(pathname, item));

  return (
    <div className="min-h-screen flex flex-col bg-canvas text-ink">
      <a href="#main-content" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[100] focus:rounded-xl focus:bg-accent focus:px-4 focus:py-3 focus:text-accent-ink">Skip to content</a>
      {!focusMode && !isSharePage && (
        <>
          {/* Desktop sidebar */}
          <aside
            aria-label="Sidebar"
            className="app-sidebar star-tile no-print hidden md:flex fixed inset-y-0 left-0 z-40 flex-col border-r border-line"
          >
            <Link
              href="/"
              className="app-sidebar__brand group flex items-center gap-3 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent"
            >
              <BrandMark className="w-10 h-10 shrink-0 transition-transform group-hover:scale-[1.04]" />
              <span className="app-sidebar__label hidden xl:flex flex-col leading-none">
                <span className="font-serif text-[22px] font-semibold tracking-tight text-ink">Tilawah</span>
                <span className="arabic-display mt-1 text-sm text-gold">تلاوة</span>
              </span>
            </Link>

            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="app-sidebar__search"
              aria-label="Search Quran"
            >
              <Search className="w-4 h-4 text-accent shrink-0" />
              <span className="app-sidebar__label hidden xl:inline flex-1 text-left">Search the Quran</span>
              <kbd className="hidden xl:inline text-[10px] text-ink-muted bg-wash px-1.5 py-0.5 rounded-md border border-line font-sans">⌘K</kbd>
            </button>

            <nav aria-label="Primary navigation" className="app-desktop-nav mt-6 flex flex-col gap-1.5">
              {NAV_ITEMS.map((item) => {
                const active = isNavItemActive(pathname, item);
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    title={t(`nav.${item.key}`)}
                    data-tour={`nav-${item.key}`}
                    aria-current={active ? "page" : undefined}
                    className={`side-link ${active ? "is-active" : ""}`}
                  >
                    <span className="side-link__icon"><Icon className="w-[18px] h-[18px]" strokeWidth={active ? 2.2 : 1.8} /></span>
                    <span className="app-sidebar__label hidden xl:flex flex-col leading-tight min-w-0">
                      <span className="text-[14px] font-semibold truncate">{t(`nav.${item.key}`)}</span>
                      <span className="text-[11px] font-normal text-ink-muted truncate">{t(`hint.${item.key}`)}</span>
                    </span>
                  </Link>
                );
              })}
            </nav>

            <div className="mt-auto flex flex-col gap-2">
              {!isOnline && (
                <span className="inline-flex items-center justify-center gap-1.5 text-[11px] font-medium px-2.5 py-2 rounded-xl bg-gold-soft text-gold border border-gold-line/60" title="Offline mode active">
                  <WifiOff className="w-3.5 h-3.5" />
                  <span className="hidden xl:inline">Offline</span>
                </span>
              )}
              <div className="side-tools">
                <button type="button" onClick={cycleTheme} className="side-tool" title={`Switch theme (current: ${themeLabel})`} aria-label={`Switch theme, current is ${themeLabel}`}>
                  <ThemeIcon className="w-[18px] h-[18px]" />
                  <span className="app-sidebar__label hidden xl:inline text-[13px] font-medium">{themeLabel}</span>
                </button>
                <button type="button" onClick={() => window.dispatchEvent(new Event("tilawah:replay-tour"))} className="side-tool" title="Take the app tour again" aria-label="Take the app tour again">
                  <CircleHelp className="w-[18px] h-[18px]" />
                  <span className="app-sidebar__label hidden xl:inline text-[13px] font-medium">Help · tour</span>
                </button>
              </div>
            </div>
          </aside>

          {/* Mobile top bar */}
          <header className="app-topbar no-print md:hidden sticky top-0 z-40">
            <div className="flex h-14 items-center justify-between gap-2 px-4">
              <Link href="/" className="inline-flex items-center gap-2 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent">
                <BrandMark className="w-8 h-8" />
                <span className="font-serif text-[20px] font-semibold tracking-tight text-ink">Tilawah</span>
                <span className="arabic-display !leading-none text-base text-gold">تلاوة</span>
              </Link>
              <div className="flex items-center gap-1.5">
                {!isOnline && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2.5 py-1 rounded-full bg-gold-soft text-gold border border-gold-line/60" title="Offline mode active">
                    <WifiOff className="w-3 h-3" /> Offline
                  </span>
                )}
                <button type="button" onClick={() => setSearchOpen(true)} className="top-icon-btn" aria-label="Search Quran"><Search className="w-[18px] h-[18px] text-accent" /></button>
                <button type="button" onClick={cycleTheme} className="top-icon-btn" aria-label={`Switch theme, current is ${themeLabel}`}><ThemeIcon className="w-[18px] h-[18px]" /></button>
              </div>
            </div>
          </header>
          {isWorkspaceReadOnly() && <div role="status" className="app-content-offset border-b border-gold-line bg-gold-soft px-4 py-2 text-center text-xs text-ink">Offline read-only mode. Reconnect and reload to save changes. <button type="button" className="font-semibold text-accent underline" onClick={() => window.location.reload()}>Reload</button></div>}
          <InstallPrompt />
        </>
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
        key={pathname}
        id="main-content"
        tabIndex={-1}
        className={`flex-1 motion-page ${!focusMode && !isSharePage ? "app-content-offset" : ""} ${
          !focusMode && !isSharePage
            ? showDock
              ? "pb-[calc(14rem+env(safe-area-inset-bottom))] md:pb-36"
              : "pb-[calc(7rem+env(safe-area-inset-bottom))] md:pb-12"
            : ""
        }`}
      >
        {children}
      </main>

      {!focusMode && !isReader && !isSharePage && (
        <footer className="app-content-offset no-print hidden md:block border-t border-line/80 py-6 mt-10">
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

      {/* Home is a first-class destination; less-frequent spaces live under More on phones. */}
      {!focusMode && !isSharePage && (
        <nav aria-label="Primary navigation" className="app-mobile-nav float-nav no-print md:hidden">
          <div className="grid h-full grid-cols-5">
            {MOBILE_NAV_ITEMS.map((item) => {
              const active = isNavItemActive(pathname, item);
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  data-tour={`nav-${item.key}`}
                  aria-current={active ? "page" : undefined}
                  onClick={() => setMobileMorePath(null)}
                  className={`float-nav__item ${active ? "is-active" : ""}`}
                >
                  <Icon className="h-5 w-5" strokeWidth={active ? 2.2 : 1.75} />
                  <span>{t(`nav.${item.key}`)}</span>
                </Link>
              );
            })}
            <button
              type="button"
              aria-expanded={mobileMoreOpen}
              aria-controls="mobile-more-menu"
              data-tour="nav-more"
              aria-current={moreIsActive ? "page" : undefined}
              onClick={() => setMobileMorePath(mobileMoreOpen ? null : pathname)}
              className={`float-nav__item ${mobileMoreOpen || moreIsActive ? "is-active" : ""}`}
            >
              <MoreHorizontal className="h-5 w-5" aria-hidden="true" />
              <span>{t("nav.more")}</span>
            </button>
          </div>
        </nav>
      )}
      {!focusMode && !isSharePage && mobileMoreOpen && (
        <>
          <button
            type="button"
            className="mobile-more-backdrop fixed inset-0 z-[55] md:hidden"
            onClick={() => setMobileMorePath(null)}
            aria-label="Close more navigation"
          />
          <nav id="mobile-more-menu" aria-label="More navigation" className="mobile-more-menu fixed z-[60] md:hidden">
            <p className="px-3 pb-2 pt-1 text-[10px] font-bold uppercase tracking-[.14em] text-ink-muted">More spaces</p>
            {MORE_NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = isNavItemActive(pathname, item);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  data-tour={`nav-${item.key}`}
                  aria-current={active ? "page" : undefined}
                  onClick={() => setMobileMorePath(null)}
                  className={`mobile-more-menu__link ${active ? "is-active" : ""}`}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                  {t(`nav.${item.key}`)}
                </Link>
              );
            })}
            <button type="button" onClick={() => { setMobileMorePath(null); window.dispatchEvent(new Event("tilawah:replay-tour")); }} className="mobile-more-menu__link w-full border-0 bg-transparent text-left" aria-label="Take the app tour again">
              <CircleHelp className="h-4 w-4" aria-hidden="true" />
              Take the tour again
            </button>
          </nav>
        </>
      )}

      <GlobalAudioDock />
      <SearchModal />
      <CommandPalette />
      <AutoTheme />
      <FocusTimer />
      {!focusMode && !isSharePage && <WelcomeTour />}

      <div
        aria-live="polite"
        role="status"
        className={`no-print fixed inset-x-4 sm:inset-x-auto sm:right-4 z-50 flex flex-col items-center sm:items-end gap-2 pointer-events-none ${
          showDock ? "bottom-[calc(12rem+env(safe-area-inset-bottom))] md:bottom-28" : "bottom-[calc(6.75rem+env(safe-area-inset-bottom))] md:bottom-6"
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
