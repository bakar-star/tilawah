import type { VerseDTO } from "../types";

/** One displayable word of a passage, numbered exactly as the recognition engine numbers it. */
export interface PassageWord {
  surah: number;
  ayah: number;
  /** 1-based, matches the engine's `WordRef.word`. */
  word: number;
  text: string;
  key: string;
}

export const wordKey = (surah: number, ayah: number, word: number) => `${surah}:${ayah}:${word}`;

// Waqf and annotation signs. They are written next to words but are not words the reciter says.
const MARK_ONLY = /^[\u06D6-\u06DC\u06DE\u06E2\u06E5\u06E6\u06E9\u06EB\u06EC\u200E\u200F]+$/u;
// Ta marbuta never starts a word: a token that does is a word the dataset split by a stray space (5:52 "دَآئِرَ ةٌ").
const WORD_TAIL = /^\u0629/u;

/**
 * Splits a verse into the words the engine counts. The dataset sometimes joins a pause sign to a word
 * ("عَرَبِيًّۭا ۚ") or two words into one entry ("بَعْدَ مَا"); both are normalised here so word numbers line up.
 */
export function verseWordTexts(verse: Pick<VerseDTO, "words" | "textUthmani">): string[] {
  const source = verse.words?.length ? verse.words.map((w) => w.textUthmani) : [verse.textUthmani];
  const out: string[] = [];
  let lead = "";
  for (const entry of source) {
    for (const token of entry.split(/\s+/u).filter(Boolean)) {
      if (MARK_ONLY.test(token)) {
        if (out.length) out[out.length - 1] += ` ${token}`;
        else lead = lead ? `${lead} ${token}` : token; // e.g. the hizb sign before the first word
      } else if (WORD_TAIL.test(token) && out.length) {
        out[out.length - 1] += token;
      } else {
        out.push(lead ? `${lead} ${token}` : token);
        lead = "";
      }
    }
  }
  return out;
}

/** The words of a consecutive ayah range, in reading order. */
export function buildPassage(verses: VerseDTO[], fromAyah: number, toAyah: number): PassageWord[] {
  const out: PassageWord[] = [];
  for (const verse of verses) {
    if (verse.ayahNumber < fromAyah || verse.ayahNumber > toAyah) continue;
    verseWordTexts(verse).forEach((text, i) =>
      out.push({ surah: verse.surahId, ayah: verse.ayahNumber, word: i + 1, text, key: wordKey(verse.surahId, verse.ayahNumber, i + 1) })
    );
  }
  return out;
}
