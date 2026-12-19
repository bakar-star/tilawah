"use client";
import { useReaderTypography } from "@/lib/reader-typography";

/** Line height and column width controls with a live Arabic preview. */
export function ReaderTypographyPanel({ arabicScale }: { arabicScale: number }) {
  const { typo, update, reset } = useReaderTypography();
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">Spacing</span>
        <button type="button" onClick={reset} className="text-xs font-semibold text-accent hover:underline">Reset</button>
      </div>
      <div className="rounded-xl border border-line bg-wash p-3 overflow-hidden">
        <p
          className="arabic-uthmani text-ink mx-auto"
          style={{ fontSize: `${Math.round(24 * arabicScale)}px`, maxWidth: typo.width ? `${typo.width}rem` : "none" }}
          aria-label="Live preview"
        >
          بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ ٱلْحَمْدُ لِلَّهِ رَبِّ ٱلْعَٰلَمِينَ
        </p>
      </div>
      <label className="block">
        <div className="flex justify-between mb-1"><span className="font-medium text-ink-soft">Line height</span><span className="font-mono text-ink-muted">{typo.lineHeight.toFixed(2)}</span></div>
        <input type="range" min={1.8} max={3} step={0.05} value={typo.lineHeight} onChange={(e) => update({ lineHeight: Number(e.target.value) })} className="w-full tilawah-range" />
      </label>
      <label className="block">
        <div className="flex justify-between mb-1"><span className="font-medium text-ink-soft">Column width</span><span className="font-mono text-ink-muted">{typo.width ? `${typo.width}rem` : "Full"}</span></div>
        <input type="range" min={0} max={48} step={4} value={typo.width} onChange={(e) => update({ width: Number(e.target.value) })} className="w-full tilawah-range" />
      </label>
    </div>
  );
}
