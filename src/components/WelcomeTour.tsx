"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  Compass,
  Headphones,
  Home,
  Search,
  Sunrise,
  UserRound,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";

// Reuse the old welcome key so returning users who already dismissed the brief
// welcome card are not unexpectedly shown a first-run walkthrough.
const KEY = "tilawah:welcome-v2";
const TOUR_STEPS: Array<{
  icon: LucideIcon;
  eyebrow: string;
  title: string;
  description: string;
  tips: string[];
}> = [
  {
    icon: Home,
    eyebrow: "Your starting point",
    title: "Find your way around",
    description: "Tilawah brings reading, memorisation, and daily practice together in one calm space.",
    tips: [
      "Home gives you a quick overview and a place to pick up again.",
      "Read, Memorise, and Daily are the main spaces in the navigation.",
      "On a phone, open More for Community and Profile. Search is always close by.",
    ],
  },
  {
    icon: BookOpen,
    eyebrow: "Read",
    title: "Make the Quran reader yours",
    description: "Choose the reading view that suits you and explore each passage at your own pace.",
    tips: [
      "Switch between Study and Mushaf views.",
      "Use translations, verse tools, and bookmarks as you read.",
      "Open the Reader from the Read space or continue from Home.",
    ],
  },
  {
    icon: Headphones,
    eyebrow: "Listen",
    title: "Listen and follow along",
    description: "Start a recitation and keep playback controls nearby while you read or move around the app.",
    tips: [
      "Choose a reciter and adjust playback from the audio dock.",
      "Use repeat and the sleep timer for a listening session that fits you.",
      "Search the Quran with the search button, or press Ctrl+K (⌘K on Mac).",
    ],
  },
  {
    icon: Compass,
    eyebrow: "Memorise",
    title: "Build a steady Hifz practice",
    description: "The Memorise space brings your memorisation tools and practice plans together.",
    tips: [
      "Organise your Hifz and keep track of what you are working on.",
      "Use Practice for focused recall and revision.",
      "Plan a Khatam when you want a gentle reading target.",
    ],
  },
  {
    icon: Sunrise,
    eyebrow: "Daily",
    title: "Keep daily practices gentle",
    description: "Small acts of remembrance and reflection are easy to return to—there are no streaks to maintain.",
    tips: [
      "Read morning and evening adhkar, and keep your count on this device.",
      "Find prayer planning, personal wirds, and the Islamic calendar in Daily.",
      "Choose a reflection pathway when you want a little space to pause.",
    ],
  },
  {
    icon: Users,
    eyebrow: "Community",
    title: "Share encouragement, not pressure",
    description: "Private Circles let family or a study group work toward a shared weekly reading goal.",
    tips: [
      "Create a circle or join one with an invite link.",
      "A full account is needed to create or join a circle.",
      "Circles share goal progress—not your verses, notes, or personal page counts.",
    ],
  },
  {
    icon: UserRound,
    eyebrow: "Make it yours",
    title: "Settle in at your own pace",
    description: "Your Profile is where you can adjust Tilawah to fit the way you like to read and practise.",
    tips: [
      "Choose your language, script, and display preferences.",
      "Your reading and practice tools are available whenever you return.",
      "You can revisit each space from the navigation at any time.",
    ],
  },
];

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
  const dialogRef = useRef<HTMLElement>(null);
  const step = TOUR_STEPS[stepIndex];
  const StepIcon = step.icon;
  const isLastStep = stepIndex === TOUR_STEPS.length - 1;

  useEffect(() => {
    const id = window.setTimeout(() => {
      if (!hasCompletedTour()) setOpen(true);
    }, 900);
    return () => window.clearTimeout(id);
  }, []);

  const finishTour = useCallback(() => {
    try {
      window.localStorage.setItem(KEY, "1");
    } catch {
      try { window.sessionStorage.setItem(KEY, "1"); } catch { /* ignore */ }
    }
    setOpen(false);
  }, []);

  const advance = () => {
    if (isLastStep) finishTour();
    else setStepIndex((index) => Math.min(index + 1, TOUR_STEPS.length - 1));
  };

  const goBack = () => setStepIndex((index) => Math.max(index - 1, 0));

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
      if (event.key !== "Tab" || !dialogRef.current) return;
      const focusable = dialogRef.current.querySelectorAll<HTMLElement>(
        "button:not([disabled]), a[href], [tabindex]:not([tabindex='-1'])",
      );
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && (document.activeElement === first || document.activeElement === dialogRef.current)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      previouslyFocused?.focus();
    };
  }, [open, finishTour]);

  if (!open) return null;

  return (
    <div className="responsive-modal-viewport fixed inset-0 z-[100] flex items-center justify-center bg-black/55 backdrop-blur-[2px]">
      <section
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="welcome-tour-title"
        aria-describedby="welcome-tour-description"
        tabIndex={-1}
        className="responsive-modal-panel relative w-full max-w-2xl overflow-hidden rounded-3xl border border-line bg-surface-elevated shadow-2xl outline-none"
      >
        <div className="flex items-center justify-between gap-4 border-b border-line px-5 py-4 sm:px-7">
          <div>
            <p aria-live="polite" className="text-[10px] font-bold uppercase tracking-[.16em] text-accent">A quick tour · {stepIndex + 1} of {TOUR_STEPS.length}</p>
            <div
              className="mt-2 h-1.5 w-40 max-w-[60vw] overflow-hidden rounded-full bg-wash"
              role="progressbar"
              aria-label="Walkthrough progress"
              aria-valuemin={1}
              aria-valuemax={TOUR_STEPS.length}
              aria-valuenow={stepIndex + 1}
            >
              <span className="block h-full rounded-full bg-accent transition-[width] duration-300" style={{ width: `${((stepIndex + 1) / TOUR_STEPS.length) * 100}%` }} />
            </div>
          </div>
          <button
            type="button"
            onClick={finishTour}
            aria-label="Skip walkthrough and close"
            className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-line text-ink-muted transition hover:bg-wash hover:text-ink"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="p-5 sm:p-8">
          <div className="flex items-center gap-3">
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-accent-soft text-accent">
              <StepIcon className="h-6 w-6" aria-hidden="true" />
            </span>
            <p className="text-xs font-bold uppercase tracking-[.14em] text-gold">{step.eyebrow}</p>
          </div>
          <h1 id="welcome-tour-title" className="mt-5 font-serif text-3xl font-semibold tracking-tight text-ink sm:text-4xl">{step.title}</h1>
          <p id="welcome-tour-description" className="mt-3 max-w-xl text-sm leading-6 text-ink-muted sm:text-base">{step.description}</p>
          <ul className="mt-5 space-y-3">
            {step.tips.map((tip) => (
              <li key={tip} className="flex items-start gap-3 text-sm leading-6 text-ink-soft">
                <Check className="mt-1 h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
                <span>{tip}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="flex flex-col-reverse gap-3 border-t border-line bg-canvas/65 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-7">
          <button type="button" onClick={finishTour} className="min-h-11 self-start text-sm font-medium text-ink-muted underline-offset-4 hover:text-ink hover:underline">
            Skip walkthrough
          </button>
          <div className="flex items-center gap-2 sm:ml-auto">
            {stepIndex > 0 && (
              <button type="button" onClick={goBack} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-line bg-surface px-4 text-sm font-semibold text-ink transition hover:border-accent/40">
                <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back
              </button>
            )}
            <button type="button" onClick={advance} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-accent px-5 text-sm font-semibold text-accent-ink transition hover:bg-accent-hover">
              {isLastStep ? "Start exploring" : "Next"}
              {isLastStep ? <Check className="h-4 w-4" aria-hidden="true" /> : <ArrowRight className="h-4 w-4" aria-hidden="true" />}
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
