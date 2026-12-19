"use client";
import { LANGS, useI18n } from "@/lib/i18n";

export function LanguageSwitch() {
  const { lang, setLang, t } = useI18n();
  return (
    <div role="group" aria-label={t("common.language")} className="mt-3 flex flex-wrap items-center gap-2">
      <span className="text-xs font-semibold uppercase tracking-wider text-ink-muted">{t("common.language")}</span>
      {LANGS.map((l) => (
        <button key={l.code} type="button" onClick={() => setLang(l.code)} aria-pressed={lang === l.code}
          className={`min-h-9 rounded-full border px-3.5 text-sm font-semibold ${lang === l.code ? "border-accent bg-accent-soft text-accent" : "border-line text-ink-soft hover:border-accent/50"}`}>
          {l.label}
        </button>
      ))}
    </div>
  );
}
