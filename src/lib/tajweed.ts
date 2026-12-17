/**
 * Real letter-level Tajweed parser for alquran.cloud `quran-tajweed` bracket markup.
 * Example input:  "تَبَ[n[ـٰ]رَكَ [h:9556[ٱ]لَّذِى"
 * Outputs per-word letter segments so words remain clickable, hoverable,
 * and aligned with the live playhead while ONLY the exact letters carrying
 * a rule are tinted!
 */

export type TajweedRuleCode =
  | "h" // Hamzat Wasl (silent)
  | "s" // Silent letter
  | "l" // Lam Shamsiyyah (silent)
  | "n" // Madd normal (2)
  | "p" // Madd permissible (2/4/6)
  | "o" // Madd obligatory (4-5)
  | "m" // Madd necessary / lazim (6)
  | "q" // Qalqalah
  | "g" // Ghunnah
  | "f" // Ikhfa
  | "c" // Ikhfa Shafawi
  | "i" // Iqlab
  | "a" // Idgham with Ghunnah
  | "u" // Idgham without Ghunnah
  | "w" // Idgham Shafawi
  | "d" // Idgham Mutajanisayn
  | "b"; // Idgham Mutaqaribayn

export type TajweedCategory =
  | "madd"
  | "madd_normal"
  | "qalqalah"
  | "silent"
  | "ghunnah"
  | "ikhfa"
  | "idgham"
  | "iqlab";

export interface TajweedSegment {
  text: string;
  rule?: TajweedRuleCode;
  cat?: TajweedCategory;
}

export const RULE_CATEGORY: Record<TajweedRuleCode, TajweedCategory> = {
  m: "madd",
  o: "madd",
  p: "madd",
  n: "madd_normal",
  q: "qalqalah",
  h: "silent",
  s: "silent",
  l: "silent",
  g: "ghunnah",
  f: "ikhfa",
  c: "ikhfa",
  i: "iqlab",
  a: "idgham",
  u: "idgham",
  w: "idgham",
  d: "idgham",
  b: "idgham",
};

export const HOTSPOT_CATEGORIES = new Set<TajweedCategory>([
  "madd",
  "qalqalah",
  "silent",
  "ghunnah",
]);

export const TAJWEED_LEGEND: Array<{
  cat: TajweedCategory;
  name: string;
  short: string;
  counts: string;
  hotspot: boolean;
  tip: string;
}> = [
  {
    cat: "madd",
    name: "Mandatory / Long Madd",
    short: "Long Madd",
    counts: "4–6 counts",
    hotspot: true,
    tip: "Hold the marked elongated vowel (ٓ) steadily before hamzah or shaddah.",
  },
  {
    cat: "qalqalah",
    name: "Qalqalah (Echoing Stop)",
    short: "Qalqalah",
    counts: "Light bounce",
    hotspot: true,
    tip: "Release ق ط ب ج د with a crisp, subtle echo when resting on sukoon.",
  },
  {
    cat: "silent",
    name: "Silent / Skipped Letter",
    short: "Silent",
    counts: "Unpronounced",
    hotspot: true,
    tip: "Hamzat al-wasl, solar lam, or silent spelling letters — glide straight past.",
  },
  {
    cat: "ghunnah",
    name: "Ghunnah (Nasal Hold)",
    short: "Ghunnah",
    counts: "2 counts",
    hotspot: true,
    tip: "Rest gently through the nasal passage on doubled نّ or مّ.",
  },
  {
    cat: "ikhfa",
    name: "Ikhfa (Concealment)",
    short: "Ikhfa",
    counts: "2 counts",
    hotspot: false,
    tip: "Blend noon sakinah / tanween / meem softly toward the next letter with ghunnah.",
  },
  {
    cat: "idgham",
    name: "Idgham (Merging)",
    short: "Idgham",
    counts: "Merge",
    hotspot: false,
    tip: "Merge the ending letter smoothly into the following letter (with or without ghunnah).",
  },
  {
    cat: "iqlab",
    name: "Iqlab (Conversion)",
    short: "Iqlab",
    counts: "2 counts",
    hotspot: false,
    tip: "Convert noon sakinah or tanween into a soft nasalized meem before ب.",
  },
  {
    cat: "madd_normal",
    name: "Natural Madd",
    short: "Natural",
    counts: "2 counts",
    hotspot: false,
    tip: "Hold a normal long vowel gently for 2 steady counts.",
  },
];

