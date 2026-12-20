"use client";

import { useEffect, useState } from "react";
import { getUpcomingPrayer, type PrayerKey } from "@/lib/types";
import type { LastReadSummary } from "./home/types";
import { HomeAtAGlance } from "./home/HomeAtAGlance";
import { HomeQuickLinks } from "./home/HomeQuickLinks";

/** The Home screen is intentionally a short status card plus one-tap section links. */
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
      <HomeQuickLinks />
    </div>
  );
}
