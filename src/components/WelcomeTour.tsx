"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { CSSProperties } from "react";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  Compass,
  Home,
  Sunrise,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";

// Keep the existing marker so users who already finished the first-run intro
// are not shown onboarding again. They can replay it from Help at any time.
const KEY = "tilawah:welcome-v2";
const REPLAY_EVENT = "tilawah:replay-tour";
const CUTOUT_GAP = 8;
const TOUR_STEPS: Array<{
  id: string;
  icon: LucideIcon;
  title: string;
  description: string;
  targets?: string[];
}> = [
  {
    id: "welcome",
    icon: Compass,
    title: "Welcome to Tilawah",
    description: "A calm space for Quran reading, remembrance, and steady practice. This short tour shows where to begin—you can skip it or replay it from Help.",
  },
  {
    id: "home",
    icon: Home,
    title: "Your daily starting point",
    description: "Continue where you left off, and see the reading, Hifz, or prayer tasks you may want to pick up today.",
    targets: ["nav-home"],
  },
  {
    id: "read",
    icon: BookOpen,
    title: "Read, listen, and study",
    description: "Open the Reader, switch between Study and Mushaf, or explore recitation, saved materials, and Quranic roots from Read.",
    targets: ["nav-read"],
  },
  {
    id: "memorise",
    icon: Compass,
    title: "Build your review rhythm",
    description: "Save Hifz ranges, practise similar ayat, plan passages for Salah, and set a gentle Khatam pace.",
    targets: ["nav-memorise"],
  },
  {
    id: "daily",
    icon: Sunrise,
    title: "Make daily practice easy",
    description: "Hisnul Muslim, Tasbih, personal wirds, prayer planning, and the Islamic calendar all live in Daily.",
    targets: ["nav-daily"],
  },
  {
    id: "more",
    icon: Users,
    title: "Community, profile, and search",
    description: "On a phone, open More for Circles and Profile. Search is always nearby when you need a verse or topic.",
    targets: ["nav-more", "nav-profile"],
  },
];

type SpotlightRect = { top: number; left: number; width: number; height: number; radius: number };
type TooltipLayout = { top: number; left: number; width: number; side: "above" | "below"; arrowLeft: number };
type Viewport = { width: number; height: number };

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(value, max));
}

function findVisibleTarget(names: string[]): HTMLElement | null {
  for (const name of names) {
    const elements = document.querySelectorAll<HTMLElement>(`[data-tour="${name}"]`);
    for (const element of elements) {
      const rect = element.getBoundingClientRect();
      const style = window.getComputedStyle(element);
      if (rect.width > 0 && rect.height > 0 && style.display !== "none" && style.visibility !== "hidden") {
        return element;
      }
    }
  }
  return null;
}

function hasCompletedTour(): boolean {
  try {
    if (window.localStorage.getItem(KEY) === "1") return true;
  } catch {
    // Try the per-tab fallback below.
  }
  try {
    return window.sessionStorage.getItem(KEY) === "1";
  } catch {
    // If storage is unavailable, don't risk showing the tour on every visit.
    return true;
  }
}