/**
 * Parses alquran.cloud bracket-annotated Tajweed string into an array of words,
 * each word containing letter-level TajweedSegments.
 * Handles cross-word rules (e.g. `[f:81[َىْءٍ ق]`) by closing/reopening cleanly at spaces.
 */
export function parseTajweedByWord(markup: string): TajweedSegment[][] {
  if (!markup) return [];
  const words: TajweedSegment[][] = [[]];

  const pushText = (txt: string, rule?: TajweedRuleCode) => {
    const parts = txt.split(/(\s+)/);
    for (const part of parts) {
      if (!part) continue;
      if (/^\s+$/.test(part)) {
        if (words[words.length - 1].length > 0) {
          words.push([]);
        }
        continue;
      }
      const cur = words[words.length - 1];
      const cat = rule ? RULE_CATEGORY[rule] : undefined;
      const last = cur[cur.length - 1];
      if (last && last.rule === rule) {
        last.text += part;
      } else {
        cur.push(rule ? { text: part, rule, cat } : { text: part });
      }
    }
  };

  // Stack supports nested tags (though alquran.cloud is typically 1-level deep)
  let i = 0;
  const n = markup.length;
  const stack: TajweedRuleCode[] = [];
  let buf = "";

  const flush = () => {
    if (buf) {
      pushText(buf, stack[stack.length - 1]);
      buf = "";
    }
  };

  while (i < n) {
    const ch = markup[i];
    if (ch === "[") {
      // Check pattern: [<code>(:<digits>)?[
      const m = markup.slice(i, i + 12).match(/^\[([a-z])(?::\d+)?\[/);
      if (m) {
        flush();
        stack.push(m[1] as TajweedRuleCode);
        i += m[0].length;
        continue;
      }
    }
    if (ch === "]" && stack.length > 0) {
      flush();
      stack.pop();
      i += 1;
      continue;
    }
    buf += ch;
    i += 1;
  }
  flush();

  return words.filter((w) => w.length > 0);
}

/**
 * Aligns parsed Tajweed word segments to the database `verse.words` array.
 * Falls back gracefully when counts differ slightly due to pause marks or standalone tokens.
 */
export function mapTajweedToWordIndex(
  markup: string,
  targetWordCount: number
): Map<number, TajweedSegment[]> {
  const result = new Map<number, TajweedSegment[]>();
  const parsed = parseTajweedByWord(markup);
  if (parsed.length === 0 || targetWordCount === 0) return result;

  if (parsed.length === targetWordCount) {
    for (let i = 0; i < parsed.length; i++) result.set(i + 1, parsed[i]);
    return result;
  }

  // Filter out pure pause/stop symbols if lengths differ
  const cleaned = parsed.filter((segs) => {
    const txt = segs.map((s) => s.text).join("");
    return /[ء-يٱ]/.test(txt);
  });

  const count = Math.min(cleaned.length, targetWordCount);
  for (let i = 0; i < count; i++) {
    result.set(i + 1, cleaned[i]);
  }
  return result;
}

/**
 * Simple word-level LCS sequence diff for Mutashabihat comparison (Fix #33).
 * Returns boolean array marking words in `wordsA` that differ from `wordsB`.
 */
export function diffWordSequence(
  wordsA: string[],
  wordsB: string[],
  norm: (s: string) => string
): boolean[] {
  const a = wordsA.map(norm);
  const b = wordsB.map(norm);
  const m = a.length;
  const n = b.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () =>
    new Array(n + 1).fill(0)
  );
  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      dp[i][j] =
        a[i] === b[j]
          ? 1 + dp[i + 1][j + 1]
          : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }
  const inLcs = new Array<boolean>(m).fill(false);
  let i = 0;
  let j = 0;
  while (i < m && j < n) {
    if (a[i] === b[j]) {
      inLcs[i] = true;
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      i++;
    } else {
      j++;
    }
  }
  return inLcs.map((v) => !v);
}
