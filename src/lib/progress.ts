/** First mushaf page of each juz (Madinah 604-page mushaf). */
export const JUZ_START_PAGES = [1, 22, 42, 62, 82, 102, 121, 142, 162, 182, 201, 222, 242, 262, 282, 302, 322, 342, 362, 382, 402, 422, 442, 462, 482, 502, 522, 542, 562, 582];
export const TOTAL_PAGES = 604;

/** Fraction (0 to 1) of each juz completed, given the next page the reader is on. */
export function juzProgress(currentPage: number): number[] {
  const done = Math.max(0, Math.min(TOTAL_PAGES, currentPage - 1)); // pages fully read
  return JUZ_START_PAGES.map((start, i) => {
    const end = (JUZ_START_PAGES[i + 1] ?? TOTAL_PAGES + 1) - 1;
    const len = end - start + 1;
    return Math.max(0, Math.min(1, (done - (start - 1)) / len));
  });
}
