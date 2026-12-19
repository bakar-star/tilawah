"use client";
import { useCallback, useEffect, useState } from "react";

export type ReaderTypography = { lineHeight: number; width: number };
export const DEFAULT_TYPOGRAPHY: ReaderTypography = { lineHeight: 2.35, width: 0 }; // width 0 = full
const KEY = "tilawah:reader-typography";

function apply(t: ReaderTypography) {
  const r = document.documentElement.style;
  r.setProperty("--ar-lh", String(t.lineHeight));
  r.setProperty("--ar-width", t.width ? `${t.width}rem` : "none");
}

export function useReaderTypography() {
  const [typo, setTypo] = useState<ReaderTypography>(DEFAULT_TYPOGRAPHY);
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(KEY) ?? "null") as ReaderTypography | null;
      // eslint-disable-next-line react-hooks/set-state-in-effect -- hydrate from localStorage after mount to avoid SSR mismatch
      if (saved) { setTypo(saved); apply(saved); } else apply(DEFAULT_TYPOGRAPHY);
    } catch { apply(DEFAULT_TYPOGRAPHY); }
  }, []);
  const update = useCallback((patch: Partial<ReaderTypography>) => {
    setTypo((prev) => {
      const next = { ...prev, ...patch };
      apply(next);
      try { localStorage.setItem(KEY, JSON.stringify(next)); } catch {}
      return next;
    });
  }, []);
  return { typo, update, reset: () => update(DEFAULT_TYPOGRAPHY) };
}
