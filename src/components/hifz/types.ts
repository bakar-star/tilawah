import type { PrayerKey } from "@/lib/types";

export interface EditableSalahSlot {
  prayer: PrayerKey;
  rakah: number;
  surahId: number;
  startVerseKey: string;
  endVerseKey: string;
  label: string;
  transitionCue: string;
}