export function WelcomeTour() {
  const [open, setOpen] = useState(false);
  const [stepIndex, setStepIndex] = useState(0);
  const [spotlight, setSpotlight] = useState<SpotlightRect | null>(null);
  const [tooltipLayout, setTooltipLayout] = useState<TooltipLayout | null>(null);
  const [viewport, setViewport] = useState<Viewport>({ width: 0, height: 0 });
  const dialogRef = useRef<HTMLElement>(null);
  const step = TOUR_STEPS[stepIndex];
  const StepIcon = step.icon;
  const isLastStep = stepIndex === TOUR_STEPS.length - 1;

  useEffect(() => {
    const id = window.setTimeout(() => {
      if (!hasCompletedTour()) setOpen(true);
    }, 1500);
    return () => window.clearTimeout(id);
  }, []);

  useEffect(() => {
    const replay = () => {
      setStepIndex(0);
      setOpen(true);
    };
    window.addEventListener(REPLAY_EVENT, replay);
    return () => window.removeEventListener(REPLAY_EVENT, replay);
  }, []);

  const finishTour = useCallback(() => {
    try {
      window.localStorage.setItem(KEY, "1");
    } catch {
      try { window.sessionStorage.setItem(KEY, "1"); } catch { /* ignore */ }
    }
    setOpen(false);
  }, []);

  const advance = useCallback(() => {
    if (stepIndex >= TOUR_STEPS.length - 1) finishTour();
    else setStepIndex((index) => Math.min(index + 1, TOUR_STEPS.length - 1));
  }, [finishTour, stepIndex]);

  const goBack = useCallback(() => setStepIndex((index) => Math.max(index - 1, 0)), []);

  useLayoutEffect(() => {
    if (!open) return;
    const targets = step.targets ?? [];
    const target = targets.length ? findVisibleTarget(targets) : null;
    if (target) {
      const rect = target.getBoundingClientRect();
      const outsideViewport = rect.top < 8 || rect.left < 8 || rect.bottom > window.innerHeight - 8 || rect.right > window.innerWidth - 8;
      if (outsideViewport) {
        const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        target.scrollIntoView({ block: "nearest", inline: "nearest", behavior: reduceMotion ? "auto" : "smooth" });
      }
    }

    const measure = () => {
      const width = window.innerWidth;
      const height = window.innerHeight;
      setViewport({ width, height });
      const activeTarget = targets.length ? findVisibleTarget(targets) : null;
      if (!activeTarget) {
        setSpotlight(null);
        setTooltipLayout(null);
        return;
      }

      const rect = activeTarget.getBoundingClientRect();
      const radius = Number.parseFloat(window.getComputedStyle(activeTarget).borderTopLeftRadius) || 8;
      const nextSpotlight: SpotlightRect = { top: rect.top, left: rect.left, width: rect.width, height: rect.height, radius };
      const tipWidth = Math.min(360, width - 24);
      const tipHeight = dialogRef.current?.getBoundingClientRect().height ?? 220;
      const belowSpace = height - rect.bottom - 16;
      const aboveSpace = rect.top - 16;
      const side = belowSpace >= tipHeight
        ? "below"
        : aboveSpace >= tipHeight
          ? "above"
          : belowSpace >= aboveSpace
            ? "below"
            : "above";
      const rawTop = side === "below" ? rect.bottom + 16 : rect.top - tipHeight - 16;
      const left = clamp(rect.left + rect.width / 2 - tipWidth / 2, 12, width - tipWidth - 12);
      const top = clamp(rawTop, 12, Math.max(12, height - tipHeight - 12));
      const arrowLeft = clamp(rect.left + rect.width / 2 - left - 7, 20, tipWidth - 28);

      setSpotlight(nextSpotlight);
      setTooltipLayout({ top, left, width: tipWidth, side, arrowLeft });
    };

    let frame = 0;
    const scheduleMeasure = () => {
      if (frame) window.cancelAnimationFrame(frame);
      frame = window.requestAnimationFrame(() => {
        frame = 0;
        measure();
      });
    };

    measure();
    const resizeObserver = new ResizeObserver(scheduleMeasure);
    if (targets.length) {
      for (const name of targets) {
        for (const element of document.querySelectorAll<HTMLElement>(`[data-tour="${name}"]`)) resizeObserver.observe(element);
      }
    }
    window.addEventListener("resize", scheduleMeasure);
    window.addEventListener("scroll", scheduleMeasure, true);
    window.visualViewport?.addEventListener("resize", scheduleMeasure);
    window.visualViewport?.addEventListener("scroll", scheduleMeasure);
    return () => {
      resizeObserver.disconnect();
      window.removeEventListener("resize", scheduleMeasure);
      window.removeEventListener("scroll", scheduleMeasure, true);
      window.visualViewport?.removeEventListener("resize", scheduleMeasure);
      window.visualViewport?.removeEventListener("scroll", scheduleMeasure);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, [open, step]);

  useEffect(() => {
    if (!open) return;
    const previouslyFocused = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    dialogRef.current?.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        finishTour();
        return;
      }
      if (event.key === "ArrowRight") {
        event.preventDefault();
        advance();
        return;
      }
      if (event.key === "ArrowLeft" && stepIndex > 0) {
        event.preventDefault();
        goBack();
        return;
      }
      if (event.key === "Enter" && document.activeElement === dialogRef.current) {
        event.preventDefault();
        advance();
        return;
      }
      if (event.key !== "Tab" || !dialogRef.current) return;
      const focusable = dialogRef.current.querySelectorAll<HTMLElement>(
        "button:not([disabled]), a[href], [tabindex]:not([tabindex='-1'])",
      );
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (!dialogRef.current.contains(document.activeElement)) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
        return;
      }
      if (event.shiftKey && (document.activeElement === first || document.activeElement === dialogRef.current)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    const keepFocusInDialog = (event: FocusEvent) => {
      if (event.target instanceof Node && dialogRef.current && !dialogRef.current.contains(event.target)) {
        dialogRef.current.focus();
      }
    };
    document.addEventListener("focusin", keepFocusInDialog);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("focusin", keepFocusInDialog);
      window.removeEventListener("keydown", onKeyDown);
      previouslyFocused?.focus();
    };
  }, [open, stepIndex, advance, goBack, finishTour]);

  if (!open) return null;

  const cutout = spotlight
    ? {
        left: Math.max(0, spotlight.left - CUTOUT_GAP),
        top: Math.max(0, spotlight.top - CUTOUT_GAP),
        right: Math.min(viewport.width, spotlight.left + spotlight.width + CUTOUT_GAP),
        bottom: Math.min(viewport.height, spotlight.top + spotlight.height + CUTOUT_GAP),
      }
    : null;
  const blockers = cutout
    ? [
        { key: "top", top: 0, left: 0, width: viewport.width, height: cutout.top },
        { key: "left", top: cutout.top, left: 0, width: cutout.left, height: cutout.bottom - cutout.top },
        { key: "right", top: cutout.top, left: cutout.right, width: viewport.width - cutout.right, height: cutout.bottom - cutout.top },
        { key: "bottom", top: cutout.bottom, left: 0, width: viewport.width, height: viewport.height - cutout.bottom },
      ].filter((blocker) => blocker.width > 0 && blocker.height > 0)
    : [{ key: "full", top: 0, left: 0, width: viewport.width, height: viewport.height }];

  const tipStyle = tooltipLayout
    ? ({
        top: tooltipLayout.top,
        left: tooltipLayout.left,
        width: tooltipLayout.width,
        "--tour-arrow-left": `${tooltipLayout.arrowLeft}px`,
      } as CSSProperties & { "--tour-arrow-left": string })
    : undefined;

  return (
    <div className="welcome-tour-layer" aria-hidden="false">
      <div className="welcome-tour-backdrop" aria-hidden="true">
        {blockers.map((blocker) => (
          <div
            key={blocker.key}
            className="welcome-tour-blocker"
            style={{ top: blocker.top, left: blocker.left, width: blocker.width, height: blocker.height }}
          />
        ))}
        {cutout && spotlight && (
          <div
            className="welcome-tour-ring"
            style={{
              top: cutout.top,
              left: cutout.left,
              width: cutout.right - cutout.left,
              height: cutout.bottom - cutout.top,
              borderRadius: Math.min((cutout.right - cutout.left) / 2, (cutout.bottom - cutout.top) / 2, spotlight.radius + CUTOUT_GAP),
            }}
          />
        )}
      </div>

      <section
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="welcome-tour-title"
        aria-describedby="welcome-tour-description"
        tabIndex={-1}
        className={`welcome-tour-tooltip ${spotlight ? "welcome-tour-tooltip--anchored" : "welcome-tour-tooltip--center"} ${tooltipLayout?.side === "above" ? "welcome-tour-tooltip--above" : "welcome-tour-tooltip--below"}`}
        style={tipStyle}
      >
        {spotlight && <span className="welcome-tour-tooltip__arrow" aria-hidden="true" />}
        <div className="flex items-center justify-between gap-4 border-b border-line px-5 py-4 sm:px-6">
          <div>
            <p aria-live="polite" className="text-[10px] font-bold uppercase tracking-[.16em] text-accent">Quick tour · {stepIndex + 1} of {TOUR_STEPS.length}</p>
            <div className="mt-2 h-1.5 w-40 max-w-[56vw] overflow-hidden rounded-full bg-wash" role="progressbar" aria-label="Walkthrough progress" aria-valuemin={1} aria-valuemax={TOUR_STEPS.length} aria-valuenow={stepIndex + 1}>
              <span className="block h-full rounded-full bg-accent transition-[width] duration-300" style={{ width: `${((stepIndex + 1) / TOUR_STEPS.length) * 100}%` }} />
            </div>
          </div>
          <button type="button" onClick={finishTour} aria-label="Close walkthrough" className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-line text-ink-muted transition hover:bg-wash hover:text-ink">
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="p-5 sm:p-6">
          <div key={step.id} className="welcome-tour-content">
            <div className="flex items-center gap-3">
              <span className="welcome-tour-icon grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-accent-soft text-accent">
                <StepIcon className="h-5 w-5" aria-hidden="true" />
              </span>
              <h2 id="welcome-tour-title" className="font-serif text-2xl font-semibold tracking-tight text-ink sm:text-3xl">{step.title}</h2>
            </div>
            <p id="welcome-tour-description" className="mt-3 text-sm leading-6 text-ink-muted">{step.description}</p>
          </div>
        </div>

        <div className="flex flex-col-reverse gap-3 border-t border-line bg-canvas/65 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <button type="button" onClick={finishTour} className="min-h-11 self-start text-sm font-medium text-ink-muted underline-offset-4 hover:text-ink hover:underline">Skip tour</button>
          <div className="flex items-center gap-2 sm:ml-auto">
            {stepIndex > 0 && (
              <button type="button" onClick={goBack} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-line bg-surface px-4 text-sm font-semibold text-ink transition hover:border-accent/40">
                <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back
              </button>
            )}
            <button type="button" onClick={advance} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-accent px-5 text-sm font-semibold text-accent-ink transition hover:bg-accent-hover">
              {isLastStep ? "Start exploring" : stepIndex === 0 ? "Show me around" : "Next"}
              {isLastStep ? <Check className="h-4 w-4" aria-hidden="true" /> : <ArrowRight className="h-4 w-4" aria-hidden="true" />}
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
