"use client";

import { toArabicDigits } from "@/lib/arabic";

export function BrandMark({ className = "w-8 h-8" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect width="40" height="40" rx="11" fill="var(--accent-primary)" />
      <rect
        x="10.5"
        y="10.5"
        width="19"
        height="19"
        stroke="#E0BA6E"
        strokeWidth="1.2"
        strokeOpacity="0.85"
      />
      <rect
        x="10.5"
        y="10.5"
        width="19"
        height="19"
        transform="rotate(45 20 20)"
        stroke="#E0BA6E"
        strokeWidth="1.2"
        strokeOpacity="0.85"
      />
      <path
        d="M14 24.2V17.4C16.2 17.4 18.4 18.2 20 19.6C21.6 18.2 23.8 17.4 26 17.4V24.2C23.8 24.2 21.6 24.9 20 26.2C18.4 24.9 16.2 24.2 14 24.2Z"
        stroke="#F4E2B6"
        strokeWidth="1.35"
        strokeLinejoin="round"
      />
      <path d="M20 19.6V26.2" stroke="#F4E2B6" strokeWidth="1.2" />
    </svg>
  );
}

/**
 * Proportional Ayah end-medallion (scales cleanly with surrounding Arabic font size using em units!).
 * Sits above the behind-text highlight layer so active white numerals stay 100% crisp.
 */
export function AyahMedallion({
  number,
  active = false,
  hasMutashabihat = false,
  onClick,
  title,
  verseKey,
}: {
  verseKey?: string;
  number: number;
  active?: boolean;
  hasMutashabihat?: boolean;
  onClick?: () => void;
  title?: string;
}) {
  return (
    <button
      type="button"
      data-ve={verseKey}
      onClick={onClick}
      title={title ?? `Verse ${number}`}
      className={`relative z-[2] inline-flex items-center justify-center align-middle mx-[0.14em] rounded-full transition-transform hover:scale-105 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent shrink-0 ${
        active
          ? "text-accent-ink bg-accent"
          : "text-gold hover:bg-gold-soft"
      }`}
      style={{ width: "1.18em", height: "1.18em" }}
    >
      <svg
        viewBox="0 0 32 32"
        className="absolute inset-0 w-full h-full"
        fill="none"
        aria-hidden="true"
      >
        <circle
          cx="16"
          cy="16"
          r="13.2"
          stroke="currentColor"
          strokeWidth="1.2"
          strokeOpacity={active ? 0.55 : 0.85}
        />
        <circle
          cx="16"
          cy="16"
          r="10.2"
          stroke="currentColor"
          strokeWidth="0.7"
          strokeDasharray="2 2"
          strokeOpacity={active ? 0.5 : 0.65}
        />
      </svg>
      <span
        className="relative font-semibold leading-none arabic-display"
        style={{ fontSize: "0.46em" }}
      >
        {toArabicDigits(number)}
      </span>
      {hasMutashabihat && (
        <span
          className="absolute -top-[0.06em] -right-[0.06em] rotate-45 bg-gold ring-1 ring-surface"
          style={{ width: "0.3em", height: "0.3em" }}
          title="Similar verse (Mutashabihat) alert"
        />
      )}
    </button>
  );
}

export function SurahOrnamentBanner({
  nameArabic,
  nameTranslit,
  revelationPlace,
  totalVerses,
  compact = false,
}: {
  nameArabic: string;
  nameTranslit: string;
  revelationPlace: string;
  totalVerses: number;
  compact?: boolean;
}) {
  return (
    <div
      className={`relative z-[2] flex items-center justify-between rounded-xl border border-gold-line bg-gold-soft/55 ${
        compact ? "px-3 py-1.5" : "px-5 py-3"
      }`}
    >
      <div className="w-24 hidden sm:flex items-center justify-start">
        <span className="text-[10px] uppercase tracking-[0.14em] text-ink-muted font-medium">
          {revelationPlace}
        </span>
      </div>
      <div className="mx-auto flex items-center gap-3 text-center">
        <span className="text-gold text-xs select-none" aria-hidden="true">
          ۞
        </span>
        <span
          className={`arabic-display font-bold text-ink leading-snug ${
            compact ? "text-lg sm:text-xl" : "text-2xl sm:text-[30px]"
          }`}
        >
          سورة {nameArabic}
        </span>
        <span className="text-gold text-xs select-none" aria-hidden="true">
          ۞
        </span>
      </div>
      <div className="w-24 hidden sm:flex items-center justify-end">
        <span className="text-[10px] tracking-wide text-ink-muted font-medium whitespace-nowrap">
          {compact ? `${totalVerses}` : `${nameTranslit} · ${totalVerses}`}
        </span>
      </div>
    </div>
  );
}
