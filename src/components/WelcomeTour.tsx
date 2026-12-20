"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Bookmark,
  Check,
  Compass,
  Headphones,
  Home,
  Search,
  Sunrise,
  Target,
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
  flow: string[];
  tips: string[];
}> = [
  {
    icon: Home,
    eyebrow: "Home · your starting point",
    title: "Begin with today",
    description: "Home brings your reading, memorisation, and daily rhythm into one calm overview, so you can decide what matters now.",
    flow: ["Home", "Today’s progress", "Continue reading"],
    tips: [
      "Continue Reading returns to your last surah, verse, or Mushaf page.",
      "At a Glance surfaces useful reading, Hifz, and prayer information without turning it into a streak.",
      "Use the quick links or main navigation to move into Read, Memorise, and Daily.",
    ],
  },
  {
    icon: BookOpen,
    eyebrow: "Read · Quran reader",
    title: "Choose how you read",
    description: "The Reader keeps the Quran text at the center, with study tools close by when you want to explore more.",
    flow: ["Read", "Choose a passage", "Study or Mushaf"],
    tips: [
      "Open the surah picker to jump by surah, juz, or Mushaf page.",
      "Study Flow places translations and reflections alongside the ayat; Mushaf shows the 15-line page and fits it to your screen by default.",
      "Tap a word or ayah for meaning, tafsir, notes, bookmarks, and other study tools. Reading Settings lets you tailor the page.",
    ],
  },
  {
    icon: Headphones,
    eyebrow: "Read · listen",
    title: "Listen at your own pace",
    description: "Listen offers reciters and playlists, while playback stays close as you move between the app’s sections.",
    flow: ["Listen", "Choose a reciter", "Play across Tilawah"],
    tips: [
      "Filter reciters by style and qiraat, or browse the curated playlists.",
      "Start a surah and follow along in the Reader; the audio dock keeps playback controls available while you browse.",
      "Use repeat, playback speed, and the sleep timer to shape a session that works for you.",
    ],
  },
  {
    icon: Bookmark,
    eyebrow: "Read · Library & Roots",
    title: "Keep what you discover",
    description: "The Library gathers the things you want to return to, and Roots Explorer helps you investigate Quranic words.",
    flow: ["Library", "Save & organize", "Explore roots"],
    tips: [
      "Keep bookmarks, vocabulary, reading history, and study threads together in your Library.",
      "Download surah packs for offline reading, and use backup tools to move your local study data.",
      "Open Roots Explorer to search Arabic roots and find related words and verses.",
    ],
  },
  {
    icon: Compass,
    eyebrow: "Memorise · Hifz & Salah",
    title: "Build a steady Hifz routine",
    description: "Memorise brings review, prayer planning, and completion goals together, with room to move at your own pace.",
    flow: ["Memorise", "Add a passage", "Review in Salah"],
    tips: [
      "Save the ranges you are learning and set repetitions for focused practice.",
      "Review due passages with the gentle spaced-review tools, and keep similar ayat together with memory cues.",
      "Use the Salah planner to carry passages into prayer, or set a Khatam plan for a reading target.",
    ],
  },
  {
    icon: Target,
    eyebrow: "Memorise · Practice",
    title: "Train the places that need care",
    description: "Practice turns saved material and reading history into small recall sessions, so revision feels focused rather than overwhelming.",
    flow: ["Practice", "Recall a phrase", "Strengthen weak spots"],
    tips: [
      "Try the look-alike verse drill to distinguish passages that are easy to mix up.",
      "Review weak spots and mistakes to give attention to the passages that need another pass.",
      "Your progress is for your own guidance—there is no daily streak to keep alive.",
    ],
  },
  {
    icon: Sunrise,
    eyebrow: "Daily · remembrance & reflection",
    title: "Make space for daily practice",
    description: "Daily gathers remembrance, personal routines, prayer planning, and the Islamic calendar in one easy-to-return-to place.",
    flow: ["Daily", "Hisnul Muslim", "Wird & calendar"],
    tips: [
      "Open Hisnul Muslim for morning and evening adhkar, favourites, Tasbih, and counts saved on this device.",
      "Build personal wirds and prayer plans that suit your day; use the Daily link on sub-pages to return here.",
      "Check the Islamic calendar for Hijri dates, white days, and important dates throughout the year.",
    ],
  },
  {
    icon: Users,
    eyebrow: "More · Community",
    title: "Share encouragement, not pressure",
    description: "Private Circles let family or a study group work toward a shared weekly reading goal while keeping personal reading private.",
    flow: ["Circles", "Join or invite", "Share a weekly goal"],
    tips: [
      "Create a circle or join one with an invite link; creating and joining requires an account.",
      "Set a shared page goal and encourage each other through the week.",
      "Circles show the group’s goal progress—not your verses, notes, or personal page counts.",
    ],
  },
  {
    icon: Search,
    eyebrow: "More · Profile & search",
    title: "Make Tilawah feel like yours",
    description: "Profile holds your preferences, and Search helps you find a surah, verse, or topic wherever you are in the app.",
    flow: ["Profile", "Set preferences", "Search any time"],
    tips: [
      "Choose your theme, script, language, and reading preferences from your profile and settings.",
      "On a phone, Community and Profile live under More; Home, Read, Memorise, and Daily stay in the bottom navigation.",
      "Use the search button or Ctrl+K (⌘K on Mac) to quickly find Quran text and topics.",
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
          <div key={stepIndex} className="welcome-tour-step" aria-live="polite">
            <div className="flex items-center gap-3">
              <span className="welcome-tour-icon grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-accent-soft text-accent">
                <StepIcon className="h-6 w-6" aria-hidden="true" />
              </span>
              <p className="text-xs font-bold uppercase tracking-[.14em] text-gold">{step.eyebrow}</p>
            </div>
            <h1 id="welcome-tour-title" className="mt-5 font-serif text-3xl font-semibold tracking-tight text-ink sm:text-4xl">{step.title}</h1>
            <p id="welcome-tour-description" className="mt-3 max-w-xl text-sm leading-6 text-ink-muted sm:text-base">{step.description}</p>

            <div className="mt-5 rounded-2xl border border-line bg-canvas/65 p-3 sm:p-4">
              <p className="text-[10px] font-bold uppercase tracking-[.14em] text-ink-muted">A simple path through this space</p>
              <div className="mt-2 grid grid-cols-3 gap-2">
                {step.flow.map((item, index) => (
                  <div key={item} className="welcome-tour-flow-item min-w-0 rounded-xl border border-line/80 bg-surface px-2 py-2.5 sm:px-3" style={{ animationDelay: `${index * 55}ms` }}>
                    <span className="grid h-5 w-5 place-items-center rounded-full bg-accent-soft text-[10px] font-bold text-accent">{index + 1}</span>
                    <p className="mt-1.5 text-[10px] font-semibold leading-4 text-ink-soft sm:text-xs">{item}</p>
                  </div>
                ))}
              </div>
            </div>

            <ul className="mt-5 space-y-3">
              {step.tips.map((tip, index) => (
                <li key={tip} className="welcome-tour-tip flex items-start gap-3 text-sm leading-6 text-ink-soft" style={{ animationDelay: `${100 + index * 65}ms` }}>
                  <Check className="mt-1 h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
                  <span>{tip}</span>
                </li>
              ))}
            </ul>
          </div>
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
