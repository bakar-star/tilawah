"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, type RefObject } from "react";
import { getPlayhead, subscribePlayhead } from "@/lib/playhead";

interface Box {
  l: number;
  t: number;
  r: number;
  b: number;
}

const PAD = 6;
const RADIUS = 10;

/**
 * Draws the live recitation highlight BEHIND the Arabic text (Fix #15 & #16):
 *  - z-index: 0 layer inside `.ph-scope` (isolation: isolate), so pure Tajweed
 *    colours & active white medallion numbers stay 100% crisp and unaltered!
 *  - Multi-line Mushaf band edges snap evenly to the row margins so there is no
 *    jagged step when a line ends with a medallion.
 *  - Tighter word-cursor box in Study Flow.
 *  - Smart auto-scroll obeys `playhead.follow` (pauses when user scrolls away).
 */
export function PlayheadOverlay({
  containerRef,
  layoutKey,
}: {
  containerRef: RefObject<HTMLDivElement | null>;
  layoutKey: string;
}) {
  const layerRef = useRef<HTMLDivElement>(null);
  const cursorRef = useRef<HTMLDivElement>(null);
  const bandEls = useRef<HTMLDivElement[]>([]);
  const lastVerse = useRef<string | null>(null);
  const pendingScroll = useRef<string | null>(null);

  const measure = useCallback(() => {
    const container = containerRef.current;
    const layer = layerRef.current;
    const cursor = cursorRef.current;
    if (!container || !layer || !cursor) return;

    const { verseKey, wordPos, playing, follow } = getPlayhead();
    if (verseKey !== lastVerse.current) {
      lastVerse.current = verseKey;
      pendingScroll.current = verseKey;
    }

    const hide = () => {
      bandEls.current.forEach((el) => {
        el.style.opacity = "0";
      });
      cursor.style.opacity = "0";
      cursor.dataset.on = "0";
    };

    if (!verseKey) {
      hide();
      return;
    }

    const nodes = container.querySelectorAll<HTMLElement>(
      `[data-wk^="${verseKey}:"], [data-ve="${verseKey}"]`
    );
    if (nodes.length === 0) {
      hide();
      return;
    }

    const base = container.getBoundingClientRect();
    const items: Array<Box & { inMushaf: boolean; rowL?: number; rowR?: number }> = [];
    let curBox: (Box & { inMushaf: boolean }) | null = null;
    const cursorKey = `${verseKey}:${wordPos}`;

    nodes.forEach((el) => {
      const r = el.getBoundingClientRect();
      if (r.width === 0 && r.height === 0) return;
      const row = el.closest<HTMLElement>("[data-fit]");
      let top: number;
      let bottom: number;
      let rowL: number | undefined;
      let rowR: number | undefined;

      if (row) {
        const rr = row.getBoundingClientRect();
        top = rr.top;
        bottom = rr.bottom;
        rowL = rr.left - base.left;
        rowR = rr.right - base.left;
      } else {
        // Tighter, crisp vertical box in Study Flow (Fix #16)
        const vPad = Math.max(4, Math.round(r.height * 0.08));
        top = r.top - vPad;
        bottom = r.bottom + vPad;
      }

      const box: Box = {
        l: r.left - base.left,
        r: r.right - base.left,
        t: top - base.top,
        b: bottom - base.top,
      };
      items.push({ ...box, inMushaf: Boolean(row), rowL, rowR });
      if (el.dataset.wk === cursorKey) {
        curBox = {
          l: box.l,
          r: box.r,
          t: r.top - base.top + (row ? 2 : 0),
          b: r.bottom - base.top - (row ? 2 : 0),
          inMushaf: Boolean(row),
        };
      }
    });

    if (items.length === 0) {
      hide();
      return;
    }

    // Group words into visual lines
    items.sort((a, b) => a.t - b.t || a.l - b.l);
    const lines: Array<Box & { inMushaf: boolean; rowL?: number; rowR?: number }> = [];
    for (const it of items) {
      const last = lines[lines.length - 1];
      const mid = (it.t + it.b) / 2;
      if (last && mid > last.t - 6 && mid < last.b + 6) {
        last.l = Math.min(last.l, it.l);
        last.r = Math.max(last.r, it.r);
        last.t = Math.min(last.t, it.t);
        last.b = Math.max(last.b, it.b);
      } else {
        lines.push({ ...it });
      }
    }

    // In multi-line Mushaf ayat, snap interior edges cleanly to the page row margin (Fix #16)
    if (lines.length > 1 && lines[0].inMushaf) {
      for (let i = 0; i < lines.length; i++) {
        const ln = lines[i];
        if (ln.rowL !== undefined && ln.rowR !== undefined) {
          // If this line continues onto the next, extend left edge cleanly to margin
          if (i < lines.length - 1) ln.l = Math.min(ln.l, ln.rowL);
          // If this line continues from the previous, extend right edge cleanly to margin
          if (i > 0) ln.r = Math.max(ln.r, ln.rowR);
        }
      }
    }

    // Join vertical seams between consecutive lines so the aya reads as one unbroken shape
    for (let i = 0; i < lines.length - 1; i++) {
      const gap = lines[i + 1].t - lines[i].b;
      const h = lines[i].b - lines[i].t;
      if (Math.abs(gap) < h * 0.75) {
        const seam = (lines[i].b + lines[i + 1].t) / 2;
        lines[i].b = seam;
        lines[i + 1].t = seam;
      }
    }

    while (bandEls.current.length < lines.length) {
      const d = document.createElement("div");
      d.className = "ph-band";
      d.style.opacity = "0";
      layer.insertBefore(d, cursor);
      bandEls.current.push(d);
    }

    const covers = (other: Box | undefined, x: number) =>
      !!other && other.l - PAD - 2 <= x && x <= other.r + PAD + 2;

    lines.forEach((ln, i) => {
      const el = bandEls.current[i];
      const prev = lines[i - 1];
      const next = lines[i + 1];
      const left = ln.l - PAD;
      const right = ln.r + PAD;
      const tl = covers(prev, left) ? 0 : RADIUS;
      const tr = covers(prev, right) ? 0 : RADIUS;
      const br = covers(next, right) ? 0 : RADIUS;
      const bl = covers(next, left) ? 0 : RADIUS;
      const fresh = el.style.opacity === "0";
      if (fresh) el.style.transition = "none";
      el.style.left = `${left}px`;
      el.style.top = `${ln.t}px`;
      el.style.width = `${right - left}px`;
      el.style.height = `${ln.b - ln.t}px`;
      el.style.borderRadius = `${tl}px ${tr}px ${br}px ${bl}px`;
      if (fresh) {
        void el.offsetWidth;
        el.style.transition = "";
      }
      el.style.opacity = "1";
    });
    for (let i = lines.length; i < bandEls.current.length; i++) {
      bandEls.current[i].style.opacity = "0";
    }

    if (curBox) {
      const cb = curBox as Box & { inMushaf: boolean };
      const fresh = cursor.dataset.on !== "1";
      if (fresh) cursor.style.transition = "none";
      cursor.style.left = `${cb.l - 4}px`;
      cursor.style.top = `${cb.t + (cb.inMushaf ? 1 : 0)}px`;
      cursor.style.width = `${cb.r - cb.l + 8}px`;
      cursor.style.height = `${cb.b - cb.t - (cb.inMushaf ? 2 : 0)}px`;
      if (fresh) {
        void cursor.offsetWidth;
        cursor.style.transition = "";
      }
      cursor.style.opacity = "1";
      cursor.dataset.on = "1";
    } else {
      cursor.style.opacity = "0";
      cursor.dataset.on = "0";
    }
    cursor.dataset.play = playing ? "1" : "0";

    if (pendingScroll.current === verseKey) {
      pendingScroll.current = null;
      if (follow) {
        const topV = lines[0].t + base.top;
        const botV = lines[lines.length - 1].b + base.top;
        const vh = window.innerHeight;
        const safeTop = 145;
        const safeBottom = vh - 190;
        if (topV < safeTop || botV > safeBottom) {
          const target = window.scrollY + topV - Math.max(safeTop + 20, vh * 0.28);
          window.scrollTo({ top: Math.max(0, target), behavior: "smooth" });
        }
      }
    }
  }, [containerRef]);

  useLayoutEffect(() => {
    pendingScroll.current = getPlayhead().verseKey;
  }, [layoutKey]);

  useLayoutEffect(() => {
    measure();
  });

  useEffect(() => subscribePlayhead(measure), [measure]);

  useEffect(() => {
    const c = containerRef.current;
    if (!c) return;
    const ro = new ResizeObserver(() => measure());
    ro.observe(c);
    window.addEventListener("resize", measure);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [containerRef, measure]);

  return (
    <div ref={layerRef} aria-hidden="true" className="ph-layer">
      <div ref={cursorRef} className="ph-cursor" data-on="0" />
    </div>
  );
}
