import { normalizeArabic } from "./arabic";

export const norm = (s: string) => normalizeArabic(s).replace(/[^\u0621-\u064A]/g, "");

function lev(a: string, b: string): number {
  const m = a.length, n = b.length;
  let prev = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    const cur = [i];
    for (let j = 1; j <= n; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[n];
}

/** Forgiving word comparison: speech engines drop diacritics and fumble short words. */
export function similar(a: string, b: string): boolean {
  if (!a || !b) return false;
  if (a === b) return true;
  const strip = (w: string) => (w.length > 4 && w.startsWith("ال") ? w.slice(2) : w);
  const x = strip(a), y = strip(b);
  if (x === y) return true;
  const L = Math.max(x.length, y.length);
  if (L < 4) return false;
  return lev(x, y) <= (L >= 7 ? 2 : 1);
}

/**
 * Walk the spoken words in order and mark which target words were recited.
 * Allows skipping up to `window` target words ahead so one missed word does not stall everything.
 */
export function matchRecitation(target: string[], spoken: string[], window = 3): { matched: boolean[]; progress: number } {
  const t = target.map(norm);
  const matched = t.map(() => false);
  let j = 0;
  for (const raw of spoken) {
    const w = norm(raw);
    if (!w) continue;
    for (let k = j; k < Math.min(t.length, j + window); k++) {
      if (similar(w, t[k])) { matched[k] = true; j = k + 1; break; }
    }
  }
  const total = t.filter(Boolean).length || 1;
  return { matched, progress: matched.filter(Boolean).length / total };
}
