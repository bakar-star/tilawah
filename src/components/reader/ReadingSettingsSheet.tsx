"use client";

import { useMemo, useRef } from "react";
import { Check, Pause, Play, SlidersHorizontal, X } from "lucide-react";
import {
  getReciter,
  RECITERS,
  TRANSLATION_EDITIONS,
  type BlurMode,
  type QiraatMode,
  type ScriptMode,
  type TafsirScholar,
  type TajweedMode,
  type ThemeMode,
} from "@/lib/types";
import { TAJWEED_LEGEND } from "@/lib/tajweed";
import { useDialogFocus } from "@/lib/use-dialog-focus";
import { useTilawah } from "../TilawahProvider";
import { useGlobalAudio } from "../GlobalAudioProvider";
import { ReaderTypographyPanel } from "./ReaderTypographyPanel";
import { BLUR_MODES } from "./reader-settings";

export function ReadingSettingsSheet({
  open,
  onClose,
  blurMode,
  onBlurModeChange,
  autoScrollRead,
  onToggleAutoScroll,
  autoScrollSpeed,
  onAutoScrollSpeedChange,
}: {
  open: boolean;
  onClose: () => void;
  blurMode: BlurMode;
  onBlurModeChange: (mode: BlurMode) => void;
  autoScrollRead: boolean;
  onToggleAutoScroll: () => void;
  autoScrollSpeed: number;
  onAutoScrollSpeedChange: (speed: number) => void;
}) {
  const { preferences, updatePreferences, showToast } = useTilawah();
  const audio = useGlobalAudio();
  const dialogRef = useRef<HTMLDivElement>(null);
  const translationLanguages = useMemo(() => {
    const byLanguage = new Map<string, Array<(typeof TRANSLATION_EDITIONS)[number]>>();
    for (const edition of TRANSLATION_EDITIONS) {
      byLanguage.set(edition.lang, [...(byLanguage.get(edition.lang) ?? []), edition]);
    }
    return [...byLanguage.entries()];
  }, []);
  const currentReciter = getReciter(preferences.reciter);
  const tajweedMode: TajweedMode = preferences.tajweedMode ?? (preferences.tajweedHotspots ? "hotspots" : "off");

  useDialogFocus(open, dialogRef, onClose);
  if (!open) return null;

  const changeTajweed = (next: TajweedMode) => {
    updatePreferences({ tajweedMode: next, tajweedHotspots: next !== "off" });
    showToast(next === "off" ? "Tajweed colors off" : next === "hotspots" ? "Tajweed: Hotspots only" : "Tajweed: Full color rules");
  };

  return (
    <div className="responsive-modal-viewport no-print fixed inset-0 z-50 flex items-end justify-center bg-black/45 backdrop-blur-[1px] md:items-stretch md:justify-end" onClick={onClose}>
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="reading-settings-title"
        tabIndex={-1}
        onClick={(event) => event.stopPropagation()}
        className="responsive-settings-panel flex max-h-[92dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl border border-line bg-surface-elevated shadow-2xl outline-none md:h-full md:max-h-full md:max-w-md md:rounded-none md:border-y-0 md:border-r-0"
      >
        <div className="flex items-center justify-between gap-4 border-b border-line px-5 py-4">
          <div className="flex items-center gap-2.5">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-accent-soft text-accent"><SlidersHorizontal className="h-4 w-4" aria-hidden="true" /></span>
            <div><h2 id="reading-settings-title" className="font-serif text-lg font-semibold text-ink">Reading settings</h2><p className="text-[11px] text-ink-muted">Personalise the page, text and recitation.</p></div>
          </div>
          <button type="button" onClick={onClose} className="grid h-10 w-10 place-items-center rounded-full text-ink-muted hover:bg-wash hover:text-ink" aria-label="Close reading settings"><X className="h-4 w-4" /></button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto p-4 text-xs sm:p-5">
          <section className="space-y-2" aria-labelledby="settings-tajweed-title">
            <div className="flex items-center justify-between gap-2"><h3 id="settings-tajweed-title" className="font-semibold text-ink">Tajweed colours</h3><span className="text-[10px] text-ink-muted">{tajweedMode === "off" ? "Off" : tajweedMode === "hotspots" ? "Hotspots" : "Full rules"}</span></div>
            <div className="grid grid-cols-3 gap-2">
              {([["off", "Off"], ["hotspots", "Hotspots"], ["full", "Full rules"]] as Array<[TajweedMode, string]>).map(([mode, label]) => (
                <button key={mode} type="button" onClick={() => changeTajweed(mode)} aria-pressed={tajweedMode === mode} className={`min-h-10 rounded-xl border px-2 font-semibold ${tajweedMode === mode ? "border-accent bg-accent-soft text-accent" : "border-line bg-canvas text-ink-soft"}`}>{label}</button>
              ))}
            </div>
            {tajweedMode !== "off" && <div className="flex flex-wrap gap-x-3 gap-y-1.5 rounded-xl border border-line bg-canvas p-3" aria-label="Tajweed colour key">
              {TAJWEED_LEGEND.map((item) => <span key={item.cat} title={item.tip} className={`inline-flex items-center gap-1 ${tajweedMode === "hotspots" && !item.hotspot ? "opacity-40" : ""}`}><span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: `var(--tj-${item.cat.replace("_", "-")})` }} /><span className="text-ink-soft">{item.short}</span><span className="text-ink-muted">({item.counts})</span></span>)}
            </div>}
          </section>

          <section className="space-y-2 border-t border-line pt-4" aria-labelledby="settings-self-test-title">
            <div><h3 id="settings-self-test-title" className="font-semibold text-ink">Self-test mode</h3><p className="mt-0.5 text-[11px] text-ink-muted">Hide parts of the page, then tap to reveal them.</p></div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {BLUR_MODES.map(({ id, label }) => <button key={id} type="button" onClick={() => onBlurModeChange(id)} aria-pressed={blurMode === id} className={`min-h-10 rounded-xl border px-2 text-left font-medium ${blurMode === id ? "border-gold-line bg-gold-soft text-gold" : "border-line bg-canvas text-ink-soft"}`}>{label}</button>)}
            </div>
          </section>

          <section className="space-y-2 border-t border-line pt-4">
            <h3 className="font-semibold text-ink">Recitation tradition</h3>
            <div className="grid grid-cols-2 gap-2">
              {([["hafs", "Hafs 'an 'Asim", "Global standard"], ["warsh", "Warsh 'an Nafi'", "Nigeria / Maghreb"]] as Array<[QiraatMode, string, string]>).map(([mode, label, note]) => (
                <button key={mode} type="button" onClick={() => { updatePreferences({ qiraat: mode }); if (mode === "warsh" && currentReciter.qiraat !== "warsh") audio.changeReciter("warsh_husary"); else if (mode === "hafs" && currentReciter.qiraat !== "hafs") audio.changeReciter("Alafasy_128kbps"); }} aria-pressed={preferences.qiraat === mode} className={`rounded-xl border p-3 text-left ${preferences.qiraat === mode ? "border-accent bg-accent-soft/60 text-accent" : "border-line bg-canvas text-ink"}`}><span className="block font-semibold">{label}</span><span className="mt-0.5 block text-[10px] text-ink-muted">{note}</span></button>
              ))}
            </div>
          </section>

          <section className="space-y-2 border-t border-line pt-4">
            <h3 className="font-semibold text-ink">Arabic script</h3>
            <div className="grid grid-cols-2 gap-2">
              {([["uthmani", "Uthmani", "مَـٰلِكِ", "arabic-uthmani"], ["indopak", "IndoPak", "مٰلِكِ", "arabic-indopak"]] as Array<[ScriptMode, string, string, string]>).map(([script, label, sample, cls]) => <button key={script} type="button" onClick={() => updatePreferences({ script })} aria-pressed={preferences.script === script} className={`rounded-xl border p-3 text-left ${preferences.script === script ? "border-accent bg-accent-soft/60 text-accent" : "border-line bg-canvas text-ink"}`}><span className="block font-semibold">{label}</span><span dir="rtl" className={`mt-1 block text-lg text-ink ${cls} !leading-normal`}>{sample}</span></button>)}
            </div>
          </section>

          <section className="space-y-3 border-t border-line pt-4">
            <h3 className="font-semibold text-ink">Appearance</h3>
            <div className="grid grid-cols-3 gap-2">
              {([["daylight", "Daylight", "#FBF9F4", "#1A231E"], ["paper", "Paper", "#F4EFE4", "#2B2620"], ["sepia", "Sepia", "#F2E8D5", "#291F16"], ["emerald", "Emerald", "#08201A", "#EDEAE0"], ["navy", "Navy", "#0A1224", "#E9ECF4"], ["oled", "OLED", "#000000", "#F3F0E8"]] as Array<[ThemeMode, string, string, string]>).map(([theme, label, background, foreground]) => <button key={theme} type="button" onClick={() => updatePreferences({ theme })} aria-pressed={preferences.theme === theme} className={`min-h-10 rounded-xl border font-semibold ${preferences.theme === theme ? "border-accent ring-2 ring-accent/30" : "border-line"}`} style={{ backgroundColor: background, color: foreground }}>{label}</button>)}
            </div>
          </section>

          <section className="space-y-3 border-t border-line pt-4">
            <h3 className="font-semibold text-ink">Text size &amp; spacing</h3>
            <RangeControl label="Arabic font scale" value={preferences.arabicScale} min={0.75} max={1.6} step={0.05} display={`${Math.round(preferences.arabicScale * 100)}%`} onChange={(value) => updatePreferences({ arabicScale: value })} />
            <RangeControl label="Translation scale" value={preferences.translationScale} min={0.85} max={1.4} step={0.05} display={`${Math.round(preferences.translationScale * 100)}%`} onChange={(value) => updatePreferences({ translationScale: value })} />
            <ReaderTypographyPanel arabicScale={preferences.arabicScale} />
          </section>

          <section className="space-y-2.5 border-t border-line pt-4">
            <h3 className="font-semibold text-ink">Translations &amp; tafsir</h3>
            <label htmlFor="primary-translation" className="sr-only">Primary translation</label>
            <select id="primary-translation" value={preferences.translationEdition} onChange={(event) => updatePreferences({ translationEdition: event.target.value })} className="w-full rounded-xl border border-line bg-canvas px-3 py-2.5 text-ink">
              {translationLanguages.map(([language, editions]) => <optgroup key={language} label={language}>{editions.map((edition) => <option key={edition.id} value={edition.id}>{edition.name}</option>)}</optgroup>)}
            </select>
            <label htmlFor="second-translation" className="sr-only">Second translation</label>
            <select id="second-translation" value={preferences.secondTranslationEdition} onChange={(event) => updatePreferences({ secondTranslationEdition: event.target.value })} className="w-full rounded-xl border border-line bg-canvas px-3 py-2.5 text-ink">
              <option value="">No second translation</option>
              {translationLanguages.map(([language, editions]) => { const rest = editions.filter((edition) => edition.id !== preferences.translationEdition); return rest.length ? <optgroup key={language} label={language}>{rest.map((edition) => <option key={edition.id} value={edition.id}>+ {edition.name}</option>)}</optgroup> : null; })}
            </select>
            <label htmlFor="default-tafsir" className="block text-[11px] font-semibold text-ink-muted">Tafsir opens with</label>
            <select id="default-tafsir" value={preferences.tafsirScholar ?? "ibnKathir"} onChange={(event) => updatePreferences({ tafsirScholar: event.target.value as TafsirScholar })} className="w-full rounded-xl border border-line bg-canvas px-3 py-2.5 text-ink">
              <option value="ibnKathir">Ibn Kathir</option><option value="jalalayn">Al-Jalalayn</option><option value="asSadi">As-Sa‘di / Tazkirul Quran</option>
            </select>
          </section>

          <section className="space-y-3 border-t border-line pt-4">
            <h3 className="font-semibold text-ink">Page display</h3>
            <PreferenceToggle label="Show translation" checked={preferences.showTranslation} onChange={(checked) => updatePreferences({ showTranslation: checked })} />
            <PreferenceToggle label="Inline word-by-word meaning" checked={preferences.showWbw} onChange={(checked) => updatePreferences({ showWbw: checked })} />
            <PreferenceToggle label="Transliteration" checked={preferences.showTransliteration} onChange={(checked) => updatePreferences({ showTransliteration: checked })} />
            <PreferenceToggle label="RTL Mushaf page turn (next on left)" checked={preferences.rtlPages} onChange={(checked) => updatePreferences({ rtlPages: checked })} />
            <PreferenceToggle label="Two pages side by side on wide screens" checked={preferences.spreadAuto} onChange={(checked) => updatePreferences({ spreadAuto: checked })} />
            <PreferenceToggle label="Fit Mushaf page to screen" checked={preferences.fitPageMode} onChange={(checked) => updatePreferences({ fitPageMode: checked })} />
          </section>

          <section className="space-y-3 border-t border-line pt-4">
            <div className="flex items-center justify-between gap-3"><div><h3 className="font-semibold text-ink">Silent auto-scroll</h3><p className="mt-0.5 text-[11px] text-ink-muted">Slowly move through the page while you read.</p></div><button type="button" onClick={onToggleAutoScroll} aria-pressed={autoScrollRead} className={`inline-flex min-h-10 items-center gap-1.5 rounded-full border px-3 text-xs font-semibold ${autoScrollRead ? "border-accent bg-accent text-accent-ink" : "border-line bg-canvas text-ink-soft"}`}>{autoScrollRead ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}{autoScrollRead ? "Stop" : "Start"}</button></div>
            <input aria-label="Auto-scroll speed" type="range" min={0.5} max={4} step={0.5} value={autoScrollSpeed} onChange={(event) => onAutoScrollSpeedChange(Number(event.target.value))} className="w-full tilawah-range" />
          </section>

          <section className="space-y-2 border-t border-line pt-4">
            <h3 className="font-semibold text-ink">Reciter</h3>
            {RECITERS.map((reciter) => <button key={reciter.id} type="button" onClick={() => audio.changeReciter(reciter.id)} aria-pressed={currentReciter.id === reciter.id} className={`flex w-full items-center justify-between gap-3 rounded-xl border px-3 py-2.5 text-left ${currentReciter.id === reciter.id ? "border-accent bg-accent-soft/60 text-accent" : "border-line bg-canvas text-ink hover:bg-wash"}`}><span className="min-w-0"><span className="block truncate font-semibold">{reciter.name}</span><span className="block truncate text-[10px] text-ink-muted">{reciter.style}</span></span>{currentReciter.id === reciter.id && <Check className="h-4 w-4 shrink-0" />}</button>)}
          </section>
        </div>
      </div>
    </div>
  );
}

function RangeControl({ label, value, min, max, step, display, onChange }: { label: string; value: number; min: number; max: number; step: number; display: string; onChange: (value: number) => void }) {
  return <label className="block"><span className="mb-1 flex justify-between gap-3"><span className="font-medium text-ink-soft">{label}</span><span className="font-mono text-ink-muted">{display}</span></span><input aria-label={label} type="range" min={min} max={max} step={step} value={value} onChange={(event) => onChange(Number(event.target.value))} className="w-full tilawah-range" /></label>;
}

function PreferenceToggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (checked: boolean) => void }) {
  return <label className="flex min-h-10 items-center justify-between gap-3 text-ink-soft"><span>{label}</span><input type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} className="accent-[var(--accent-primary)]" /></label>;
}
