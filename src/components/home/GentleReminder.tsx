"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { BellRing, X } from "lucide-react";
import { useTilawah } from "@/components/TilawahProvider";
import { localDateKey } from "@/lib/local-date";
import { computeStreak } from "@/lib/streak";
import { getLocalLog } from "@/lib/static-api";

type Due = { id: string; title: string; body: string; href: string; cta: string };

function dueReminder(now: Date, cfg: { dailyWird: boolean; nightlyMulk: boolean; fridayKahf: boolean; time: string }): Due | null {
  const [h, m] = (cfg.time || "21:00").split(":").map(Number);
  if (now.getHours() * 60 + now.getMinutes() < h * 60 + (m || 0)) return null;
  const readToday = computeStreak(getLocalLog(), localDateKey(now)).readToday;
  if (cfg.fridayKahf && now.getDay() === 5) return { id: "kahf", title: "It is Friday", body: "A gentle reminder to read Surah al-Kahf today.", href: "/reader?surah=18", cta: "Open Al-Kahf" };
  if (cfg.dailyWird && !readToday) return { id: "wird", title: "Your daily reading", body: "You have not read today. A few verses is enough.", href: "/reader?surah=1", cta: "Read now" };
  if (cfg.nightlyMulk && now.getHours() >= 18) return { id: "mulk", title: "Before you sleep", body: "A gentle reminder to read Surah al-Mulk tonight.", href: "/reader?surah=67", cta: "Open Al-Mulk" };
  return null;
}

/** Shows an in-app nudge at your reminder time while Tilawah is open. Dismissing it hides it for the day. */
export function GentleReminder() {
  const { preferences } = useTilawah();
  const cfg = preferences.remindersJson;
  const [due, setDue] = useState<Due | null>(null);

  useEffect(() => {
    if (!cfg || (!cfg.dailyWird && !cfg.nightlyMulk && !cfg.fridayKahf)) { const t = setTimeout(() => setDue(null), 0); return () => clearTimeout(t); }
    const check = () => {
      const now = new Date();
      const next = dueReminder(now, cfg);
      let dismissed = false;
      try { dismissed = !!next && localStorage.getItem(`tilawah:reminder:${localDateKey(now)}:${next.id}`) === "1"; } catch {}
      setDue(next && !dismissed ? next : null);
      if (next && !dismissed && typeof Notification !== "undefined" && Notification.permission === "granted") {
        try {
          const sentKey = `tilawah:reminder-sent:${localDateKey(now)}:${next.id}`;
          if (localStorage.getItem(sentKey) !== "1") {
            localStorage.setItem(sentKey, "1");
            new Notification(next.title, { body: next.body, icon: "/images/icon-192.png" });
          }
        } catch {}
      }
    };
    const first = setTimeout(check, 0);
    const timer = setInterval(check, 60_000);
    window.addEventListener("tilawah:history", check);
    return () => { clearTimeout(first); clearInterval(timer); window.removeEventListener("tilawah:history", check); };
  }, [cfg]);

  if (!due) return null;
  const dismiss = () => {
    try { localStorage.setItem(`tilawah:reminder:${localDateKey()}:${due.id}`, "1"); } catch {}
    setDue(null);
  };
  return (
    <div role="status" className="flex items-center gap-3 rounded-2xl border border-gold-line bg-gold-soft px-4 py-3">
      <BellRing className="h-5 w-5 shrink-0 text-gold" aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-ink">{due.title}</p>
        <p className="text-xs leading-5 text-ink-soft">{due.body}</p>
      </div>
      <Link href={due.href} onClick={dismiss} className="shrink-0 rounded-full bg-accent px-3.5 py-1.5 text-xs font-semibold text-accent-ink">{due.cta}</Link>
      <button type="button" onClick={dismiss} aria-label="Dismiss reminder" className="shrink-0 rounded-full p-1.5 text-ink-muted hover:text-ink"><X className="h-4 w-4" /></button>
    </div>
  );
}
