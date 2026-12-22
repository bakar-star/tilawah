"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useTilawah } from "./TilawahProvider";
import { useDialogFocus } from "@/lib/use-dialog-focus";
import { LANGS, useI18n } from "@/lib/i18n";
import { toggleAutoTheme } from "./AutoTheme";

type Cmd = { id: string; label: string; hint: string; run: () => void };

/** ⌘K / Ctrl+K: jump to pages, run actions, or fall through to Quran search. */
export function CommandPalette() {
  const router = useRouter();
  const { cycleTheme, setFocusMode, focusMode, setSearchOpen } = useTilawah();
  const { t, lang, setLang } = useI18n();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [idx, setIdx] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const close = () => { setOpen(false); setQ(""); setIdx(0); };
  useDialogFocus(open, box, close, input);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key.toLowerCase() === "k") { e.preventDefault(); setOpen((o) => !o); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const cmds: Cmd[] = useMemo(() => {
    const page = (id: string, key: string, href: string): Cmd => ({ id, label: t("pal.goTo", { x: t(key) }), hint: "→", run: () => router.push(href) });
    const next = LANGS[(LANGS.findIndex((l) => l.code === lang) + 1) % LANGS.length];
    return [
      page("home", "nav.home", "/"), page("reader", "nav.reader", "/reader"), page("listen", "nav.listen", "/listen"),
      page("hifz", "nav.hifz", "/hifz"), page("library", "nav.library", "/library"), page("roots", "Roots", "/roots"), page("adhkar", "nav.adhkar", "/adhkar"), page("calendar", "nav.calendar", "/calendar"),
      { id: "search", label: t("pal.search"), hint: "⌕", run: () => setSearchOpen(true) },
      { id: "theme", label: t("pal.theme"), hint: "◐", run: () => cycleTheme() },
      { id: "autotheme", label: t("pal.autoTheme"), hint: "☀", run: () => { toggleAutoTheme(); } },
      { id: "focus", label: focusMode ? t("pal.focusOff") : t("pal.focusOn"), hint: "F", run: () => setFocusMode(!focusMode) },
      { id: "recite", label: t("pal.recite"), hint: "🎙", run: () => { router.push("/reader"); setTimeout(() => window.dispatchEvent(new CustomEvent("tilawah:recite")), 400); } },
      page("practice", "nav.practice", "/practice"),
      { id: "timer", label: t("pal.timer"), hint: "⏱", run: () => window.dispatchEvent(new CustomEvent("tilawah:focus-timer")) },
      { id: "lang", label: t("pal.language", { x: next.label }), hint: "A/ع", run: () => setLang(next.code) },
    ];
  }, [router, cycleTheme, setFocusMode, focusMode, setSearchOpen, t, lang, setLang]);

  const results = cmds.filter((c) => c.label.toLowerCase().includes(q.trim().toLowerCase()));
  const pick = (c?: Cmd) => { if (!c) return; close(); c.run(); };
  if (!open) return null;

  return (
    <div className="responsive-modal-viewport fixed inset-0 z-[300] flex items-start justify-center bg-black/40" onMouseDown={(e) => e.target === e.currentTarget && close()}>
      <div ref={box} role="dialog" aria-modal="true" aria-label="Command palette" className="command-modal-panel w-full max-w-lg rounded-2xl border border-line bg-surface-elevated shadow-[var(--shadow-dock)]">
        <input
          ref={input} value={q} placeholder={t("pal.placeholder")} aria-label="Command"
          onChange={(e) => { setQ(e.target.value); setIdx(0); }}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") { e.preventDefault(); setIdx((i) => Math.min(i + 1, results.length - 1)); }
            else if (e.key === "ArrowUp") { e.preventDefault(); setIdx((i) => Math.max(i - 1, 0)); }
            else if (e.key === "Enter") { e.preventDefault(); pick(results[idx]); }
          }}
          className="w-full border-b border-line bg-transparent px-4 py-3.5 text-base text-ink outline-none placeholder:text-ink-muted"
        />
        <ul className="max-h-72 overflow-y-auto p-2" role="listbox">
          {results.map((c, i) => (
            <li key={c.id} role="option" aria-selected={i === idx}>
              <button type="button" onClick={() => pick(c)} onMouseEnter={() => setIdx(i)}
                className={`flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-sm ${i === idx ? "bg-accent-soft text-ink" : "text-ink-soft"}`}>
                <span>{c.label}</span><span className="text-xs text-ink-muted">{c.hint}</span>
              </button>
            </li>
          ))}
          {results.length === 0 && (
            <li className="px-3 py-4 text-sm text-ink-muted">
              {t("pal.none")} <button type="button" className="font-semibold text-accent" onClick={() => { close(); setSearchOpen(true); }}>Search the Quran for “{q}”</button>
            </li>
          )}
        </ul>
      </div>
    </div>
  );
}
