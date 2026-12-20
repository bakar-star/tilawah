"use client";

import { useEffect, useState } from "react";
import { getUpcomingPrayer, type PrayerKey } from "@/lib/types";
import type { LastReadSummary } from "./home/types";
import { HomeAtAGlance } from "./home/HomeAtAGlance";
import { HomeDailyPractice } from "./home/HomeDailyPractice";
import { HomeQuickLinks } from "./home/HomeQuickLinks";

/** Home brings together a daily plan, a useful practice action, and direct links to every space. */
export function HomeClient({ lastRead, revisionCount }: { lastRead: LastReadSummary | null; revisionCount: number }) {
  const [nextPrayer, setNextPrayer] = useState<PrayerKey>("dhuhr");

  useEffect(() => {
    const update = () => setNextPrayer(getUpcomingPrayer(new Date()));
    const timer = window.setTimeout(update, 0);
    return () => window.clearTimeout(timer);
  }, []);

  return (
    <div className="home-v2">
      <HomeAtAGlance lastRead={lastRead} revisionCount={revisionCount} nextPrayer={nextPrayer} />
      <HomeDailyPractice />
      <HomeQuickLinks />
    </div>
  );
}
