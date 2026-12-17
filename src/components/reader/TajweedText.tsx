"use client";

import type { TajweedMode } from "@/lib/types";
import { HOTSPOT_CATEGORIES, type TajweedSegment } from "@/lib/tajweed";

/**
 * Renders letter-level Tajweed spans cleanly with ZERO heavy underlines or fake bolding.
 * - `mode === "off"`       -> plain uncolored Arabic
 * - `mode === "hotspots"`  -> only tricky spots (Long Madd, Qalqalah, Silent, Ghunnah)
 * - `mode === "full"`      -> all rules (+ Ikhfa, Idgham, Iqlab, Natural Madd)
 */
export function TajweedWordText({
  text,
  segments,
  mode,
}: {
  text: string;
  segments?: TajweedSegment[];
  mode: TajweedMode;
}) {
  if (mode === "off" || !segments || segments.length === 0) {
    return <>{text.replace(/\u0672/g, "\u0670")}</>;
  }

  return (
    <>
      {segments.map((seg, idx) => {
        if (!seg.cat) {
          return <span key={idx}>{seg.text.replace(/\u0672/g, "\u0670")}</span>;
        }
        const active = mode === "full" || HOTSPOT_CATEGORIES.has(seg.cat);
        if (!active) {
          return <span key={idx}>{seg.text}</span>;
        }
        return (
          <span key={idx} className={`tj-c-${seg.cat}`}>
            {seg.text.replace(/\u0672/g, "\u0670")}
          </span>
        );
      })}
    </>
  );
}
