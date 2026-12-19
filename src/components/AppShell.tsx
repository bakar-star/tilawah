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
  Sprout,
  Target,
  Sun,
  Sunset,
  WifiOff,
  UserRound,
  Download,
  Users,
  Sunrise,
  Ellipsis,
  CalendarDays,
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
  { key: "home", href: "/", label: "Home", hint: "Today at a glance", icon: Home },
  { key: "reader", href: "/reader", label: "Reader", hint: "Read & study", icon: BookOpen },
  { key: "listen", href: "/listen", label: "Listen", hint: "Reciters & playlists", icon: Headphones },
  { key: "adhkar", href: "/adhkar", label: "Hisnul Muslim", hint: "Daily adhkar & duas", icon: Sunrise },
  { key: "hifz", href: "/hifz", label: "Hifz & Salah", shortLabel: "Hifz", hint: "Memorize & plan", icon: Compass },
  { key: "library", href: "/library", label: "Library", hint: "Saved & offline", icon: Bookmark },
  { key: "circles", href: "/circles", label: "Circles", hint: "Shared weekly goal", icon: Users },
];

const MOBILE_KEYS = ["home", "reader", "listen", "adhkar", "hifz"];
const MOBILE_MORE = [
  { href: "/calendar", label: "Islamic calendar", icon: CalendarDays },
  { href: "/library", label: "Library", icon: Bookmark },
  { href: "/circles", label: "Circles", icon: Users },
  { href: "/practice", label: "Practice", icon: Target },
  { href: "/roots", label: "Roots Explorer", icon: Sprout },
];

const MORE_LINKS = [
  { href: "/calendar", label: "Islamic calendar", icon: CalendarDays },
  { href: "/practice", label: "Practice", icon: Target },
  { href: "/roots", label: "Roots Explorer", icon: Sprout },
  { href: "/library?tab=offline", label: "Offline downloads", icon: Download },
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
  const { t } = useI18n();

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
                const active = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    title={t("nav."+item.key)}
                    aria-current={active ? "page" : undefined}
                    className={`side-link ${active ? "is-active" : ""}`}
                  >
                    <span className="side-link__icon"><Icon className="w-[18px] h-[18px]" strokeWidth={active ? 2.2 : 1.8} /></span>
                    <span className="app-sidebar__label hidden xl:flex flex-col leading-tight min-w-0">
                      <span className="text-[14px] font-semibold truncate">{t("nav."+item.key)}</span>
                      <span className="text-[11px] font-normal text-ink-muted truncate">{t("hint."+item.key)}</span>
                    </span>
                  </Link>
                );
              })}
            </nav>

            <div className="hidden md:flex xl:hidden mt-4 flex-col gap-1.5 border-t border-line pt-4" aria-label="Explore">
              {MORE_LINKS.map((l) => {
                const Icon = l.icon;
                return (
                  <Link key={l.href} href={l.href} title={l.label} aria-label={l.label} className="side-link">
                    <span className="side-link__icon"><Icon className="w-[18px] h-[18px] text-gold" /></span>
                  </Link>
                );
              })}
            </div>

            <div className="hidden xl:block mt-6 px-3">
              <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-ink-muted mb-2">Explore</p>
              <div className="flex flex-col gap-0.5">
                {MORE_LINKS.map((l) => {
                  const Icon = l.icon;
                  return (
                    <Link key={l.href} href={l.href} className="flex items-center gap-2.5 rounded-xl px-2 py-2 text-[13px] text-ink-soft hover:bg-wash hover:text-ink transition-colors">
                      <Icon className="w-4 h-4 text-gold" /> {l.label}
                    </Link>
                  );
                })}
              </div>
            </div>

            <div className="mt-auto flex flex-col gap-2">
              {!isOnline && (
                <span className="inline-flex items-center justify-center gap-1.5 text-[11px] font-medium px-2.5 py-2 rounded-xl bg-gold-soft text-gold border border-gold-line/60" title="Offline mode active">
                  <WifiOff className="w-3.5 h-3.5" />
                  <span className="hidden xl:inline">Offline</span>
                </span>
              )}
              <div className="side-tools">
                <Link href="/account" aria-label="Your profile" title="Your profile" className="side-tool">
                  <UserRound className="w-[18px] h-[18px]" />
                  <span className="app-sidebar__label hidden xl:inline text-[13px] font-medium">Profile</span>
                </Link>
                <button type="button" onClick={cycleTheme} className="side-tool" title={`Switch theme (current: ${themeLabel})`} aria-label={`Switch theme, current is ${themeLabel}`}>
                  <ThemeIcon className="w-[18px] h-[18px]" />
                  <span className="app-sidebar__label hidden xl:inline text-[13px] font-medium">{themeLabel}</span>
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
                <Link href="/account" aria-label="Your profile" className="top-icon-btn"><UserRound className="w-[18px] h-[18px]" /></Link>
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

      {/* Mobile floating tab bar */}
      {!focusMode && !isSharePage && (
        <nav aria-label="Mobile navigation" className="app-mobile-nav float-nav no-print md:hidden">
          <div className="grid grid-cols-6 h-full">
            {NAV_ITEMS.filter((n) => MOBILE_KEYS.includes(n.key)).map((item) => {
              const active = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={`float-nav__item ${active ? "is-active" : ""}`}
                >
                  <Icon className="w-5 h-5" strokeWidth={active ? 2.2 : 1.75} />
                  <span>{item.key === "hifz" ? t("nav.hifzShort") : t("nav."+item.key)}</span>
                </Link>
              );
            })}
            <button type="button" popoverTarget="more-sheet" className="float-nav__item" aria-label="More pages">
              <Ellipsis className="w-5 h-5" strokeWidth={1.75} />
              <span>More</span>
            </button>
          </div>
          <div id="more-sheet" popover="auto" className="more-sheet">
            {MOBILE_MORE.map(({ href, label, icon: Icon }) => (
              <Link key={href} href={href} onClick={(e) => (e.currentTarget.closest("[popover]") as HTMLElement | null)?.hidePopover()}>
                <Icon className="w-4 h-4 text-gold" /> {label}
              </Link>
            ))}
          </div>
        </nav>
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
