import type { BlurMode } from "@/lib/types";

export const BLUR_MODES: Array<{ id: BlurMode; label: string }> = [
  { id: "off", label: "Off" },
  { id: "words", label: "Words" },
  { id: "first-letter", label: "First-letter hint" },
  { id: "endings", label: "Verse endings" },
  { id: "random", label: "Random words" },
  { id: "verses", label: "Whole verses" },
];
