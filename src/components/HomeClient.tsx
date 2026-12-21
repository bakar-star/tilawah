"use client";

import { useEffect, useState } from "react";
import { getUpcomingPrayer, type PrayerKey } from "@/lib/types";
import type { LastReadSummary } from "./home/types";
import { HomeAtAGlance } from "./home/HomeAtAGlance";
import { HomeDailyPractice } from "./home/HomeDailyPractice";
import { HomeQuickLinks } from "./home/HomeQuickLinks";
import { HomeStreak } from "./home/HomeStreak";
import { GentleReminder } from "./home/GentleReminder";
import type { ReadingLogDTO } from "@/lib/types";

/** Home brings together a daily plan, a useful practice action, and direct links to every space. */
export function HomeClient({ lastRead, revisionCount, log }: { lastRead: LastReadSummary | null; revisionCount: number; log: ReadingLogDTO[] }) {
  const [nextPrayer, setNextPrayer] = useState<PrayerKey>("dhuhr");

  useEffect(() => {
    const update = () => setNextPrayer(getUpcomingPrayer(new Date()));
    const timer = window.setTimeout(update, 0);
    return () => window.clearTimeout(timer);
  }, []);

  return (
    <div className="home-v2">
      <GentleReminder />
      <HomeAtAGlance lastRead={lastRead} revisionCount={revisionCount} nextPrayer={nextPrayer} />
      <HomeStreak initialLog={log} />
      <HomeDailyPractice />
      <HomeQuickLinks />
    </div>
  );
}
