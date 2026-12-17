import type { Metadata } from "next";
import {
  getAllMutashabihat,
  getAllSurahs,
  getHifzRanges,
  getKhatamPlan,
  getSalahSlots,
} from "@/lib/queries";
import { HifzHubClient } from "@/components/HifzHubClient";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Hifz & Salah Hub" };

export default async function HifzPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const rawTab = Array.isArray(sp.tab) ? sp.tab[0] : sp.tab;
  const initialTab =
    rawTab === "ranges" || rawTab === "mutashabihat" || rawTab === "khatam"
      ? rawTab
      : "salah";

  const [surahs, slots, ranges, mutashabihatList, khatam] = await Promise.all([
    getAllSurahs(),
    getSalahSlots(),
    getHifzRanges(),
    getAllMutashabihat(),
    getKhatamPlan(),
  ]);

  return (
    <HifzHubClient
      key={initialTab}
      initialTab={initialTab}
      surahs={surahs}
      initialSlots={slots}
      initialRanges={ranges}
      mutashabihatList={mutashabihatList}
      initialKhatam={khatam}
    />
  );
}
