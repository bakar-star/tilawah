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
  eyebrow: string;
  title: string;
  description: string;
  targets?: string[];
}> = [
  {
    id: "welcome",
    icon: Compass,
    eyebrow: "Welcome",
    title: "Welcome to Tilawah",
    description: "A calm, focused place to read the Quran, memorise it and keep up your daily remembrance. This 30-second tour shows you where everything lives.",
  },
  {
    id: "home",
    icon: Home,
    eyebrow: "Home",
    title: "Start each day here",
    description: "Pick up exactly where you stopped, and see your reading streak, today’s review and prayer times in one view.",
    targets: ["nav-home"],
  },
  {
    id: "read",
    icon: BookOpen,
    eyebrow: "Read",
    title: "Read, listen and study",
    description: "Switch between Study Flow and the 15-line Mushaf, listen with your chosen reciter, and open tafsir without leaving the page.",
    targets: ["nav-read"],
  },
  {
    id: "memorise",
    icon: Compass,
    eyebrow: "Memorise",
    title: "Build a steady review habit",
    description: "Track Hifz ranges, practise similar verses and set a Khatam pace that fits your week.",
    targets: ["nav-memorise"],
  },
  {
    id: "daily",
    icon: Sunrise,
    eyebrow: "Daily",
    title: "Keep your day anchored",
    description: "Hisnul Muslim morning and evening adhkar, Tasbih, prayer planning and the Islamic calendar.",
    targets: ["nav-daily", "nav-more"],
  },
  {
    id: "more",
    icon: Users,
    eyebrow: "You",
    title: "Circles, profile and search",
    description: "Study with others in Circles, manage your preferences in Profile, and search any verse or topic from anywhere.",
    targets: ["nav-more", "nav-profile"],
  },
];

const WELCOME_HIGHLIGHTS: Array<{ icon: LucideIcon; label: string; text: string }> = [
  { icon: BookOpen, label: "Read and listen", text: "Study Flow, Mushaf and recitation" },
  { icon: Compass, label: "Memorise", text: "Hifz tracking and review" },
  { icon: Sunrise, label: "Daily remembrance", text: "Hisnul Muslim and Tasbih" },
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
      const tipWidth = Math.min(344, width - 24);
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
  const cutRadius = cutout && spotlight
    ? Math.min((cutout.right - cutout.left) / 2, (cutout.bottom - cutout.top) / 2, spotlight.radius + CUTOUT_GAP)
    : 0;
  const clipPath = cutout
    ? (() => {
        const { left: l, top: t, right: r, bottom: bt } = cutout;
        const k = cutRadius;
        const hole = `M${l + k} ${t}H${r - k}A${k} ${k} 0 0 1 ${r} ${t + k}V${bt - k}A${k} ${k} 0 0 1 ${r - k} ${bt}H${l + k}A${k} ${k} 0 0 1 ${l} ${bt - k}V${t + k}A${k} ${k} 0 0 1 ${l + k} ${t}Z`;
        return `path(evenodd, "M0 0H${viewport.width}V${viewport.height}H0Z ${hole}")`;
      })()
    : undefined;

  const tipStyle = tooltipLayout
    ? ({
        top: tooltipLayout.top,
        left: tooltipLayout.left,
        width: tooltipLayout.width,
        "--tour-arrow-left": `${tooltipLayout.arrowLeft}px`,
      } as CSSProperties & { "--tour-arrow-left": string })
    : undefined;

  const isWelcome = step.id === "welcome";

  return (
    <div className="welcome-tour-layer" aria-hidden="false">
      <div className="welcome-tour-backdrop" aria-hidden="true">
        <div
          className="welcome-tour-blocker"
          style={{ top: 0, left: 0, width: viewport.width, height: viewport.height, clipPath }}
        />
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
        data-welcome={isWelcome ? "1" : "0"}
        style={tipStyle}
      >
        {spotlight && <span className="welcome-tour-tooltip__arrow" aria-hidden="true" />}
        <button type="button" onClick={finishTour} aria-label="Close walkthrough" className="welcome-tour-close">
          <X className="h-4 w-4" aria-hidden="true" />
        </button>

        <div key={step.id} className="welcome-tour-content">
          {isWelcome ? (
            <div className="welcome-tour-hero">
              <span lang="ar" dir="rtl" className="welcome-tour-hero__mark arabic-display">تلاوة</span>
              <span className="welcome-tour-hero__sub">Tilawah</span>
            </div>
          ) : (
            <div className="welcome-tour-head">
              <span className="welcome-tour-icon" aria-hidden="true"><StepIcon className="h-5 w-5" /></span>
              <p className="welcome-tour-eyebrow" aria-live="polite">{step.eyebrow} · {stepIndex} of {TOUR_STEPS.length - 1}</p>
            </div>
          )}
          <div className="welcome-tour-body">
            <h2 id="welcome-tour-title" className="welcome-tour-title">{step.title}</h2>
            <p id="welcome-tour-description" className="welcome-tour-text">{step.description}</p>
            {isWelcome && (
              <ul className="welcome-tour-list">
                {WELCOME_HIGHLIGHTS.map(({ icon: Icon, label, text }) => (
                  <li key={label}>
                    <span aria-hidden="true"><Icon className="h-4 w-4" /></span>
                    <div><strong>{label}</strong><small>{text}</small></div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        <div className="welcome-tour-foot">
          <div className="welcome-tour-dots" role="progressbar" aria-label="Tour progress" aria-valuemin={1} aria-valuemax={TOUR_STEPS.length} aria-valuenow={stepIndex + 1}>
            {TOUR_STEPS.map((item, index) => <span key={item.id} data-state={index === stepIndex ? "active" : index < stepIndex ? "done" : "todo"} />)}
          </div>
          <div className="welcome-tour-actions">
            {stepIndex === 0 ? (
              <button type="button" onClick={finishTour} className="welcome-tour-btn welcome-tour-btn--ghost">Skip</button>
            ) : (
              <button type="button" onClick={goBack} className="welcome-tour-btn welcome-tour-btn--ghost">
                <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back
              </button>
            )}
            <button type="button" onClick={advance} className="welcome-tour-btn welcome-tour-btn--primary">
              {isLastStep ? "Get started" : isWelcome ? "Take the tour" : "Next"}
              {isLastStep ? <Check className="h-4 w-4" aria-hidden="true" /> : <ArrowRight className="h-4 w-4" aria-hidden="true" />}
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
