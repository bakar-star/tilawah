import type { PassageWord } from "./words";

/** Small deterministic PRNG so a hidden-word layout stays put while the screen re-renders. */
export function mulberry32(seed: number) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface HiddenOptions {
  /** 0..1 share of words (or ayahs) to hide */
  share: number;
  wholeAyahs: boolean;
  /** keep the first word of every ayah visible as a cue (ignored when whole ayahs are hidden) */
  cue: boolean;
  seed: number;
}

/** Which words start hidden in "Hidden ayahs" mode. Always hides at least one word when share > 0. */
export function pickHidden(passage: PassageWord[], o: HiddenOptions): Set<string> {
  const rnd = mulberry32(o.seed);
  const hidden = new Set<string>();
  if (o.wholeAyahs) {
    const ayahs = [...new Set(passage.map((w) => w.ayah))];
    const want = Math.max(1, Math.round(ayahs.length * o.share));
    const order = ayahs.map((a) => [rnd(), a] as const).sort((x, y) => x[0] - y[0]).slice(0, want).map((x) => x[1]);
    for (const w of passage) if (order.includes(w.ayah)) hidden.add(w.key);
    return hidden;
  }
  const pool = passage.filter((w) => !(o.cue && w.word === 1));
  const want = Math.min(pool.length, Math.max(1, Math.round(pool.length * o.share)));
  const order = pool.map((w) => [rnd(), w.key] as const).sort((x, y) => x[0] - y[0]).slice(0, want);
  for (const [, key] of order) hidden.add(key);
  return hidden;
}
